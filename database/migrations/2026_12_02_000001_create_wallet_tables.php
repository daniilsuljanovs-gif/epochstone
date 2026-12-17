<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained();
            $table->string('package_key')->nullable();
            $table->string('title');
            $table->unsignedBigInteger('coins');
            $table->unsignedBigInteger('amount'); // cents
            $table->string('currency', 3);
            $table->string('status', 20)->default('pending')->index();
            $table->string('driver', 40);
            $table->string('payment_reference')->nullable()->unique();
            $table->json('customer'); // billing data snapshot at the time of the order
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('failed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('wallet_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained();
            $table->bigInteger('amount'); // positive credit, negative debit
            $table->unsignedBigInteger('balance_after');
            $table->string('type', 30); // purchase, spend, adjustment
            $table->string('description');
            $table->foreignId('order_id')->nullable()->constrained();
            $table->json('meta')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->string('number')->unique();
            $table->foreignId('order_id')->unique()->constrained();
            $table->foreignId('user_id')->constrained();
            $table->timestamp('issued_at');
            $table->json('seller');
            $table->json('buyer');
            $table->json('lines');
            $table->unsignedBigInteger('amount');
            $table->string('currency', 3);
            $table->string('payment_reference');
            $table->string('descriptor');
            $table->timestamps();
        });

        Schema::create('sequences', function (Blueprint $table) {
            $table->string('name')->primary();
            $table->unsignedBigInteger('value')->default(0);
        });

        Schema::create('consents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained();
            $table->foreignId('order_id')->nullable()->constrained();
            $table->string('type', 30); // registration, purchase
            $table->json('documents'); // {terms: "1.0", privacy: "1.0", ...}
            $table->json('statements'); // exact texts the user agreed to
            $table->string('ip', 45);
            $table->text('user_agent')->nullable();
            $table->timestamp('accepted_at');
            $table->timestamps();
        });

        Schema::create('contact_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->string('email');
            $table->string('subject');
            $table->text('message');
            $table->string('ip', 45)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contact_messages');
        Schema::dropIfExists('consents');
        Schema::dropIfExists('sequences');
        Schema::dropIfExists('invoices');
        Schema::dropIfExists('wallet_transactions');
        Schema::dropIfExists('orders');
    }
};
