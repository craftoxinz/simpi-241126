<?php

namespace App\Http\Controllers;

use App\Http\Requests\Equipment\ReorderEquipmentPhotosRequest;
use App\Http\Requests\Equipment\StoreEquipmentPhotoRequest;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

class EquipmentPhotoController extends Controller
{
    /**
     * Upload one or more photos for the specified equipment item.
     */
    public function store(StoreEquipmentPhotoRequest $request, Equipment $equipment): RedirectResponse
    {
        /** @var list<UploadedFile> $files */
        $files = $request->file('photos', []);

        DB::transaction(function () use ($equipment, $files): void {
            $hasPrimary = $equipment->photos()->where('is_primary', true)->exists();
            $nextSortOrder = ((int) $equipment->photos()->max('sort_order')) + 1;

            if ($equipment->photos()->doesntExist()) {
                $nextSortOrder = 0;
            }

            foreach ($files as $index => $file) {
                $path = $file->store("equipment-photos/{$equipment->id}", 'public');

                $equipment->photos()->create([
                    'path' => $path,
                    'sort_order' => $nextSortOrder + $index,
                    'is_primary' => ! $hasPrimary && $index === 0,
                ]);
            }
        });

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
            $equipment->photos()->where('is_primary', true)->update(['is_primary' => false]);
            $photo->update(['is_primary' => true]);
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
            foreach ($photoIds as $index => $photoId) {
                $equipment->photos()
                    ->whereKey($photoId)
                    ->update(['sort_order' => $index]);
            }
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

        $path = $photo->path;
        $wasPrimary = $photo->is_primary;

        DB::transaction(function () use ($equipment, $photo, $wasPrimary): void {
            $photo->delete();

            if ($wasPrimary) {
                $nextPrimary = $equipment->photos()->first();

                if ($nextPrimary instanceof EquipmentPhoto) {
                    $nextPrimary->update(['is_primary' => true]);
                }
            }
        });

        Storage::disk('public')->delete($path);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Foto alat berhasil dihapus.',
        ]);

        return back();
    }
}
