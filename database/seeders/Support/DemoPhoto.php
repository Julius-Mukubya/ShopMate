<?php

namespace Database\Seeders\Support;

use App\Models\Product;
use App\Services\ProductImageService;
use Illuminate\Http\UploadedFile;
use RuntimeException;

/**
 * Draws a labelled placeholder photo and saves it through the same service a
 * trader's upload goes through. Works offline and is obviously not a real photo.
 */
class DemoPhoto
{
    public static function attach(Product $product, int $count = 1): void
    {
        if ($product->images()->exists()) {
            return;
        }

        for ($index = 0; $index < $count; $index++) {
            $path = self::draw($product->name, $product->id * 7 + $index * 3, $index);
            app(ProductImageService::class)->store($product, new UploadedFile($path, 'demo.png', 'image/png', null, true));
            @unlink($path);
        }
    }

    private static function draw(string $name, int $seed, int $view): string
    {
        $palette = [
            [37, 99, 235], [14, 165, 233], [13, 148, 136], [22, 163, 74],
            [202, 138, 4], [234, 88, 12], [219, 39, 119], [124, 58, 237],
        ];
        [$r, $g, $b] = $palette[$seed % count($palette)];

        // Drawn small, then enlarged, so the built-in font stays readable.
        $small = imagecreatetruecolor(200, 200);
        imagefill($small, 0, 0, (int) imagecolorallocate($small, 241, 245, 249));
        $main = (int) imagecolorallocate($small, $r, $g, $b);
        $soft = (int) imagecolorallocatealpha($small, $r, $g, $b, 90);
        $ink = (int) imagecolorallocate($small, 15, 23, 42);

        imagefilledellipse($small, 100, 82, 130, 130, $soft);

        match (($seed + $view) % 3) {
            0 => imagefilledellipse($small, 100, 82, 80, 80, $main),
            1 => imagefilledrectangle($small, 66, 48, 134, 116, $main),
            default => imagefilledpolygon($small, [100, 40, 145, 118, 55, 118], $main),
        };

        $lines = explode("\n", wordwrap(iconv('UTF-8', 'ASCII//TRANSLIT', $name) ?: 'Product', 26, "\n", true));

        foreach (array_slice($lines, 0, 2) as $i => $line) {
            imagestring($small, 3, (int) max(0, (200 - strlen($line) * 7) / 2), 156 + $i * 15, $line, $ink);
        }

        $large = imagescale($small, 900, 900, IMG_NEAREST_NEIGHBOUR);

        if ($large === false) {
            throw new RuntimeException('Could not draw a demonstration photo.');
        }

        $path = (string) tempnam(sys_get_temp_dir(), 'demo');
        imagepng($large, $path);

        return $path;
    }
}
