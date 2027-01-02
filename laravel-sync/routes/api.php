<?php

use App\Http\Controllers\SyncApiController;
use App\Http\Middleware\VerifySyncApiKey;
use Illuminate\Support\Facades\Route;

Route::middleware([VerifySyncApiKey::class])->group(function () {
    Route::get('/health', [SyncApiController::class, 'health']);
    Route::post('/properties/upsert', [SyncApiController::class, 'upsertProperty']);
    Route::post('/properties/{id}/hidden-room-types', [SyncApiController::class, 'updateHiddenRoomTypes']);
    Route::delete('/properties/{id}', [SyncApiController::class, 'deleteProperty']);
    Route::get('/reports/revenue-analysis', [SyncApiController::class, 'revenueAnalysis']);
    Route::get('/reports/history-forecast', [SyncApiController::class, 'historyForecast']);
    Route::post('/sync/trigger', [SyncApiController::class, 'triggerSync']);
    Route::match(['get', 'post'], '/cron/sync', [SyncApiController::class, 'cronSync']);
});
