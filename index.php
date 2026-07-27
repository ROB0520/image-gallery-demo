<?php
/**
 * Image Gallery — PHP 8
 *
 * Single-file application with clean URL routing, PDO CRUD, file uploads,
 * and JSON API endpoints matching all other framework variants.
 */

// ── 1. Config ────────────────────────────────────────

$config = [
    'db_url'     => getenv('DATABASE_URL') ?: 'mysql://gallery_user:gallery_pass@db:3306/gallery?charset=utf8mb4',
    'app_env'    => getenv('APP_ENV')      ?: 'production',
    'app_name'   => getenv('APP_NAME')     ?: 'Gallery',
    'upload_max' => getenv('UPLOAD_MAX_SIZE')  ?: '16M',
    'upload_dir' => __DIR__ . '/uploads',
    'data_dir'   => __DIR__ . '/data',
];

// ── 2. Bootstrap ─────────────────────────────────────

foreach (['data_dir', 'upload_dir'] as $dir) {
    if (!is_dir($config[$dir])) {
        mkdir($config[$dir], 0755, true);
    }
    if (!is_writable($config[$dir])) {
        @chmod($config[$dir], 0755);
    }
}

if ($config['app_env'] === 'development') {
    error_reporting(E_ALL);
    ini_set('display_errors', '1');
}

if (session_status() === PHP_SESSION_NONE) session_start();

// ── 3. Database ──────────────────────────────────────

function getDbConnection(array $config): ?PDO
{
    static $pdo = null;
    if ($pdo !== null) return $pdo;

    $parts = parse_url($config['db_url']);
    if ($parts === false || !isset($parts['host'])) return null;

    $scheme   = $parts['scheme'] ?? 'mysql';
    $host     = $parts['host'];
    $port     = $parts['port'] ?? 3306;
    $user     = $parts['user'] ?? 'root';
    $pass     = $parts['pass'] ?? '';
    $dbName   = isset($parts['path']) ? ltrim($parts['path'], '/') : '';
    $options  = [];
    if (isset($parts['query'])) {
        parse_str($parts['query'], $options);
    }
    $charset  = $options['charset'] ?? 'utf8mb4';

    $dsn = sprintf('%s:host=%s;port=%s;dbname=%s;charset=%s',
        $scheme, $host, $port, $dbName, $charset);

    try {
        $pdo = new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        return $pdo;
    } catch (PDOException $e) {
        return null;
    }
}

function initSchema(array $config): bool
{
    $pdo = getDbConnection($config);
    if (!$pdo) return false;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS images (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            filename VARCHAR(255) NOT NULL UNIQUE,
            original_name VARCHAR(255) NOT NULL,
            description TEXT NULL,
            mime_type VARCHAR(127) NOT NULL DEFAULT 'image/jpeg',
            file_size INT UNSIGNED NOT NULL DEFAULT 0,
            width INT UNSIGNED NULL,
            height INT UNSIGNED NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
        return true;
    } catch (PDOException $e) {
        return false;
    }
}

// ── 4. Helpers ───────────────────────────────────────

function parseSize(string $size): int
{
    $unit = strtoupper(substr($size, -1));
    $val  = (int)$size;
    return match ($unit) { 'G' => $val * 1073741824, 'M' => $val * 1048576, 'K' => $val * 1024, default => $val };
}

function formatBytes(int $bytes): string
{
    if ($bytes === 0) return '0 B';
    $units = ['B', 'KB', 'MB', 'GB'];
    $pow   = min(floor(log($bytes) / log(1024)), 3);
    return round($bytes / (1024 ** $pow), $pow > 0 ? 1 : 0) . ' ' . $units[$pow];
}

function formatDate(string $dateStr): string
{
    if (!$dateStr) return '';
    $ts = strtotime($dateStr);
    return date('F j, Y g:i A', $ts);
}

