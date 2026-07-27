<?php

namespace App\Services;

use Illuminate\Support\Facades\File;

class ImageStore
{
    private string $dataPath;

    public function __construct()
    {
        $this->dataPath = config('image-gallery.data_dir') . '/images.json';
    }

    private function read(): array
    {
        if (!File::exists($this->dataPath)) {
            return [];
        }
        return json_decode(File::get($this->dataPath), true) ?? [];
    }

    private function write(array $data): void
    {
        $dir = dirname($this->dataPath);
        if (!File::exists($dir)) {
            File::makeDirectory($dir, 0755, true);
        }
        File::put($this->dataPath, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
    }

    private function nextId(array $items): int
    {
        if (empty($items)) return 1;
        return max(array_column($items, 'id')) + 1;
    }

    public function getAll(): array
    {
        $items = $this->read();
        usort($items, fn($a, $b) => strtotime($b['created_at']) - strtotime($a['created_at']));
        return $items;
    }

    public function getById(int|string $id): ?array
    {
        $items = $this->read();
        foreach ($items as $item) {
            if ((int)$item['id'] === (int)$id) {
                return $item;
            }
        }
        return null;
    }

    public function insert(array $data): array
    {
        $items = $this->read();
        $record = array_merge($data, [
            'id' => $this->nextId($items),
            'created_at' => now()->toDateTimeString(),
            'updated_at' => now()->toDateTimeString(),
        ]);
        $items[] = $record;
        $this->write($items);
        return $record;
    }

    public function update(int|string $id, array $data): ?array
    {
        $items = $this->read();
        foreach ($items as &$item) {
            if ((int)$item['id'] === (int)$id) {
                $item = array_merge($item, $data, ['updated_at' => now()->toDateTimeString()]);
                $this->write($items);
                return $item;
            }
        }
        return null;
    }

    public function delete(int|string $id): bool
    {
        $items = $this->read();
        $found = false;
        foreach ($items as $i => $item) {
            if ((int)$item['id'] === (int)$id) {
                array_splice($items, $i, 1);
                $found = true;
                break;
            }
        }
        if ($found) {
            $this->write($items);
            return true;
        }
        return false;
    }

    public function getStats(): array
    {
        $items = $this->read();
        $count = count($items);
        $totalSize = array_sum(array_column($items, 'file_size'));
        return ['count' => $count, 'total_size' => $totalSize];
    }
}
