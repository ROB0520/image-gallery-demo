<?php

namespace App\Http\Controllers;

use Illuminate\Support\Facades\File;

class UploadController
{
    /**
     * Serve uploaded images from uploads/ directory (outside public/)
     */
    public function serve(string $path)
    {
        $fullPath = config('image-gallery.upload_dir') . '/' . $path;

        $real = realpath($fullPath);
        $uploadsDir = realpath(config('image-gallery.upload_dir'));
        if ($real === false || !str_starts_with($real, $uploadsDir)) {
            abort(404);
        }

        if (!File::exists($real)) {
            abort(404);
        }

        $ext = pathinfo($path, PATHINFO_EXTENSION);
        $mimeTypes = [
            'jpg' => 'image/jpeg',
            'jpeg' => 'image/jpeg',
            'png' => 'image/png',
            'gif' => 'image/gif',
            'webp' => 'image/webp',
            'svg' => 'image/svg+xml',
        ];

        $mime = $mimeTypes[strtolower($ext)] ?? 'application/octet-stream';

        return response()->file($real, [
            'Content-Type' => $mime,
            'Cache-Control' => 'public, max-age=31536000, immutable',
        ]);
    }
}