function jsonResponse(mixed $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function jsonError(string $msg, int $status = 400): void
{
    jsonResponse(['error' => $msg], $status);
}

function setFlash(string $type, string $msg): void
{
    $_SESSION['flash'] = ['type' => $type, 'message' => $msg];
}

function getFlash(): ?array
{
    if (isset($_SESSION['flash'])) {
        $f = $_SESSION['flash'];
        unset($_SESSION['flash']);
        return $f;
    }
    return null;
}

function redirect(string $url): void
{
    session_write_close();
    header('Location: ' . $url);
    exit;
}

function getRequestMethod(): string
{
    return strtoupper($_SERVER['REQUEST_METHOD']);
}

function getPath(): string
{
    $uri = $_SERVER['REQUEST_URI'];
    $path = parse_url($uri, PHP_URL_PATH);
    return rtrim($path, '/') ?: '/';
}

function jsonDecodeBody(): ?array
{
    $raw = file_get_contents('php://input');
    if (!$raw) return null;
    $data = json_decode($raw, true);
    return is_array($data) ? $data : null;
}

// ── 5. CRUD ──────────────────────────────────────────

function handleUpload(array &$config): array|false
{
    $pdo = getDbConnection($config);

    $yearDir = $config['upload_dir'] . '/' . date('Y');
    $monthDir = $yearDir . '/' . date('m');
    if (!is_dir($monthDir)) mkdir($monthDir, 0755, true);

    if (!isset($_FILES['image']) || $_FILES['image']['error'] !== UPLOAD_ERR_OK) {
        return false;
    }

    $file     = $_FILES['image'];
    $desc     = trim($_POST['description'] ?? '');
    $origName = basename($file['name']);

    $allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    $finfo   = finfo_open(FILEINFO_MIME_TYPE);
    $mime    = finfo_file($finfo, $file['tmp_name']);
    finfo_close($finfo);

    if (!in_array($mime, $allowed, true)) {
        return false;
    }

    $maxBytes = parseSize($config['upload_max']);
    if ($file['size'] > $maxBytes) {
        return false;
    }

    $ext          = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    $filename     = bin2hex(random_bytes(12)) . '.' . $ext;
    $relativePath = date('Y') . '/' . date('m') . '/' . $filename;
    $destPath     = $config['upload_dir'] . '/' . $relativePath;

    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        return false;
    }

    $info   = @getimagesize($destPath);
    $width  = $info[0] ?? null;
    $height = $info[1] ?? null;

    if ($pdo) {
        try {
            $stmt = $pdo->prepare("INSERT INTO images
                (filename, original_name, description, mime_type, file_size, width, height)
                VALUES (:f, :o, :d, :m, :s, :w, :h)");
            $stmt->execute([
                ':f' => $relativePath, ':o' => $origName, ':d' => $desc ?: null,
                ':m' => $mime, ':s' => $file['size'], ':w' => $width, ':h' => $height,
            ]);
            $id = $pdo->lastInsertId();
            $stmt = $pdo->prepare("SELECT * FROM images WHERE id = :id");
            $stmt->execute([':id' => $id]);
            return $stmt->fetch();
        } catch (PDOException $e) {
            @unlink($destPath);
            return false;
        }
    }

    $record = [
        'filename'      => $relativePath,
        'original_name' => $origName,
        'description'   => $desc ?: null,
        'mime_type'     => $mime,
        'file_size'     => $file['size'],
        'width'         => $width,
        'height'        => $height,
    ];
    $entry = jsonInsert($config['data_dir'], $record);
    if (!$entry) {
        @unlink($destPath);
        return false;
    }
    return $entry;
}

function handleDelete(array &$config, int $id): array|false
{
    $pdo = getDbConnection($config);
    $filename = null;

    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT filename FROM images WHERE id = :id");
            $stmt->execute([':id' => $id]);
            $img = $stmt->fetch();
            if ($img) {
                $filename = $img['filename'];
                $pdo->prepare("DELETE FROM images WHERE id = :id")->execute([':id' => $id]);
            }
        } catch (PDOException $e) {
            return false;
        }
    } else {
        $img = jsonGetById($config['data_dir'], $id);
        if ($img) {
            $filename = $img['filename'];
            jsonDelete($config['data_dir'], $id);
        }
    }

    if (!$filename) return false;

    $path = $config['upload_dir'] . '/' . $filename;
    if (file_exists($path)) @unlink($path);

    return ['success' => true];
}

