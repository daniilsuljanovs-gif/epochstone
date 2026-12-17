<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Task 07: lifetime stats and mission progress (counters), rewards granted once per key
 * (missions, achievements, season track, honours), selected title and trail, checked run stats.
 */
return new class extends Migration
{
    public function up(): void
    {
        // bucket: 'life' (lifetime stats), 'd2026-12-02' (UTC day), 'w2026-49' (ISO week),
        // 'season:<key>' (season points). metric: stat name or 'mission:<key>'.
        Schema::create('game_counters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('bucket', 40);
            $table->string('metric', 60);
            $table->unsignedBigInteger('value')->default(0);
            $table->timestamps();
            $table->unique(['user_id', 'bucket', 'metric']);
        });

        // One row per reward ever granted; the unique key makes every reward a one-time grant.
        Schema::create('game_rewards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('key', 100);
            $table->string('kind', 20); // mission | career | achievement | season | honour
            $table->json('reward');
            $table->timestamps();
            $table->unique(['user_id', 'key']);
            $table->index(['user_id', 'kind']);
        });

        Schema::table('game_profiles', function (Blueprint $table) {
            $table->string('title', 60)->nullable()->after('skin');
            $table->string('trail', 40)->nullable()->after('title');
        });

        Schema::table('game_runs', function (Blueprint $table) {
            $table->json('stats')->nullable()->after('lives_used');
            $table->boolean('counted')->default(false)->after('stats');
        });
    }

    public function down(): void
    {
        Schema::table('game_runs', function (Blueprint $table) {
            $table->dropColumn(['stats', 'counted']);
        });
        Schema::table('game_profiles', function (Blueprint $table) {
            $table->dropColumn(['title', 'trail']);
        });
        Schema::dropIfExists('game_rewards');
        Schema::dropIfExists('game_counters');
    }
};
