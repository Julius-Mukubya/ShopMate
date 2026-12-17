<?php

namespace Tests\Feature;

use Tests\TestCase;

/** The System Guide must keep up with the Admin Centre: every page and every Aire BI page has its topic. */
class SystemGuideTest extends TestCase
{
    private function guide(): string
    {
        $files = glob(resource_path('js/components/admin-centre/modules/guide/content/*.ts')) ?: [];

        return implode("\n", array_map(fn (string $file): string => (string) file_get_contents($file), $files));
    }

    public function test_every_admin_centre_page_is_explained(): void
    {
        $nav = (string) file_get_contents(resource_path('js/components/admin-centre/nav.ts'));
        preg_match('/export type SectionId =(.*?);/s', $nav, $type);
        preg_match_all("/'([a-z-]+)'/", $type[1], $ids);
        $guide = $this->guide();

        $this->assertGreaterThan(30, count($ids[1]));

        foreach (array_diff($ids[1], ['guide']) as $id) {
            $this->assertMatchesRegularExpression("/page\\(\\s*'{$id}',|id: '{$id}',|section: '{$id}'/", $guide, "No guide topic for the {$id} page.");
        }
    }

    public function test_every_aire_bi_page_is_explained(): void
    {
        $pages = (string) file_get_contents(resource_path('js/components/admin-centre/modules/bi/pages.ts'));
        preg_match_all("/slug: '([a-z-]+)'/", $pages, $slugs);
        $guide = $this->guide();

        $this->assertCount(48, $slugs[1]);

        foreach ($slugs[1] as $slug) {
            $this->assertMatchesRegularExpression("/analysis\\(\\s*'{$slug}',/", $guide, "No guide topic for the {$slug} analysis page.");
        }
    }

    public function test_the_guide_sits_above_overview_and_overview_is_still_the_landing_page(): void
    {
        $nav = (string) file_get_contents(resource_path('js/components/admin-centre/nav.ts'));
        $centre = (string) file_get_contents(resource_path('js/components/admin-centre/centre.tsx'));

        $this->assertLessThan(strpos($nav, "id: 'overview',"), strpos($nav, "id: 'guide',"));
        $this->assertStringContainsString(": 'overview';", $centre);
    }
}