function handleUpdate(array &$config, int $id, ?string $description): array|false
{
    $pdo = getDbConnection($config);

    if ($pdo) {
        try {
            $stmt = $pdo->prepare("UPDATE images SET description = :d WHERE id = :id");
            $stmt->execute([':d' => $description, ':id' => $id]);
            if ($stmt->rowCount() === 0) return false;
            $stmt = $pdo->prepare("SELECT * FROM images WHERE id = :id");
            $stmt->execute([':id' => $id]);
            return $stmt->fetch();
        } catch (PDOException $e) {
            return false;
        }
    }

    $existing = jsonGetById($config['data_dir'], $id);
    if (!$existing) return false;
    return jsonUpdate($config['data_dir'], $id, ['description' => $description]);
}

function getImage(array &$config, int $id): ?array
{
    $pdo = getDbConnection($config);
    if ($pdo) {
        try {
            $stmt = $pdo->prepare("SELECT * FROM images WHERE id = :id");
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch();
            if ($row) {
                $row['id'] = (string)$row['id'];
                return $row;
            }
            return null;
        } catch (PDOException $e) { /* fall through */ }
    }
    return jsonGetById($config['data_dir'], $id);
}

function getAllImages(array &$config): array
{
    $pdo = getDbConnection($config);
    if ($pdo) {
        try {
            $rows = $pdo->query("SELECT * FROM images ORDER BY created_at DESC")->fetchAll() ?: [];
            return array_map(fn($r) => (array)$r, $rows);
        } catch (PDOException $e) { /* fall through */ }
    }
    return jsonGetAll($config['data_dir']);
}

function getStatsData(array &$config): array
{
    $pdo = getDbConnection($config);
    if ($pdo) {
        try {
            return $pdo->query("SELECT COUNT(*) as count, COALESCE(SUM(file_size), 0) as total_size FROM images")->fetch()
                ?: ['count' => 0, 'total_size' => 0];
        } catch (PDOException $e) { /* fall through */ }
    }
    return jsonGetStats($config['data_dir']);
}

// ── 6. File-based Store (fallback when DB unavailable) ──

function jsonStoreRead(string $dataDir): array {
    $path = $dataDir . '/images.json';
    if (!file_exists($path)) return [];
    $data = @file_get_contents($path);
    if ($data === false || $data === '') return [];
    $decoded = json_decode($data, true);
    return is_array($decoded) ? $decoded : [];
}

function jsonStoreWrite(string $dataDir, array $images): bool {
    $path = $dataDir . '/images.json';
    if (!is_dir(dirname($path)) && !mkdir(dirname($path), 0755, true)) return false;
    return file_put_contents($path, json_encode($images, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)) !== false;
}

function jsonGetAll(string $dataDir): array {
    $images = jsonStoreRead($dataDir);
    usort($images, fn($a, $b) => strcmp($b['created_at'] ?? '', $a['created_at'] ?? ''));
    return $images;
}

function jsonGetById(string $dataDir, int $id): ?array {
    foreach (jsonStoreRead($dataDir) as $img) {
        if ((int)($img['id'] ?? 0) === $id) return $img;
    }
    return null;
}

function jsonInsert(string $dataDir, array $record): ?array {
    $images = jsonStoreRead($dataDir);
    $maxId = 0;
    foreach ($images as $img) {
        if (($img['id'] ?? 0) > $maxId) $maxId = (int)$img['id'];
    }
    $record['id'] = $maxId + 1;
    $now = date('Y-m-d H:i:s');
    $record['created_at'] = $now;
    $record['updated_at'] = $now;
    $images[] = $record;
    if (!jsonStoreWrite($dataDir, $images)) return null;
    return $record;
}

