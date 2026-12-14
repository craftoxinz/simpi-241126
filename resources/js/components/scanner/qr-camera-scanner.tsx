import { Html5Qrcode } from 'html5-qrcode';
import { CameraIcon, CircleCheckIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

interface Props {
    active: boolean;
    onActiveChange: (active: boolean) => void;
    onScan: (decodedText: string) => void;
    detectedLabel?: string | null;
}

export function QrCameraScanner({
    active,
    onActiveChange,
    onScan,
    detectedLabel,
}: Props) {
    const regionId = useId().replace(/:/g, '');
    const scannerRef = useRef<Html5Qrcode | null>(null);
    const onScanRef = useRef(onScan);
    const onActiveChangeRef = useRef(onActiveChange);
    const lastScanRef = useRef<{ code: string; at: number }>({
        code: '',
        at: 0,
    });

    const [cameraError, setCameraError] = useState<string | null>(null);

    useEffect(() => {
        onScanRef.current = onScan;
    }, [onScan]);

    useEffect(() => {
        onActiveChangeRef.current = onActiveChange;
    }, [onActiveChange]);

    useEffect(() => {
        let cancelled = false;

        const stopInstance = async (): Promise<void> => {
            const instance = scannerRef.current;

            if (!instance) {
                return;
            }

            scannerRef.current = null;

            try {
                if (instance.isScanning) {
                    await instance.stop();
                }
                instance.clear();
            } catch {
                // Ignore cleanup errors when camera is already stopped
            }
        };

        if (!active) {
            void stopInstance();

            return;
        }

        const startInstance = async (): Promise<void> => {
            setCameraError(null);

            try {
                const instance = new Html5Qrcode(regionId);
                scannerRef.current = instance;

                await instance.start(
                    { facingMode: 'environment' },
                    {
                        fps: 10,
                        aspectRatio: 4 / 3,
                        qrbox: { width: 220, height: 220 },
                    },
                    (decodedText) => {
                        const normalized = decodedText.trim();
                        const now = Date.now();

                        if (
                            normalized === '' ||
                            (lastScanRef.current.code === normalized &&
                                now - lastScanRef.current.at < 2500)
                        ) {
                            return;
                        }

                        lastScanRef.current = { code: normalized, at: now };
                        onScanRef.current(normalized);
                    },
                    () => {
                        // Ignore per-frame decode misses
                    },
                );

                if (cancelled) {
                    await stopInstance();
                }
            } catch {
                scannerRef.current = null;
                if (!cancelled) {
                    onActiveChangeRef.current(false);
                    setCameraError(
                        'Kamera tidak dapat diakses. Pastikan izin kamera aktif atau gunakan input manual di bawah.',
                    );
                }
            }
        };

        void startInstance();

        return () => {
            cancelled = true;
            void stopInstance();
        };
    }, [active, regionId]);

    return (
        <div className="flex flex-col gap-2">
            <div className="relative aspect-4/3 max-h-[380px] w-full overflow-hidden rounded-xl border border-border bg-muted/30">
                <div
                    id={regionId}
                    className={
                        active
                            ? 'size-full overflow-hidden [&_video]:size-full! [&_video]:object-cover'
                            : 'hidden'
                    }
                />

                {!active && (
                    <div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
                        <div className="flex size-11 items-center justify-center rounded-xl border border-border bg-background/80">
                            <CameraIcon className="size-5 text-muted-foreground" />
                        </div>
                        <p className="max-w-xs text-xs text-muted-foreground">
                            Aktifkan kamera untuk memindai label QR pada unit
                            alat secara langsung.
                        </p>
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => onActiveChange(true)}
                        >
                            <CameraIcon data-icon="inline-start" />
                            Aktifkan Kamera
                        </Button>
                    </div>
                )}

                {detectedLabel && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/90 px-3 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur-xs">
                            <CircleCheckIcon className="size-3.5 shrink-0 text-emerald-500" />
                            <span>Terdeteksi: {detectedLabel}</span>
                        </span>
                    </div>
                )}
            </div>

            {cameraError && (
                <p className="text-xs text-destructive">{cameraError}</p>
            )}
        </div>
    );
}
