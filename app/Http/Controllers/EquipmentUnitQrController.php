<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Services\UnitQrCodeService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class EquipmentUnitQrController extends Controller
{
    public const int MAX_PRINTABLE_UNITS = 100;

    public function __construct(
        protected UnitQrCodeService $qrCodeService,
    ) {}

    /**
     * Display the printable QR-Code label sheet for selected or filtered physical units (FR-07.1, FR-07.2).
     */
    public function print(Request $request): Response
    {
        Gate::authorize('viewAny', EquipmentUnit::class);

        $selectedUnitIds = $this->parseUnitIds($request->input('units'));
        $search = '';
        $categoryId = 0;
        $equipmentId = 0;

        if ($selectedUnitIds === []) {
            $search = $request->string('search')->trim()->value();
            $categoryId = $request->integer('category_id');
            $equipmentId = $request->integer('equipment_id');

            if ($categoryId > 0 && ! Category::query()->whereKey($categoryId)->exists()) {
                $categoryId = 0;
            }

            if ($equipmentId > 0) {
                $selectedEquipment = Equipment::query()
                    ->select(['id', 'category_id'])
                    ->find($equipmentId);

                if ($selectedEquipment === null || ($categoryId > 0 && $selectedEquipment->category_id !== $categoryId)) {
                    $equipmentId = 0;
                }
            }
        }

        $query = EquipmentUnit::query()
            ->whereHas('equipment')
            ->select([
                'id',
                'equipment_id',
                'unit_code',
            ])
            ->with([
                'equipment:id,category_id,name',
                'equipment.category:id,name',
            ])
            ->when(
                $selectedUnitIds !== [],
                fn (Builder $builder): Builder => $builder->whereIn('id', $selectedUnitIds),
                function (Builder $builder) use ($search, $categoryId, $equipmentId): void {
                    $builder
                        ->when($search !== '', function (Builder $nested) use ($search): void {
                            $nested->where(function (Builder $inner) use ($search): void {
                                $inner
                                    ->where('unit_code', 'like', "%{$search}%")
                                    ->orWhereHas('equipment', function (Builder $equipmentQuery) use ($search): void {
                                        $equipmentQuery->where('name', 'like', "%{$search}%");
                                    });
                            });
                        })
                        ->when($categoryId > 0, function (Builder $nested) use ($categoryId): void {
                            $nested->whereHas('equipment', function (Builder $equipmentQuery) use ($categoryId): void {
                                $equipmentQuery->where('category_id', $categoryId);
                            });
                        })
                        ->when($equipmentId > 0, fn (Builder $nested): Builder => $nested->where('equipment_id', $equipmentId));
                },
            )
            ->orderBy('unit_code');

        $fetchedUnits = (clone $query)
            ->limit(self::MAX_PRINTABLE_UNITS + 1)
            ->get();

        $totalMatching = $fetchedUnits->count() > self::MAX_PRINTABLE_UNITS
            ? $query->count()
            : $fetchedUnits->count();

        $units = $fetchedUnits
            ->take(self::MAX_PRINTABLE_UNITS)
            ->map(fn (EquipmentUnit $unit): array => [
                'id' => $unit->id,
                'unit_code' => $unit->unit_code,
                'equipment_name' => $unit->equipment->name,
                'category_name' => $unit->equipment->category->name,
                'qr_svg' => $this->qrCodeService->generateInlineSvg($unit->unit_code),
            ])
            ->values()
            ->all();

        $resolvedSelectedIds = $selectedUnitIds !== []
            ? array_map(static fn (array $unit): int => $unit['id'], $units)
            : [];

        return Inertia::render('equipment-units/print-qr', [
            'units' => $units,
            'totalMatching' => $totalMatching,
            'maxPrintable' => self::MAX_PRINTABLE_UNITS,
            'filters' => [
                'units' => implode(',', $resolvedSelectedIds),
                'search' => $search,
                'category_id' => $categoryId > 0 ? (string) $categoryId : '',
                'equipment_id' => $equipmentId > 0 ? (string) $equipmentId : '',
            ],
            'categoryOptions' => fn (): array => Category::query()
                ->select(['id', 'name'])
                ->orderBy('name')
                ->get()
                ->map(fn (Category $category): array => [
                    'value' => (string) $category->id,
                    'label' => $category->name,
                ])
                ->all(),
            'equipmentOptions' => fn (): array => Equipment::query()
                ->select(['id', 'name'])
                ->when($categoryId > 0, fn (Builder $nested): Builder => $nested->where('category_id', $categoryId))
                ->orderBy('name')
                ->get()
                ->map(fn (Equipment $equipment): array => [
                    'value' => (string) $equipment->id,
                    'label' => $equipment->name,
                ])
                ->all(),
        ]);
    }

    /**
     * Return the QR-Code SVG payload for a single physical unit preview modal.
     */
    public function show(Request $request, EquipmentUnit $unit): JsonResponse
    {
        Gate::authorize('view', $unit);

        $equipment = Equipment::query()
            ->select(['id', 'category_id', 'name'])
            ->with('category:id,name')
            ->find($unit->equipment_id);

        abort_if($equipment === null, 404);

        $etag = sha1(implode('|', [
            'qr-show',
            $unit->id,
            $unit->unit_code,
            $equipment->name,
            $equipment->category->name,
        ]));

        $response = response()->json();
        $response->setEtag($etag);
        $response->setCache(['private' => true, 'no_cache' => true]);

        if ($response->isNotModified($request)) {
            return $response;
        }

        return $response->setData([
            'id' => $unit->id,
            'unit_code' => $unit->unit_code,
            'equipment_name' => $equipment->name,
            'category_name' => $equipment->category->name,
            'qr_svg' => $this->qrCodeService->generateInlineSvg($unit->unit_code),
        ]);
    }

    /**
     * Download a standalone SVG file for a single physical unit's QR-Code.
     */
    public function download(Request $request, EquipmentUnit $unit): HttpResponse
    {
        Gate::authorize('view', $unit);

        abort_unless($unit->equipment()->exists(), 404);

        $etag = sha1(implode('|', [
            'qr-download',
            $unit->id,
            $unit->unit_code,
        ]));

        $response = response('', 200);
        $response->setEtag($etag);
        $response->setCache(['private' => true, 'no_cache' => true]);

        if ($response->isNotModified($request)) {
            return $response;
        }

        $svg = $this->qrCodeService->generateDownloadSvg($unit->unit_code);
        $filename = $this->qrCodeService->downloadFilename($unit);

        return $response
            ->setContent($svg)
            ->withHeaders([
                'Content-Type' => 'image/svg+xml; charset=utf-8',
                'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            ]);
    }

    /**
     * Parse and sanitize comma-separated or array unit IDs from the request.
     *
     * @return list<int>
     */
    protected function parseUnitIds(mixed $rawUnits): array
    {
        if (is_string($rawUnits)) {
            $parts = explode(',', $rawUnits);
        } elseif (is_array($rawUnits)) {
            $parts = $rawUnits;
        } else {
            return [];
        }

        $ids = [];

        foreach ($parts as $part) {
            if (! is_scalar($part)) {
                continue;
            }

            $value = filter_var(trim((string) $part), FILTER_VALIDATE_INT);

            if ($value !== false && $value > 0) {
                $ids[] = $value;
            }
        }

        return array_slice(array_values(array_unique($ids)), 0, self::MAX_PRINTABLE_UNITS);
    }
}