function jsonUpdate(string $dataDir, int $id, array $data): ?array {
    $images = jsonStoreRead($dataDir);
    $found = false;
    foreach ($images as &$img) {
        if ((int)($img['id'] ?? 0) === $id) {
            foreach ($data as $key => $value) {
                $img[$key] = $value;
            }
            $img['updated_at'] = date('Y-m-d H:i:s');
            $found = true;
            break;
        }
    }
    unset($img);
    if (!$found) return null;
    if (!jsonStoreWrite($dataDir, $images)) return null;
    foreach ($images as $img) {
        if ((int)($img['id'] ?? 0) === $id) return $img;
    }
    return null;
}

function jsonDelete(string $dataDir, int $id): bool {
    $images = jsonStoreRead($dataDir);
    $before = count($images);
    $images = array_filter($images, fn($img) => (int)($img['id'] ?? 0) !== $id);
    if (count($images) === $before) return false;
    return jsonStoreWrite($dataDir, array_values($images));
}

function jsonGetStats(string $dataDir): array {
    $images = jsonStoreRead($dataDir);
    $count = count($images);
    $totalSize = 0;
    foreach ($images as $img) {
        $totalSize += (int)($img['file_size'] ?? 0);
    }
    return ['count' => $count, 'total_size' => $totalSize];
}

// ── 7. Router ────────────────────────────────────────

$dbReady  = initSchema($config);
$method   = getRequestMethod();
$path     = getPath();

// ── 7a. API routes ──────────────────────────────────

