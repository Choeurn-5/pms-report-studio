<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasColumn('pms_reservations', 'party')) {
            Schema::table('pms_reservations', function (Blueprint $table) {
                $table->boolean('party')->default(false)->after('avg_rate');
                $table->unsignedBigInteger('party_id')->default(0)->after('party');
                $table->string('source', 120)->default('')->after('party_id');
                $table->unsignedSmallInteger('nadult')->default(0)->after('source');
                $table->unsignedSmallInteger('nchild')->default(0)->after('nadult');
            });
        }
    }

    public function down(): void
    {
        $cols = array_filter(
            ['party', 'party_id', 'source', 'nadult', 'nchild'],
            fn ($c) => Schema::hasColumn('pms_reservations', $c)
        );
        if (!empty($cols)) {
            Schema::table('pms_reservations', function (Blueprint $table) use ($cols) {
                $table->dropColumn($cols);
            });
        }
    }
};
