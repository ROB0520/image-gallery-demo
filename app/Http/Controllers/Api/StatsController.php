<?php

namespace App\Http\Controllers\Api;

use App\Models\Image;
use App\Services\ImageStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class StatsController
{
    public function __invoke(): JsonResponse
    {
        try {
            DB::connection()->getPdo();
            $count = Image::count();
            $totalSize = Image::sum('file_size');
            return response()->json([
                'count' => $count,
                'total_size' => (int) $totalSize,
            ]);
        } catch (\Throwable) {
            $store = new ImageStore;
            return response()->json($store->getStats());
        }
    }
}
