<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Coins earned in play: source of every wallet row (purchased / earned / spent), crystals and
 * reward of each run, and ship level rewards granted once per user and milestone.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('wallet_transactions', function (Blueprint $table) {
            $table->string('source', 20)->default('purchased')->after('type');
            $table->index(['user_id', 'type', 'created_at']);
        });

        // Existing rows: payments were purchases, every debit was spending.
        DB::table('wallet_transactions')->where('amount', '<', 0)->update(['source' => 'spent']);
        DB::table('wallet_transactions')->where('amount', '>', 0)->where('type', '!=', 'purchase')->update(['source' => 'earned']);

        Schema::table('game_runs', function (Blueprint $table) {
            $table->unsignedInteger('crystals')->default(0)->after('kills');
            $table->unsignedInteger('earned')->default(0)->after('crystals');
        });

        Schema::create('game_level_rewards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained();
            $table->unsignedInteger('level');
            $table->json('reward');
            $table->timestamps();
            $table->unique(['user_id', 'level']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_level_rewards');

        Schema::table('game_runs', function (Blueprint $table) {
            $table->dropColumn(['crystals', 'earned']);
        });

        Schema::table('wallet_transactions', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'type', 'created_at']);
            $table->dropColumn('source');
        });
    }
};
