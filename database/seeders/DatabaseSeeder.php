<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Demo accounts use a published password, so never create them live.
        if (app()->isProduction()) {
            $this->command?->warn('Demo data are not seeded in production.');

            return;
        }

        // User::factory(10)->create();

        // Not a factory: seeding must be repeatable and work without dev packages.
        User::query()->firstOrCreate(
            ['email' => 'test@example.com'],
            ['name' => 'Test User', 'password' => 'password'],
        );
        $this->call([
            RoleUsersSeeder::class,
            FeaturedProductSeeder::class,
            DemoMarketplaceSeeder::class,
        ]);
    }
}
