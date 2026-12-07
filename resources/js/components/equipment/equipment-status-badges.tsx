import {
    AlertTriangle,
    ArrowDownLeft,
    ArrowLeftRight,
    ArrowUpRight,
    CheckCircle2,
    ClipboardCheck,
    Eye,
    EyeOff,
    ShieldAlert,
} from 'lucide-react';
import type {
    EquipmentUnitCondition,
    EquipmentUnitStatus,
    UnitEventDirection,
} from '@/components/equipment/types';
import { StatusIndicator } from '@/components/status-indicator';
import { Badge } from '@/components/ui/badge';

export function CatalogStatusBadge({ isActive }: { isActive: boolean }) {
    return (
        <Badge variant="outline">
            {isActive ? (
                <Eye data-icon="inline-start" />
            ) : (
                <EyeOff data-icon="inline-start" />
            )}
            {isActive ? 'Tampil' : 'Tersembunyi'}
        </Badge>
    );
}

export function UnitStatusIndicator({
    status,
    label,
}: {
    status: EquipmentUnitStatus;
    label: string;
}) {
    if (status === 'inactive') {
        return <StatusIndicator tone="neutral">{label}</StatusIndicator>;
    }

    if (status === 'maintenance') {
        return (
            <StatusIndicator tone="warning" halo ping>
                {label}
            </StatusIndicator>
        );
    }

    if (status === 'rented') {
        return (
            <StatusIndicator tone="info" halo ping>
                {label}
            </StatusIndicator>
        );
    }

    return <StatusIndicator tone="success">{label}</StatusIndicator>;
}

export function UnitConditionBadge({
    condition,
    label,
}: {
    condition: EquipmentUnitCondition;
    label: string;
}) {
    if (condition === 'major_damage') {
        return (
            <Badge className="bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
                <ShieldAlert data-icon="inline-start" />
                {label}
            </Badge>
        );
    }

    if (condition === 'minor_damage') {
        return (
            <Badge className="bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                <AlertTriangle data-icon="inline-start" />
                {label}
            </Badge>
        );
    }

    return (
        <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
            <CheckCircle2 data-icon="inline-start" />
            {label}
        </Badge>
    );
}

export function UnitEventBadge({
    direction,
    directionLabel,
    label,
}: {
    direction: UnitEventDirection;
    directionLabel?: string;
    label: string;
}) {
    const Icon =
        direction === 'in'
            ? ArrowDownLeft
            : direction === 'out'
              ? ArrowUpRight
              : direction === 'status'
                ? ArrowLeftRight
                : ClipboardCheck;

    return (
        <Badge variant="outline" title={directionLabel}>
            <Icon data-icon="inline-start" />
            {label}
        </Badge>
    );
}
