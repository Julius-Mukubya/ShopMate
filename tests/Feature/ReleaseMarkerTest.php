<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReleaseMarkerTest extends TestCase
{
    use RefreshDatabase;

    public function test_pages_name_the_deployed_release_only_when_there_is_one(): void
    {
        config(['app.release' => '']);
        $this->get('/login')->assertOk()->assertDontSee('name="release"', false);

        config(['app.release' => 'abc123']);
        $this->get('/login')->assertOk()->assertSee('<meta name="release" content="abc123">', false);
    }
}
