<?php

namespace App\Http\Controllers;

use App\Http\Requests\Equipment\ReorderEquipmentPhotosRequest;
use App\Http\Requests\Equipment\StoreEquipmentPhotoRequest;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use App\Services\EquipmentPhotoStorageService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class EquipmentPhotoController extends Controller
{
    public function __construct(
        protected EquipmentPhotoStorageService $photoStorage,
    ) {}

    /**
     * Upload one or more photos for the specified equipment item.
     */
    public function store(StoreEquipmentPhotoRequest $request, Equipment $equipment): RedirectResponse
    {
        /** @var list<UploadedFile> $files */
        $files = $request->file('photos', []);

        /** @var list<array{path: string, original_name: string, file_size: int|null, placeholder_data_url: string|null}> $storedFiles */
        $storedFiles = [];

        try {
            foreach ($files as $file) {
                $storedFiles[] = $this->photoStorage->store($file, $equipment->id);
            }

            DB::transaction(function () use ($equipment, $storedFiles): void {
                $lockedEquipment = Equipment::query()
                    ->lockForUpdate()
                    ->findOrFail($equipment->id);

                /** @var object{max_sort_order: int|string|null, has_primary: int|string|null}|null $summary */
                $summary = $lockedEquipment->photos()
                    ->toBase()
                    ->selectRaw('MAX(sort_order) as max_sort_order')
                    ->selectRaw('MAX(is_primary) as has_primary')
                    ->first();

                $hasPrimary = (bool) ($summary->has_primary ?? false);
                $nextSortOrder = $summary !== null && $summary->max_sort_order !== null
                    ? ((int) $summary->max_sort_order) + 1
                    : 0;
                $now = now();

                $rows = [];

                foreach ($storedFiles as $index => $storedFile) {
                    $rows[] = [
                        'equipment_id' => $lockedEquipment->id,
                        'path' => $storedFile['path'],
                        'original_name' => $storedFile['original_name'],
                        'file_size' => $storedFile['file_size'],
                        'placeholder_data_url' => $storedFile['placeholder_data_url'],
                        'sort_order' => $nextSortOrder + $index,
                        'is_primary' => ! $hasPrimary && $index === 0,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }

                EquipmentPhoto::query()->insert($rows);
            });
        } catch (\Throwable $exception) {
            if ($storedFiles !== []) {
                Storage::disk('public')->delete(array_column($storedFiles, 'path'));
            }

            throw $exception;
        }

        $uploadedCount = count($files);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $uploadedCount > 1
                ? "{$uploadedCount} foto alat berhasil diunggah."
                : 'Foto alat berhasil diunggah.',
        ]);

        return back();
    }

    /**
     * Mark the specified photo as the primary catalog photo for the equipment item.
     */
    public function setPrimary(Equipment $equipment, EquipmentPhoto $photo): RedirectResponse
    {
        Gate::authorize('update', $photo);

        DB::transaction(function () use ($equipment, $photo): void {
            $lockedEquipment = Equipment::query()
                ->lockForUpdate()
                ->findOrFail($equipment->id);

            $lockedPhoto = $lockedEquipment->photos()->findOrFail($photo->id);

            if ($lockedPhoto->is_primary) {
                return;
            }

            $lockedEquipment->photos()->where('is_primary', true)->update(['is_primary' => false]);
            $lockedPhoto->update(['is_primary' => true]);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Foto utama berhasil diperbarui.',
        ]);

        return back();
    }

    /**
     * Update the display order of photos belonging to the equipment item.
     */
    public function reorder(ReorderEquipmentPhotosRequest $request, Equipment $equipment): RedirectResponse
    {
        /** @var list<int> $photoIds */
        $photoIds = $request->validated('photo_ids');

        DB::transaction(function () use ($equipment, $photoIds): void {
            $lockedEquipment = Equipment::query()
                ->lockForUpdate()
                ->findOrFail($equipment->id);

            $cases = [];
            $bindings = [];

            foreach ($photoIds as $index => $photoId) {
                $cases[] = 'WHEN ? THEN ?';
                $bindings[] = $photoId;
                $bindings[] = $index;
            }

            $placeholders = implode(', ', array_fill(0, count($photoIds), '?'));

            DB::update(
                'UPDATE equipment_photos SET sort_order = CASE id '.implode(' ', $cases)." END, updated_at = ? WHERE equipment_id = ? AND id IN ({$placeholders})",
                [...$bindings, now(), $lockedEquipment->id, ...$photoIds],
            );
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Urutan foto berhasil diperbarui.',
        ]);

        return back();
    }

    /**
     * Remove the specified photo from storage and the database.
     */
    public function destroy(Equipment $equipment, EquipmentPhoto $photo): RedirectResponse
    {
        Gate::authorize('delete', $photo);

        $deletedPath = DB::transaction(function () use ($equipment, $photo): ?string {
            $lockedEquipment = Equipment::query()
                ->lockForUpdate()
                ->findOrFail($equipment->id);

            $lockedPhoto = $lockedEquipment->photos()->find($photo->id);

            if (! $lockedPhoto instanceof EquipmentPhoto) {
                return null;
            }

            $path = $lockedPhoto->path;
            $wasPrimary = $lockedPhoto->is_primary;

            $lockedPhoto->delete();

            if ($wasPrimary) {
                $nextPrimary = $lockedEquipment->photos()->first();

                if ($nextPrimary instanceof EquipmentPhoto) {
                    $nextPrimary->update(['is_primary' => true]);
                }
            }

            return $path;
        });

        if (is_string($deletedPath)) {
            Storage::disk('public')->delete($deletedPath);
        }

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Foto alat berhasil dihapus.',
        ]);

        return back();
    }
}
