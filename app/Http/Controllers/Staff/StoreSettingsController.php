<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Http\Requests\Staff\UpdateStoreSettingsRequest;
use App\Services\StoreSettingsService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class StoreSettingsController extends Controller
{
    public function __construct(
        private readonly StoreSettingsService $storeSettingsService,
    ) {}

    /**
     * Display the dynamic store settings form for Admin & Owner/Manager.
     */
    public function edit(): Response
    {
        return Inertia::render('staff/store-settings/edit', [
            'settings' => $this->storeSettingsService->all(),
        ]);
    }

    /**
     * Persist updated store settings.
     */
    public function update(UpdateStoreSettingsRequest $request): RedirectResponse
    {
        $this->storeSettingsService->update($request->validated());

        return back()->with('toast', [
            'type' => 'success',
            'message' => 'Pengaturan toko berhasil disimpan.',
        ]);
    }
}
