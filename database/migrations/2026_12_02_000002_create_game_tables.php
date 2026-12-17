<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('game_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained();
            $table->string('weapon', 40)->default('blaster');
            $table->string('skin', 40)->default('standard');
            $table->unsignedInteger('extra_lives')->default(0);
            $table->unsignedBigInteger('best_score')->default(0);
            $table->timestamps();
        });

        Schema::create('game_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained();
            $table->string('item_key', 40);
            $table->unsignedInteger('level')->default(1);
            $table->timestamps();
            $table->unique(['user_id', 'item_key']);
        });

        Schema::create('game_runs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained();
            $table->timestamp('started_at');
            $table->timestamp('finished_at')->nullable();
            $table->unsignedBigInteger('score')->default(0);
            $table->unsignedInteger('wave')->default(0);
            $table->unsignedInteger('kills')->default(0);
            $table->unsignedInteger('duration')->default(0); // seconds
            $table->unsignedInteger('lives_used')->default(0);
            $table->string('weapon', 40);
            $table->timestamps();
            $table->index(['user_id', 'score']);
        });

        Schema::create('game_bot_results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('game_run_id')->constrained()->cascadeOnDelete();
            $table->string('bot_key', 40);
            $table->unsignedBigInteger('score');
            $table->timestamps();
            $table->index(['bot_key', 'score']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_bot_results');
        Schema::dropIfExists('game_runs');
        Schema::dropIfExists('game_items');
        Schema::dropIfExists('game_profiles');
    }
};
