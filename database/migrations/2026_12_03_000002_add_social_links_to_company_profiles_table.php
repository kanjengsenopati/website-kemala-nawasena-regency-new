<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('company_profiles', function (Blueprint $table): void {
            if (! Schema::hasColumn('company_profiles', 'instagram_url')) {
                $table->string('instagram_url', 255)->nullable()->after('email');
            }
            if (! Schema::hasColumn('company_profiles', 'facebook_url')) {
                $table->string('facebook_url', 255)->nullable()->after('instagram_url');
            }
            if (! Schema::hasColumn('company_profiles', 'tiktok_url')) {
                $table->string('tiktok_url', 255)->nullable()->after('facebook_url');
            }
            if (! Schema::hasColumn('company_profiles', 'youtube_url')) {
                $table->string('youtube_url', 255)->nullable()->after('tiktok_url');
            }
            if (! Schema::hasColumn('company_profiles', 'linkedin_url')) {
                $table->string('linkedin_url', 255)->nullable()->after('youtube_url');
            }
        });
    }

    public function down(): void
    {
        Schema::table('company_profiles', function (Blueprint $table): void {
            $table->dropColumn([
                'instagram_url',
                'facebook_url',
                'tiktok_url',
                'youtube_url',
                'linkedin_url',
            ]);
        });
    }
};
