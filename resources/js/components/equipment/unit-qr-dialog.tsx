import { Link, useHttp } from '@inertiajs/react';
import {
    Check,
    Copy,
    Download,
    Printer,
    QrCode,
    RefreshCw,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import EquipmentUnitQrController from '@/actions/App/Http/Controllers/EquipmentUnitQrController';
import type { UnitQrPreview } from '@/components/equipment/types';
import { UnitQrLabelCard } from '@/components/equipment/unit-qr-label-card';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useClipboard } from '@/hooks/use-clipboard';

export type UnitQrDialogTarget = {
    id: number;
    unit_code: string;
    equipment_name: string;
    category_name?: string | null;
};

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    unit: UnitQrDialogTarget | null;
};

type BodyProps = {
    unit: UnitQrDialogTarget;
};

function UnitQrDialogBody({ unit }: BodyProps) {
    const { submit, cancel } = useHttp<Record<string, never>, UnitQrPreview>();
    const [copiedText, copy] = useClipboard();
    const [preview, setPreview] = useState<UnitQrPreview | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);

    const handleRetry = () => {
        setLoading(true);
        setError(null);
        setReloadToken((current) => current + 1);
    };

    useEffect(() => {
        let active = true;

        void (async () => {
            try {
                const response = await submit(
                    EquipmentUnitQrController.show(unit.id),
                );

                if (active) {
                    setPreview(response);
                }
            } catch {
                if (active) {
                    setPreview(null);
                    setError('Gagal memuat QR-Code unit. Silakan coba lagi.');
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        })();

        return () => {
            active = false;
            cancel();
        };
    }, [cancel, reloadToken, submit, unit.id]);

    const isCopied = copiedText === unit.unit_code;

    return (
        <>
            <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                    <QrCode className="size-4 text-muted-foreground" />
                    QR-Code Unit
                </DialogTitle>
                <DialogDescription>
                    Pindai langsung atau cetak label untuk ditempelkan pada unit
                    fisik.
                </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col items-center gap-4 py-2">
                {loading ? (
                    <div className="flex w-full max-w-64 flex-col items-center gap-3 rounded-lg border border-dashed p-5">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="size-44 rounded-md" />
                        <Skeleton className="h-5 w-32" />
                        <Skeleton className="h-4 w-40" />
                    </div>
                ) : error || !preview ? (
                    <div className="flex w-full flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center">
                        <p className="text-sm text-muted-foreground">
                            {error ?? 'QR-Code tidak tersedia.'}
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleRetry}
                        >
                            <RefreshCw data-icon="inline-start" />
                            Coba Lagi
                        </Button>
                    </div>
                ) : (
                    <UnitQrLabelCard
                        unitCode={preview.unit_code}
                        equipmentName={preview.equipment_name}
                        categoryName={preview.category_name}
                        qrSvg={preview.qr_svg}
                        size="lg"
                        className="w-full max-w-68 shadow-xs"
                    />
                )}

                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                        Kode unit:
                    </span>
                    <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        className="font-mono"
                        onClick={() => void copy(unit.unit_code)}
                    >
                        {unit.unit_code}
                        {isCopied ? (
                            <Check className="text-emerald-600 dark:text-emerald-400" />
                        ) : (
                            <Copy />
                        )}
                    </Button>
                </div>
            </div>

            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                <Button
                    variant="outline"
                    nativeButton={false}
                    render={
                        <a
                            href={EquipmentUnitQrController.download.url(
                                unit.id,
                            )}
                            download
                        />
                    }
                >
                    <Download data-icon="inline-start" />
                    Unduh SVG
                </Button>

                <Button
                    nativeButton={false}
                    render={
                        <Link
                            href={EquipmentUnitQrController.print({
                                query: { units: String(unit.id) },
                            })}
                        />
                    }
                >
                    <Printer data-icon="inline-start" />
                    Cetak Label
                </Button>
            </DialogFooter>
        </>
    );
}

export function UnitQrDialog({ open, onOpenChange, unit }: Props) {
    const [lastUnit, setLastUnit] = useState<UnitQrDialogTarget | null>(unit);

    if (unit !== null && unit !== lastUnit) {
        setLastUnit(unit);
    }

    const activeUnit = unit ?? lastUnit;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                {activeUnit && (
                    <UnitQrDialogBody key={activeUnit.id} unit={activeUnit} />
                )}
            </DialogContent>
        </Dialog>
    );
}
