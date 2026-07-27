<?php

use App\Http\Controllers\UploadController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'Gallery');
Route::inertia('/upload', 'Upload');
Route::inertia('/view/{id}', 'View');

// Serve uploaded images from storage (outside public/)
Route::get('/uploads/{path}', [UploadController::class, 'serve'])
    ->where('path', '.*');
