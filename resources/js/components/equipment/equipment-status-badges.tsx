import {
    AlertTriangle,
    ArrowDownLeft,
    ArrowUpRight,
    CheckCircle2,
    CircleOff,
    ClipboardCheck,
    Clock,
    Eye,
    EyeOff,
    ShieldAlert,
    Wrench,
} from 'lucide-react';
import type {
    EquipmentUnitCondition,
    EquipmentUnitStatus,
    UnitEventDirection,
} from '@/components/equipment/types';
import { Badge } from '@/components/ui/badge';

export function CatalogStatusBadge({ isActive }: { isActive: boolean }) {
    if (isActive) {
        return (
            <Badge variant="outline">
                <Eye data-icon="inline-start" />
                Tampil
            </Badge>
        );
    }

    return (
        <Badge variant="secondary">
            <EyeOff data-icon="inline-start" />
            Tersembunyi
        </Badge>
    );
}

export function UnitStatusBadge({
    status,
    label,
}: {
    status: EquipmentUnitStatus;
    label: string;
}) {
    if (status === 'maintenance') {
        return (
            <Badge
                variant="outline"
                className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
            >
                <Wrench data-icon="inline-start" />
                {label}
            </Badge>
        );
    }

    if (status === 'rented') {
        return (
            <Badge variant="secondary">
                <Clock data-icon="inline-start" />
                {label}
            </Badge>
        );
    }

    return (
        <Badge variant="outline">
            <CheckCircle2 data-icon="inline-start" />
            {label}
        </Badge>
    );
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
            <Badge variant="destructive">
                <ShieldAlert data-icon="inline-start" />
                {label}
            </Badge>
        );
    }

    if (condition === 'minor_damage') {
        return (
            <Badge variant="secondary">
                <AlertTriangle data-icon="inline-start" />
                {label}
            </Badge>
        );
    }

    return (
        <Badge variant="outline">
            <CheckCircle2 data-icon="inline-start" />
            {label}
        </Badge>
    );
}

export function UnitRotationBadge({ isActive }: { isActive: boolean }) {
    if (isActive) {
        return <Badge variant="outline">Dalam Rotasi</Badge>;
    }

    return (
        <Badge variant="destructive">
            <CircleOff data-icon="inline-start" />
            Nonaktif
        </Badge>
    );
}

export function UnitEventBadge({
    direction,
    label,
}: {
    direction: UnitEventDirection;
    label: string;
}) {
    if (direction === 'in') {
        return (
            <Badge
                variant="outline"
                className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
            >
                <ArrowDownLeft data-icon="inline-start" />
                {label}
            </Badge>
        );
    }

    if (direction === 'out') {
        return (
            <Badge
                variant="outline"
                className="border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
            >
                <ArrowUpRight data-icon="inline-start" />
                {label}
            </Badge>
        );
    }

    return (
        <Badge variant="secondary">
            <ClipboardCheck data-icon="inline-start" />
            {label}
        </Badge>
    );
}
