<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('company_profiles', function (Blueprint $table): void {
            $table->decimal('kpr_interest_rate', 5, 2)->default(5.00)->after('active_theme_preset');
            $table->unsignedTinyInteger('kpr_min_dp')->default(10)->after('kpr_interest_rate');
            $table->unsignedTinyInteger('kpr_max_dp')->default(50)->after('kpr_min_dp');
            $table->unsignedTinyInteger('kpr_default_dp')->default(20)->after('kpr_max_dp');
            $table->unsignedTinyInteger('kpr_default_tenor')->default(15)->after('kpr_default_dp');
        });
    }

    public function down(): void
    {
        Schema::table('company_profiles', function (Blueprint $table): void {
            $table->dropColumn([
                'kpr_interest_rate',
                'kpr_min_dp',
                'kpr_max_dp',
                'kpr_default_dp',
                'kpr_default_tenor',
            ]);
        });
    }
};
