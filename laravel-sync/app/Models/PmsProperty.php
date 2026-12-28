<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PmsProperty extends Model
{
    protected $table = 'pms_properties';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $guarded = [];

    protected $casts = [
        'hidden_room_types' => 'array',
        'enabled' => 'boolean',
        'res_highest_id' => 'integer',
        'res_backfill_page' => 'integer',
        'res_reached_end' => 'boolean',
        'res_last_synced_at' => 'datetime',
        'chg_highest_id' => 'integer',
        'chg_backfill_page' => 'integer',
        'chg_reached_end' => 'boolean',
        'chg_last_synced_at' => 'datetime',
    ];

    protected $hidden = [
        'password_encrypted',
    ];
}
