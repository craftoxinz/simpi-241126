import { Head, Link } from '@inertiajs/react';
import { Plus, QrCode } from 'lucide-react';
import { useState } from 'react';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import EquipmentUnitQrController from '@/actions/App/Http/Controllers/EquipmentUnitQrController';
import { EquipmentUnitFormSheet } from '@/components/equipment/equipment-unit-form-sheet';
import type {
    EquipmentUnitSelectOption,
    InventoryLogItem,
    ManualUnitMovementType,
    SelectOption,
} from '@/components/equipment/types';
import { UnitMovementDialog } from '@/components/equipment/unit-movement-dialog';
import { Button } from '@/components/ui/button';
import { AttentionUnitsCard } from '@/components/warehouse-dashboard/attention-units-card';
import { LowStockWatchlistCard } from '@/components/warehouse-dashboard/low-stock-watchlist-card';
import { RecentInventoryLogsSection } from '@/components/warehouse-dashboard/recent-inventory-logs-section';
import type {
    AttentionUnitItem,
    CatalogSummary,
    LowStockEquipmentItem,
    RecentActivitySummary,
    UnitSummary,
} from '@/components/warehouse-dashboard/types';
import { UnitDistributionCards } from '@/components/warehouse-dashboard/unit-distribution-cards';
import { WarehouseKpiCards } from '@/components/warehouse-dashboard/warehouse-kpi-cards';
import { dashboard } from '@/routes/staff/warehouse';

type Props = {
    unitSummary: UnitSummary;
    catalogSummary: CatalogSummary;
    attentionUnits: AttentionUnitItem[];
    lowStockEquipment: LowStockEquipmentItem[];
    equipmentOptions: EquipmentUnitSelectOption[];
    statusOptions: SelectOption[];
    conditionOptions: SelectOption[];
    canManagePurchasePrice: boolean;
    recentLogs: InventoryLogItem[];
    recentActivitySummary: RecentActivitySummary;
};

const DASHBOARD_MUTATION_RELOAD_PROPS = [
    'unitSummary',
    'catalogSummary',
    'attentionUnits',
    'lowStockEquipment',
    'recentLogs',
    'recentActivitySummary',
];

const UNIT_CREATE_RELOAD_PROPS = [
    ...DASHBOARD_MUTATION_RELOAD_PROPS,
    'equipmentOptions',
];

export default function WarehouseDashboard({
    unitSummary,
    catalogSummary,
    attentionUnits,
    lowStockEquipment,
    equipmentOptions,
    statusOptions,
    conditionOptions,
    canManagePurchasePrice,
    recentLogs,
    recentActivitySummary,
}: Props) {
    const [unitSheetOpen, setUnitSheetOpen] = useState(false);
    const [movementTarget, setMovementTarget] = useState<{
        unit: AttentionUnitItem;
        actionType: ManualUnitMovementType;
    } | null>(null);

    const totalLowOrOutCount =
        catalogSummary.out_of_stock_equipment +
        catalogSummary.low_stock_equipment;
    const attentionManageHref =
        unitSummary.maintenance > 0 &&
        unitSummary.needs_attention === unitSummary.maintenance
            ? EquipmentUnitController.index({
                  query: { status: 'maintenance' },
              })
            : EquipmentUnitController.index();

    return (
        <>
            <Head title="Dasbor Gudang" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Dasbor Petugas Gudang
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Ringkasan kesiapan stok unit, antrean perawatan,
                            pantauan stok menipis, dan aktivitas log inventaris.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            nativeButton={false}
                            render={
                                <Link
                                    href={EquipmentUnitQrController.print()}
                                    prefetch
                                />
                            }
                        >
                            <QrCode data-icon="inline-start" />
                            Cetak Label QR
                        </Button>
                        <Button
                            size="sm"
                            onClick={() => setUnitSheetOpen(true)}
                        >
                            <Plus data-icon="inline-start" />
                            Tambah Unit
                        </Button>
                    </div>
                </div>

                <WarehouseKpiCards
                    unitSummary={unitSummary}
                    catalogSummary={catalogSummary}
                    recentActivitySummary={recentActivitySummary}
                    attentionManageHref={attentionManageHref}
                />

                <UnitDistributionCards unitSummary={unitSummary} />

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <AttentionUnitsCard
                        attentionUnits={attentionUnits}
                        totalNeedsAttention={unitSummary.needs_attention}
                        attentionManageHref={attentionManageHref}
                        onSelectMovement={(unit, actionType) =>
                            setMovementTarget({ unit, actionType })
                        }
                    />

                    <LowStockWatchlistCard
                        lowStockEquipment={lowStockEquipment}
                        totalLowOrOutCount={totalLowOrOutCount}
                    />
                </div>

                <RecentInventoryLogsSection
                    recentLogs={recentLogs}
                    recentActivitySummary={recentActivitySummary}
                />
            </div>

            <EquipmentUnitFormSheet
                open={unitSheetOpen}
                onOpenChange={setUnitSheetOpen}
                equipmentId={null}
                defaultEquipmentId={null}
                equipmentOptions={equipmentOptions}
                unit={null}
                statusOptions={statusOptions}
                conditionOptions={conditionOptions}
                canManagePurchasePrice={canManagePurchasePrice}
                reloadOnly={UNIT_CREATE_RELOAD_PROPS}
            />

            <UnitMovementDialog
                open={movementTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setMovementTarget(null);
                    }
                }}
                equipmentId={movementTarget?.unit.equipment_id ?? 0}
                unit={
                    movementTarget
                        ? {
                              id: movementTarget.unit.id,
                              unit_code: movementTarget.unit.unit_code,
                              status: movementTarget.unit.status,
                              status_label: movementTarget.unit.status_label,
                              unit_condition:
                                  movementTarget.unit.unit_condition,
                              unit_condition_label:
                                  movementTarget.unit.unit_condition_label,
                              purchase_price: null,
                              notes: movementTarget.unit.notes,
                              updated_at: movementTarget.unit.updated_at,
                          }
                        : null
                }
                actionType={movementTarget?.actionType ?? null}
                conditionOptions={conditionOptions}
                reloadOnly={DASHBOARD_MUTATION_RELOAD_PROPS}
            />
        </>
    );
}

WarehouseDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dasbor',
            href: dashboard(),
        },
    ],
};
