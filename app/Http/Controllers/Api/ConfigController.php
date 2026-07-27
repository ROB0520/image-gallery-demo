<?php

namespace App\Http\Controllers\Api;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class ConfigController
{
    public function __invoke(): JsonResponse
    {
        $dbReady = false;
        try {
            DB::connection()->getPdo();
            $dbReady = true;
        } catch (\Throwable) {
            // Database not available
        }

        return response()->json([
            'app_name' => config('app.name'),
            'app_env' => config('app.env'),
            'db_ready' => $dbReady,
            'upload_max' => config('image-gallery.upload_max', '16M'),
        ]);
    }
}