if (str_starts_with($path, '/api/')) {
    header('Content-Type: application/json');

    // GET /api/config
    if ($path === '/api/config' && $method === 'GET') {
        jsonResponse([
            'app_name' => $config['app_name'],
            'app_env'  => $config['app_env'],
            'db_ready' => $dbReady,
        ]);
    }

    // GET /api/stats
    if ($path === '/api/stats' && $method === 'GET') {
        jsonResponse(getStatsData($config));
    }

    // GET /api/images — list all
    if ($path === '/api/images' && $method === 'GET') {
        jsonResponse(getAllImages($config));
    }

    // POST /api/images — upload
    if ($path === '/api/images' && $method === 'POST') {
        $result = handleUpload($config);
        if ($result === false) {
            jsonError('Upload failed.', 400);
        }
        jsonResponse($result, 201);
    }

    // GET|PUT|DELETE /api/images/{id}
    if (preg_match('#^/api/images/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];

        if ($method === 'GET') {
            $img = getImage($config, $id);
            if (!$img) jsonError('Not found', 404);
            jsonResponse($img);
        }

        if ($method === 'PUT') {
            $body = jsonDecodeBody();
            $desc = isset($body['description']) ? (trim($body['description']) ?: null) : null;
            $updated = handleUpdate($config, $id, $desc);
            if ($updated === false) jsonError('Not found', 404);
            jsonResponse($updated);
        }

        if ($method === 'DELETE') {
            $result = handleDelete($config, $id);
            if ($result === false) jsonError('Not found', 404);
            jsonResponse($result);
        }
    }

    // GET /api/uploads/{path} — serve files
    if (preg_match('#^/api/uploads/(.+)$#', $path, $m)) {
        $segments = explode('/', $m[1]);
        $segments = array_values(array_filter($segments, fn($s) => $s !== ''));

        if (empty($segments)) jsonError('Not found', 404);

        // Directory traversal protection
        $uploadDir = realpath($config['upload_dir']);
        $requested = realpath($uploadDir . '/' . implode('/', $segments));

        if ($requested === false || !str_starts_with($requested, $uploadDir)) {
            jsonError('Forbidden', 403);
        }

        if (!file_exists($requested) || !is_file($requested)) {
            jsonError('Not found', 404);
        }

        $ext = strtolower(pathinfo($segments[count($segments) - 1], PATHINFO_EXTENSION));
        $mimeTypes = [
            'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png',
            'gif' => 'image/gif', 'webp' => 'image/webp', 'svg' => 'image/svg+xml',
        ];

        header('Content-Type: ' . ($mimeTypes[$ext] ?? 'application/octet-stream'));
        header('Cache-Control: public, max-age=31536000, immutable');
        readfile($requested);
        exit;
    }

    // Fallback for unknown API routes
    jsonError('Not found', 404);
}

// ── 7b. Form POST handlers ─────────────────────────

if ($method === 'POST') {
    // POST /upload — upload form submission
    if ($path === '/upload') {
        $result = handleUpload($config);
        if ($result) {
            setFlash('success', 'Uploaded successfully.');
            redirect('/');
        } else {
            setFlash('error', 'Upload failed.');
            redirect('/upload');
        }
    }

    // POST /view/{id} — update description
    if (preg_match('#^/view/(\d+)$#', $path, $m)) {
        $id = (int)$m[1];
        $desc = trim($_POST['description'] ?? '') ?: null;
        $result = handleUpdate($config, $id, $desc);
        if ($result) {
            setFlash('success', 'Updated.');
        } else {
            setFlash('error', 'Update failed.');
        }
        redirect('/view/' . $id);
    }
}

// ── 7c. Delete via GET (clean URL) ─────────────────

if (preg_match('#^/view/(\d+)/delete$#', $path, $m) && $method === 'GET') {
    $id = (int)$m[1];
    $result = handleDelete($config, $id);
    if ($result) {
        setFlash('success', 'Deleted successfully.');
    } else {
        setFlash('error', 'Delete failed.');
    }
    redirect('/');
}

// ── 7d. Page routes ─────────────────────────────────

// Extract route variables
$view     = 'list';
$viewId   = null;
$image    = null;

if ($path === '/upload') {
    $view = 'upload';
} elseif (preg_match('#^/view/(\d+)$#', $path, $m)) {
    $view = 'view';
    $viewId = (int)$m[1];
    $image = getImage($config, $viewId);
}

$stats  = getStatsData($config);
$images = getAllImages($config);
$flash  = getFlash();
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= htmlspecialchars($config['app_name']) ?></title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
        tailwind.config = {
            theme: {
                extend: {
                    colors: {
                        brand: { 50: '#eef2ff', 100: '#e0e7ff', 500: '#4f46e5', 600: '#4338ca', 700: '#3730a3', 800: '#1e1b4b' }
                    }
                }
            }
        }
    </script>
</head>
<body class="bg-gray-50 text-gray-900 min-h-screen flex flex-col">

<!-- ── Header ── -->
<header class="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-gray-100">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
        <a href="/" class="flex items-center gap-2 no-underline">
            <svg class="w-6 h-6 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
                <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 21h16.5A2.25 2.25 0 0022.5 18.75V5.25A2.25 2.25 0 0020.25 3H3.75A2.25 2.25 0 001.5 5.25v13.5A2.25 2.25 0 003.75 21z" />
            </svg>
            <span class="text-lg font-bold text-gray-900"><?= htmlspecialchars($config['app_name']) ?></span>
        </a>
        <nav class="flex items-center gap-1">
            <a href="/"
               class="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors no-underline <?= $view === 'list' ? 'bg-brand-50 text-brand-600' : 'text-gray-600 hover:bg-gray-100' ?>">
                Gallery
            </a>
            <a href="/upload"
               class="px-3 py-1.5 rounded-lg text-sm font-medium transition-colors no-underline <?= $view === 'upload' ? 'bg-brand-50 text-brand-600' : 'text-gray-600 hover:bg-gray-100' ?>">
                Upload
            </a>
        </nav>
    </div>
</header>

<!-- ── Stats bar ── -->
<div class="bg-white border-b border-gray-100">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 h-10 flex items-center gap-3 text-sm text-gray-500">
        <span><?= $stats['count'] ?> image<?= $stats['count'] !== 1 ? 's' : '' ?></span>
        <span class="w-1 h-1 rounded-full bg-gray-300"></span>
        <span><?= formatBytes((int)$stats['total_size']) ?> total</span>
        <?php if ($config['app_env'] !== 'production'): ?>
            <span class="w-1 h-1 rounded-full bg-gray-300"></span>
            <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-700">Dev mode</span>
        <?php endif; ?>
    </div>
</div>

<!-- ── DB offline banner ── -->
<?php if (!$dbReady): ?>
<div class="bg-amber-50 border-b border-amber-200">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex items-center gap-2 text-sm text-amber-700">
        <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
        <span>Database unavailable — running in file-only mode.</span>
    </div>
</div>
<?php endif; ?>

<!-- ── Flash messages ── -->
<?php if ($flash): ?>
<div class="max-w-6xl mx-auto px-4 sm:px-6 pt-4">
    <div class="px-4 py-3 rounded-lg text-sm font-medium flex items-center gap-2 <?= $flash['type'] === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200' ?>">
        <?php if ($flash['type'] === 'success'): ?>
        <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>
        <?php else: ?>
        <svg class="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
        <?php endif; ?>
        <span><?= htmlspecialchars($flash['message']) ?></span>
    </div>
</div>
<?php endif; ?>

<!-- ── Main ── -->
<main class="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex-1 w-full">

<?php if ($view === 'list'): ?>

    <?php /* ═══════════════════════════════════════════ GALLERY ═════════ */ ?>
    <div class="flex items-center justify-between mb-6">
        <h1 class="text-2xl font-bold">Gallery</h1>
        <a href="/upload"
           class="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors shadow-sm no-underline">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Upload
        </a>
    </div>

    <?php if (empty($images)): ?>
    <div class="flex flex-col items-center justify-center py-20 text-center">
        <svg class="w-16 h-16 text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        <h2 class="text-xl font-semibold text-gray-500 mb-2">No images yet</h2>
        <p class="text-gray-400 mb-6">Upload your first image to get started.</p>
        <a href="/upload"
           class="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 text-white font-medium rounded-lg hover:bg-brand-700 transition-colors shadow-sm no-underline">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Upload Image
        </a>
    </div>
    <?php else: ?>
    <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        <?php foreach ($images as $img): ?>
        <div class="group bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-all">
            <a href="/view/<?= $img['id'] ?>" class="block">
                <div class="aspect-[4/3] overflow-hidden bg-gray-100">
                    <img src="/uploads/<?= htmlspecialchars($img['filename']) ?>"
                         alt="<?= htmlspecialchars($img['original_name']) ?>"
                         loading="lazy"
                         class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
                </div>
            </a>
            <div class="p-3">
                <p class="text-sm font-medium text-gray-800 truncate"><?= htmlspecialchars($img['original_name']) ?></p>
                <div class="flex items-center justify-between mt-1">
                    <span class="text-xs text-gray-400"><?= formatBytes((int)$img['file_size']) ?></span>
<a href="/view/<?= $img['id'] ?>/delete"
   onclick="return confirm('Delete this image?')"
   class="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
   title="Delete">
                        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                    </a>
                </div>
            </div>
        </div>
        <?php endforeach; ?>
    </div>
    <?php endif; ?>

<?php elseif ($view === 'upload'): ?>

    <?php /* ═══════════════════════════════════════════ UPLOAD ══════════ */ ?>
    <div class="max-w-lg mx-auto">
        <h1 class="text-2xl font-bold mb-1">Upload Image</h1>
        <p class="text-sm text-gray-400 mb-6">JPEG, PNG, GIF, WebP &middot; Max <?= $config['upload_max'] ?></p>

        <form method="post" action="/upload" enctype="multipart/form-data" class="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
            <input type="hidden" name="MAX_FILE_SIZE" value="<?= parseSize($config['upload_max']) ?>">

            <div>
                <label for="image" class="block text-sm font-medium text-gray-700 mb-1.5">Choose image</label>
                <input type="file" name="image" id="image" required
                       accept="image/jpeg,image/png,image/gif,image/webp"
                       class="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-brand-50 file:text-brand-600 hover:file:bg-brand-100 transition-colors cursor-pointer">
            </div>

            <div>
                <label for="description" class="block text-sm font-medium text-gray-700 mb-1.5">
                    Description <span class="text-gray-400 font-normal">(optional)</span>
                </label>
                <textarea name="description" id="description" rows="3"
                          class="block w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none transition-colors"
                          placeholder="Add a short description…"></textarea>
            </div>

            <div class="flex items-center gap-3 pt-1">
                <button type="submit" class="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-600 text-white font-medium rounded-lg hover:bg-brand-700 transition-colors shadow-sm">
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                    Upload
                </button>
                <a href="/" class="text-sm text-gray-400 hover:text-gray-600 transition-colors">Cancel</a>
            </div>
        </form>
    </div>

<?php elseif ($view === 'view'): ?>

    <?php /* ═══════════════════════════════════════════ VIEW ════════════ */ ?>
    <?php if (!$image): ?>
    <div class="flex flex-col items-center justify-center py-20 text-center">
        <svg class="w-16 h-16 text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <h2 class="text-xl font-semibold text-gray-500 mb-2">Image not found</h2>
        <p class="text-gray-400 mb-6">The image you're looking for doesn't exist.</p>
        <a href="/" class="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors no-underline">Back to Gallery</a>
    </div>
    <?php else: ?>
    <div>
        <div class="flex items-center justify-between mb-6">
            <a href="/"
               class="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 transition-colors no-underline">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M15 19l-7-7 7-7" />
                </svg>
                Gallery
            </a>
<a href="/view/<?= $image['id'] ?>/delete"
   onclick="return confirm('Delete this image permanently?')"
   class="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
                    <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                Delete
            </a>
        </div>

        <div class="bg-black/5 rounded-xl overflow-hidden flex items-center justify-center mb-6">
            <img src="/uploads/<?= htmlspecialchars($image['filename']) ?>"
                 alt="<?= htmlspecialchars($image['original_name']) ?>"
                 class="max-w-full max-h-[60vh] object-contain">
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <div class="bg-white rounded-lg border border-gray-100 p-3">
                <p class="text-xs text-gray-400 uppercase tracking-wide mb-0.5">Size</p>
                <p class="text-sm font-medium text-gray-800"><?= formatBytes((int)$image['file_size']) ?></p>
            </div>
            <div class="bg-white rounded-lg border border-gray-100 p-3">
                <p class="text-xs text-gray-400 uppercase tracking-wide mb-0.5">Dimensions</p>
                <p class="text-sm font-medium text-gray-800">
                    <?= $image['width'] && $image['height'] ? $image['width'] . ' × ' . $image['height'] : '—' ?>
                </p>
            </div>
            <div class="bg-white rounded-lg border border-gray-100 p-3">
                <p class="text-xs text-gray-400 uppercase tracking-wide mb-0.5">Type</p>
                <p class="text-sm font-medium text-gray-800"><?= htmlspecialchars($image['mime_type']) ?></p>
            </div>
            <div class="bg-white rounded-lg border border-gray-100 p-3">
                <p class="text-xs text-gray-400 uppercase tracking-wide mb-0.5">Uploaded</p>
                <p class="text-sm font-medium text-gray-800"><?= formatDate($image['created_at']) ?></p>
            </div>
        </div>

        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <label for="description" class="block text-sm font-medium text-gray-700 mb-2">Description</label>
            <form method="post" action="/view/<?= $image['id'] ?>" class="flex gap-2">
                <textarea name="description" id="description" rows="3"
                          class="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none transition-colors"
                          placeholder="Add a description…"><?= htmlspecialchars($image['description'] ?? '') ?></textarea>
                <button type="submit" class="px-4 py-2 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition-colors self-start shadow-sm">Save</button>
            </form>
        </div>
    </div>
    <?php endif; ?>

<?php endif; ?>

</main>

<!-- ── Footer ── -->
<footer class="border-t border-gray-100 bg-white mt-auto">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 h-12 flex items-center justify-between text-xs text-gray-400">
        <span>&copy; <?= date('Y') ?> <?= htmlspecialchars($config['app_name']) ?></span>
        <span>PHP <?= PHP_VERSION ?></span>
    </div>
</footer>

</body>
</html>
