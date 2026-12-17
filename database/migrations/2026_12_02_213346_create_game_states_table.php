<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Epochstone (BRIEF 7): the game is a permanent state per player instead of runs.
 * The client sends POST /api/game/sync; the server checks and stores the state here.
 * Rejected syncs are logged in game_rejections.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_states', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedInteger('seed');
            $table->unsignedInteger('age')->default(1);
            $table->unsignedInteger('max_age')->default(1);
            $table->double('rubble')->default(0);
            $table->double('earned_age')->default(0);   // Rubble earned in this age (Echoes formula)
            $table->double('damage_age')->default(0);   // damage dealt to the Crust of this age
            $table->json('workers');
            $table->unsignedInteger('tool')->default(0);
            $table->unsignedBigInteger('echoes')->default(0);
            $table->double('age_time')->default(0);     // accepted game seconds in this age
            $table->double('clock')->default(0);        // accepted game seconds in total
            $table->unsignedTinyInteger('heart_nodes')->default(0);
            $table->unsignedTinyInteger('node_hits')->default(0);
            $table->json('abilities_used')->nullable(); // ability key => clock when used
            $table->double('lifetime_damage')->default(0);
            $table->double('dps_at_last_sync')->default(0);
            $table->timestamp('last_sync_at')->nullable();
            $table->timestamp('age_started_at')->nullable();
            $table->string('week_key', 10)->nullable(); // ISO week of week_ages
            $table->unsignedInteger('week_ages')->default(0);
            $table->json('week_passed')->nullable();    // rival guilds passed this week
            $table->string('spark_day', 10)->nullable();
            $table->unsignedInteger('sparks_today')->default(0);
            $table->unsignedInteger('fastest_age10')->nullable(); // seconds from sign-up to breaking age 10
            $table->json('offline_report')->nullable();
            $table->timestamps();
            $table->index(['age', 'damage_age']);
        });

        Schema::create('game_rejections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('reason', 40);
            $table->json('payload')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });

        Schema::table('game_profiles', function (Blueprint $table) {
            $table->string('perk', 40)->nullable()->after('skin');
            $table->string('frame', 40)->nullable()->after('perk');
        });
    }

    public function down(): void
    {
        Schema::table('game_profiles', function (Blueprint $table) {
            $table->dropColumn(['perk', 'frame']);
        });
        Schema::dropIfExists('game_rejections');
        Schema::dropIfExists('game_states');
    }
};
