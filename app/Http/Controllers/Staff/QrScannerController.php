<?php

namespace App\Http\Controllers\Staff;

use App\Enums\BookingStatus;
use App\Enums\CollateralStatus;
use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Staff\HandoverUnitRequest;
use App\Http\Requests\Staff\ReturnUnitRequest;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Models\User;
use App\Services\RentalFulfillmentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class QrScannerController extends Controller
{
    public function __construct(
        public RentalFulfillmentService $fulfillmentService,
    ) {}

    /**
     * Display the cashier QR scanner page for handover and return operations (FR-08).
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Booking::class);

        $mode = $request->string('mode')->trim()->value();

        if (! in_array($mode, ['handover', 'return'], true)) {
            $mode = 'handover';
        }

        $selectedInvoice = $request->string('booking')->trim()->value();

        $handoverBookings = Booking::query()
            ->whereIn('status', [BookingStatus::Accepted->value, BookingStatus::Active->value])
            ->whereHas('collateral', static fn ($query) => $query->where('status', CollateralStatus::Received->value))
            ->with([
                'user:id,name',
                'items.equipment' => static fn ($query) => $query->withTrashed()->select(['id', 'name', 'category_id']),
                'items.equipment.category:id,name',
                'items.equipment.primaryPhoto:id,equipment_id,path',
            ])
            ->orderBy('start_date')
            ->orderBy('id')
            ->get()
            ->map(static function (Booking $booking): array {
                $handoverEventsByItem = UnitEvent::query()
                    ->where('booking_id', $booking->id)
                    ->where('type', UnitEventType::Handover->value)
                    ->with('equipmentUnit:id,unit_code')
                    ->get()
                    ->groupBy('booking_item_id');

                $items = $booking->items->map(static function (BookingItem $item) use ($handoverEventsByItem): array {
                    $events = $handoverEventsByItem->get($item->id, collect());
                    $unitCodes = $events
                        ->map(static fn (UnitEvent $event): string => $event->equipmentUnit->unit_code)
                        ->values()
                        ->all();

                    return [
                        'id' => $item->id,
                        'equipment_id' => $item->equipment_id,
                        'name' => $item->equipment->name,
                        'category_name' => $item->equipment->category->name,
                        'primary_photo_url' => $item->equipment->primaryPhoto?->url(),
                        'quantity' => $item->quantity,
                        'handed_over_count' => count($unitCodes),
                        'handed_over_unit_codes' => $unitCodes,
                    ];
                })->values()->all();

                $totalRequired = array_sum(array_column($items, 'quantity'));
                $totalHandedOver = array_sum(array_column($items, 'handed_over_count'));

                return [
                    'id' => $booking->id,
                    'invoice_no' => $booking->invoice_no,
                    'customer_name' => $booking->user->name,
                    'start_date' => $booking->start_date->toDateString(),
                    'end_date' => $booking->end_date->toDateString(),
                    'status' => $booking->status->value,
                    'status_label' => $booking->status->label(),
                    'total_required' => $totalRequired,
                    'total_handed_over' => $totalHandedOver,
                    'is_complete' => $totalHandedOver >= $totalRequired,
                    'items' => $items,
                ];
            })
            ->filter(static fn (array $booking): bool => ! $booking['is_complete'])
            ->values()
            ->all();

        $selectableUnits = EquipmentUnit::query()
            ->whereIn('status', [
                EquipmentUnitStatus::Available->value,
                EquipmentUnitStatus::Rented->value,
            ])
            ->with([
                'equipment' => static fn ($query) => $query->withTrashed()->select(['id', 'name']),
            ])
            ->orderBy('unit_code')
            ->get()
            ->map(static fn (EquipmentUnit $unit): array => [
                'unit_code' => $unit->unit_code,
                'equipment_id' => $unit->equipment_id,
                'equipment_name' => $unit->equipment?->name ?? 'Alat',
                'status' => $unit->status->value,
            ])
            ->values()
            ->all();

        return Inertia::render('staff/scanner/index', [
            'initialMode' => $mode,
            'initialBookingInvoice' => $selectedInvoice !== '' ? $selectedInvoice : ($handoverBookings[0]['invoice_no'] ?? ''),
            'handoverBookings' => $handoverBookings,
            'selectableUnits' => $selectableUnits,
            'conditionOptions' => EquipmentUnitCondition::options(),
        ]);
    }

    /**
     * Look up a physical unit by scanned or manually entered unit code (FR-08.2, FR-08.3).
     */
    public function lookup(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Booking::class);

        $unitCode = $request->string('unit_code')->trim()->value();
        $bookingInvoice = $request->string('booking_invoice_no')->trim()->value();

        $contextBooking = $bookingInvoice !== ''
            ? Booking::query()->where('invoice_no', $bookingInvoice)->first()
            : null;

        $result = $this->fulfillmentService->lookupUnitForScan($unitCode, $contextBooking);

        if ($result === null) {
            return response()->json([
                'message' => 'Unit dengan kode tersebut tidak ditemukan.',
            ], HttpResponse::HTTP_NOT_FOUND);
        }

        return response()->json([
            'unit' => $result,
        ]);
    }

    /**
     * Confirm unit handover for a booking.
     */
    public function handover(HandoverUnitRequest $request): RedirectResponse
    {
        /** @var User $staff */
        $staff = $request->user();

        $booking = Booking::query()
            ->where('invoice_no', (string) $request->validated('booking_invoice_no'))
            ->firstOrFail();

        $unitCode = strtoupper(trim((string) $request->validated('unit_code')));
        $unit = EquipmentUnit::query()->where('unit_code', $unitCode)->first();

        if (! $unit instanceof EquipmentUnit) {
            throw ValidationException::withMessages([
                'unit_code' => "Unit dengan kode {$unitCode} tidak ditemukan.",
            ]);
        }

        $this->fulfillmentService->confirmHandover(
            booking: $booking,
            unit: $unit,
            staff: $staff,
            notes: $request->validated('notes'),
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Unit {$unit->unit_code} berhasil diserahkan untuk {$booking->invoice_no}.",
        ]);

        return back();
    }

    /**
     * Confirm unit return and update condition/status.
     */
    public function returnUnit(ReturnUnitRequest $request): RedirectResponse
    {
        /** @var User $staff */
        $staff = $request->user();

        $unitCode = strtoupper(trim((string) $request->validated('unit_code')));
        $unit = EquipmentUnit::query()->where('unit_code', $unitCode)->first();

        if (! $unit instanceof EquipmentUnit) {
            throw ValidationException::withMessages([
                'unit_code' => "Unit dengan kode {$unitCode} tidak ditemukan.",
            ]);
        }

        $result = $this->fulfillmentService->confirmReturn(
            unit: $unit,
            staff: $staff,
            condition: EquipmentUnitCondition::from((string) $request->validated('unit_condition')),
            notes: $request->validated('notes'),
            sendToMaintenance: $request->boolean('send_to_maintenance'),
        );

        $message = $result['booking_completed']
            ? "Unit {$unit->unit_code} dikembalikan. Seluruh unit pesanan {$result['booking']->invoice_no} sudah kembali."
            : "Unit {$unit->unit_code} berhasil dicatat kembali untuk {$result['booking']->invoice_no}.";

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $message,
        ]);

        return back();
    }
}
