<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('pms_properties', function (Blueprint $table) {
            $table->string('id', 100)->primary();
            $table->string('code', 32)->index();
            $table->string('name', 191);
            $table->string('pid', 191);
            $table->string('base_url', 255)->default('https://app.inngeniuspms.com/hoteldesk/db.jsp');
            $table->string('username', 191);
            $table->text('password_encrypted');
            $table->string('currency', 16)->default('USD');
            $table->string('timezone', 64)->default('Asia/Phnom_Penh');
            $table->json('hidden_room_types')->nullable();
            $table->boolean('enabled')->default(true)->index();

            // Reservation sync watermark
            $table->unsignedBigInteger('res_highest_id')->default(0);
            $table->date('res_oldest_created')->nullable();
            $table->unsignedInteger('res_backfill_page')->default(0);
            $table->boolean('res_reached_end')->default(false);
            $table->timestamp('res_last_synced_at')->nullable();

            // Charges sync watermark
            $table->unsignedBigInteger('chg_highest_id')->default(0);
            $table->date('chg_oldest_created')->nullable();
            $table->unsignedInteger('chg_backfill_page')->default(0);
            $table->boolean('chg_reached_end')->default(false);
            $table->timestamp('chg_last_synced_at')->nullable();

            $table->timestamps();
        });

        Schema::create('pms_reservations', function (Blueprint $table) {
            $table->id();
            $table->string('property_id', 100);
            $table->unsignedBigInteger('res_id');
            $table->tinyInteger('state')->default(0)->index();
            $table->string('roomtype', 191)->default('');
            $table->string('roomno', 100)->default('');
            $table->date('cindate')->nullable();
            $table->date('coutdate')->nullable();
            $table->decimal('avg_rate', 12, 2)->default(0);
            $table->date('created_day')->nullable()->index();
            $table->timestamp('updated_at')->useCurrent()->useCurrentOnUpdate();

            $table->foreign('property_id')->references('id')->on('pms_properties')->onDelete('cascade');
            $table->unique(['property_id', 'res_id'], 'uniq_prop_res');
            $table->index(['property_id', 'cindate', 'coutdate'], 'idx_prop_stay');
            $table->index(['property_id', 'state'], 'idx_prop_state');
        });

        Schema::create('pms_charges', function (Blueprint $table) {
            $table->id();
            $table->string('property_id', 100);
            $table->char('charge_key', 64);
            $table->unsignedBigInteger('charge_id')->default(0);
            $table->unsignedBigInteger('reservation_id')->default(0);
            $table->unsignedBigInteger('folioitem_id')->default(0);
            $table->string('tax_id', 64)->nullable();
            $table->string('typeofcharge', 64)->default('');
            $table->date('chargedate')->nullable();
            $table->date('created_day')->nullable()->index();
            $table->decimal('amount', 12, 4)->default(0);
            $table->string('tax', 120)->default('None');
            $table->string('product', 191)->default('');
            $table->timestamp('updated_at')->useCurrent()->useCurrentOnUpdate();

            $table->foreign('property_id')->references('id')->on('pms_properties')->onDelete('cascade');
            $table->unique(['property_id', 'charge_key'], 'uniq_prop_charge');
            $table->index(['property_id', 'chargedate', 'typeofcharge'], 'idx_prop_chg_date_type');
            $table->index(['property_id', 'reservation_id'], 'idx_prop_chg_res');
        });

        Schema::create('pms_sync_logs', function (Blueprint $table) {
            $table->id();
            $table->string('property_id', 100)->index();
            $table->string('meta', 40);
            $table->string('mode', 20);
            $table->unsignedInteger('pages_fetched')->default(0);
            $table->unsignedInteger('rows_upserted')->default(0);
            $table->boolean('reached_end')->default(false);
            $table->text('error')->nullable();
            $table->unsignedInteger('duration_ms')->default(0);
            $table->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pms_sync_logs');
        Schema::dropIfExists('pms_charges');
        Schema::dropIfExists('pms_reservations');
        Schema::dropIfExists('pms_properties');
    }
};
