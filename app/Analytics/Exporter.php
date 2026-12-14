<?php

namespace App\Analytics;

use App\Analytics\Reports\ReportsModule;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** Writes a report's main table to CSV or Excel. Cells that a spreadsheet could read as a formula are made plain text. */
final class Exporter
{
    public const FORMATS = ['csv', 'xlsx'];

    /** Neutralises spreadsheet formulas: a text cell starting with = + - @ tab or return gets a leading apostrophe. */
    public static function safe(mixed $value): string|int|float|null
    {
        if ($value === null || is_int($value) || is_float($value)) {
            return $value;
        }

        if (is_bool($value)) {
            return $value ? 'Yes' : 'No';
        }

        $text = (string) $value;

        return preg_match('/^[=+\-@\t\r]/', $text) === 1 ? "'".$text : $text;
    }

    public static function generate(int $exportId): void
    {
        $export = DB::table('analytics_exports')->where('id', $exportId)->first();

        if ($export === null || $export->status === 'ready') {
            return;
        }

        DB::table('analytics_exports')->where('id', $exportId)->update(['status' => 'running', 'updated_at' => now('UTC')]);

        try {
            $params = (array) json_decode((string) $export->params, true);
            $template = ReportsModule::TEMPLATES[$export->report] ?? null;

            if ($template === null) {
                throw new \RuntimeException('Unknown report.');
            }

            $params['view'] = $params['view'] ?? $template['view'];
            $report = Modules::make($template['module'], Request::create('/', 'GET', $params));
            $table = $report?->export();

            if ($table === null) {
                throw new \RuntimeException('This report has no table to export for the chosen view.');
            }

            $rows = array_map(fn (array $r): array => array_map([self::class, 'safe'], $r), $table['rows']);
            $headers = array_map(fn ($h) => (string) self::safe($h), $table['headers']);
            $path = 'bi-exports/'.$exportId.'-'.bin2hex(random_bytes(6)).'.'.$export->format;
            $body = $export->format === 'xlsx' ? self::xlsx($headers, $rows) : self::csv($headers, $rows);
            Storage::disk('local')->put($path, $body);

            DB::table('analytics_exports')->where('id', $exportId)->update(['status' => 'ready', 'path' => $path, 'rows' => count($rows), 'expires_at' => now('UTC')->addDays(Settings::int('export_days')), 'updated_at' => now('UTC')]);
        } catch (\Throwable $e) {
            report($e);
            DB::table('analytics_exports')->where('id', $exportId)->update(['status' => 'failed', 'error' => mb_substr($e->getMessage(), 0, 190), 'updated_at' => now('UTC')]);
        }
    }

    /**
     * @param  array<int, string>  $headers
     * @param  array<int, array<int|string, mixed>>  $rows
     */
    public static function csv(array $headers, array $rows): string
    {
        $h = fopen('php://temp', 'r+');

        if ($h === false) {
            throw new \RuntimeException('Could not prepare the file.');
        }

        fwrite($h, "\xEF\xBB\xBF");
        fputcsv($h, $headers, ',', '"', '\\');

        foreach ($rows as $r) {
            fputcsv($h, $r, ',', '"', '\\');
        }

        rewind($h);

        return (string) stream_get_contents($h);
    }

    /**
     * A minimal, valid workbook with one sheet. Text is stored as inline strings so nothing is ever evaluated.
     *
     * @param  array<int, string>  $headers
     * @param  array<int, array<int|string, mixed>>  $rows
     */
    public static function xlsx(array $headers, array $rows): string
    {
        $col = function (int $i): string {
            $s = '';

            for ($i++; $i > 0; $i = intdiv($i - 1, 26)) {
                $s = chr(65 + (($i - 1) % 26)).$s;
            }

            return $s;
        };
        $cell = function (mixed $v, int $c, int $r) use ($col): string {
            $ref = $col($c).$r;

            if ($v === null || $v === '') {
                return '';
            }

            if (is_int($v) || is_float($v)) {
                return '<c r="'.$ref.'"><v>'.$v.'</v></c>';
            }

            $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', (string) $v) ?? '';

            return '<c r="'.$ref.'" t="inlineStr"><is><t xml:space="preserve">'.htmlspecialchars($clean, ENT_XML1 | ENT_QUOTES, 'UTF-8').'</t></is></c>';
        };

        $sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>';
        $n = 1;

        foreach (array_merge([$headers], $rows) as $row) {
            $sheet .= '<row r="'.$n.'">';

            foreach ($row as $c => $v) {
                $sheet .= $cell($v, (int) $c, $n);
            }

            $sheet .= '</row>';
            $n++;
        }

        $sheet .= '</sheetData></worksheet>';

        $tmp = tempnam(sys_get_temp_dir(), 'bi');
        $zip = new \ZipArchive;
        $zip->open($tmp, \ZipArchive::OVERWRITE);
        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
        $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
        $zip->addFromString('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>');
        $zip->addFromString('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
        $zip->addFromString('xl/worksheets/sheet1.xml', $sheet);
        $zip->close();
        $bytes = (string) file_get_contents($tmp);
        @unlink($tmp);

        return $bytes;
    }
}
