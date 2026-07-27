<?php

namespace App\Http\Controllers\Api;

use App\Models\Image;
use App\Services\ImageStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ImageController
{
    private function imageStore(): ImageStore
    {
        return new ImageStore;
    }

    public function index(): JsonResponse
    {
        try {
            DB::connection()->getPdo();
            return response()->json(Image::orderBy('created_at', 'desc')->get());
        } catch (\Throwable) {
            return response()->json($this->imageStore()->getAll());
        }
    }

    public function store(Request $request): JsonResponse
    {
        try {
            $file = $request->file('image');
            $description = trim($request->input('description', ''));

            if (!$file) {
                return response()->json(['error' => 'No file received.'], 400);
            }
            if (!$file->isValid()) {
                $msg = match ($file->getError()) {
                    UPLOAD_ERR_INI_SIZE => 'File exceeds PHP upload_max_filesize limit.',
                    UPLOAD_ERR_FORM_SIZE => 'File exceeds MAX_FILE_SIZE directive.',
                    UPLOAD_ERR_PARTIAL => 'File was only partially uploaded.',
                    UPLOAD_ERR_NO_TMP_DIR => 'Server temp directory is missing.',
                    UPLOAD_ERR_CANT_WRITE => 'Failed to write file to disk.',
                    UPLOAD_ERR_EXTENSION => 'Upload blocked by a PHP extension.',
                    default => 'File upload failed.',
                };
                return response()->json(['error' => $msg], 400);
            }

            $allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
            if (!in_array($file->getMimeType(), $allowed)) {
                return response()->json(['error' => 'Invalid type. Allowed: JPG, PNG, GIF, WebP.'], 400);
            }

            $maxBytes = $this->parseSize(config('image-gallery.upload_max'));
            if ($file->getSize() > $maxBytes) {
                return response()->json(['error' => 'File too large. Max: ' . config('image-gallery.upload_max') . '.'], 400);
            }

            $ext = strtolower($file->getClientOriginalExtension()) ?: 'jpg';
            $filename = Str::uuid() . '.' . $ext;

            $now = now();
            $year = $now->format('Y');
            $month = $now->format('m');
            $relativePath = "$year/$month/$filename";

            $uploadDir = config('image-gallery.upload_dir') . "/$year/$month";
            if (!is_dir($uploadDir)) {
                mkdir($uploadDir, 0755, true);
            }
            // Copy from temp manually — move() can fail on Windows with php artisan serve
            copy($file->getRealPath(), "$uploadDir/$filename");

            $fullPath = "$uploadDir/$filename";
            $dimensions = @getimagesize($fullPath);
            $width = $dimensions[0] ?? null;
            $height = $dimensions[1] ?? null;

            try {
                DB::connection()->getPdo();
                $image = Image::create([
                    'filename' => $relativePath,
                    'original_name' => $file->getClientOriginalName(),
                    'description' => $description ?: null,
                    'mime_type' => $file->getMimeType(),
                    'file_size' => $file->getSize(),
                    'width' => $width,
                    'height' => $height,
                ]);
                return response()->json($image, 201);
            } catch (\Throwable) {
                // DB unavailable — fall back to file-based store
                $record = $this->imageStore()->insert([
                    'filename' => $relativePath,
                    'original_name' => $file->getClientOriginalName(),
                    'description' => $description ?: null,
                    'mime_type' => $file->getMimeType(),
                    'file_size' => $file->getSize(),
                    'width' => $width,
                    'height' => $height,
                ]);
                return response()->json($record, 201);
            }
        } catch (\Throwable $e) {
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    public function show(int $id): JsonResponse
    {
        try {
            DB::connection()->getPdo();
            $image = Image::find($id);
            if (!$image) {
                return response()->json(['error' => 'Not found'], 404);
            }
            return response()->json($image);
        } catch (\Throwable) {
            $img = $this->imageStore()->getById($id);
            if (!$img) {
                return response()->json(['error' => 'Not found'], 404);
            }
            return response()->json($img);
        }
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $description = trim($request->input('description', '')) ?: null;

        try {
            DB::connection()->getPdo();
            $image = Image::find($id);
            if (!$image) {
                return response()->json(['error' => 'Not found'], 404);
            }
            $image->update(['description' => $description]);
            return response()->json($image->fresh());
        } catch (\Throwable) {
            $updated = $this->imageStore()->update($id, ['description' => $description]);
            if (!$updated) {
                return response()->json(['error' => 'Not found'], 404);
            }
            return response()->json($updated);
        }
    }

    public function destroy(int $id): JsonResponse
    {
        $filename = null;

        try {
            DB::connection()->getPdo();
            $image = Image::find($id);
            if ($image) {
                $filename = $image->filename;
                $image->delete();
            }
        } catch (\Throwable) {
            $img = $this->imageStore()->getById($id);
            if ($img) {
                $filename = $img['filename'];
                $this->imageStore()->delete($id);
            }
        }

        if (!$filename) {
            return response()->json(['error' => 'Not found'], 404);
        }

        $filePath = config('image-gallery.upload_dir') . '/' . $filename;
        if (file_exists($filePath)) {
            @unlink($filePath);
        }

        return response()->json(['success' => true]);
    }

    private function parseSize(string $size): int
    {
        $unit = strtoupper(substr($size, -1));
        $val = (int) $size;
        return match ($unit) {
            'G' => $val * 1073741824,
            'M' => $val * 1048576,
            'K' => $val * 1024,
            default => $val,
        };
    }
}
