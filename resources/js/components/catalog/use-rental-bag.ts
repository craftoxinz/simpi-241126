import { usePage } from '@inertiajs/react';
import { useEffect, useSyncExternalStore } from 'react';
import type { RentalBagItem, RentalBagState } from './types';

const LEGACY_STORAGE_KEY = 'buver_rental_bag_v1';
const STORAGE_KEY_PREFIX = 'buver_rental_bag_v2_u';

const EMPTY_STATE: RentalBagState = {
    items: [],
    selectedIds: [],
    startDate: '',
    endDate: '',
};

interface InternalStoreState {
    ownerId: number | null;
    bag: RentalBagState;
    isOpen: boolean;
}

const listeners = new Set<() => void>();

let storeState: InternalStoreState = {
    ownerId: null,
    bag: EMPTY_STATE,
    isOpen: false,
};

function storageKeyFor(ownerId: number): string {
    return `${STORAGE_KEY_PREFIX}${ownerId}`;
}

function clearLegacyStorage(): void {
    if (typeof window === 'undefined') {
        return;
    }

    try {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
        // Ignore storage access errors cleanly.
    }
}

function loadFromStorage(ownerId: number | null): RentalBagState {
    if (typeof window === 'undefined' || ownerId === null) {
        return EMPTY_STATE;
    }

    try {
        const raw = window.localStorage.getItem(storageKeyFor(ownerId));

        if (!raw) {
            return EMPTY_STATE;
        }

        const parsed = JSON.parse(raw) as Partial<RentalBagState>;
        const items = Array.isArray(parsed.items)
            ? parsed.items.filter(
                  (item): item is RentalBagItem =>
                      typeof item === 'object' &&
                      item !== null &&
                      typeof item.equipmentId === 'number' &&
                      typeof item.slug === 'string' &&
                      typeof item.name === 'string' &&
                      typeof item.pricePerDay === 'number' &&
                      typeof item.quantity === 'number' &&
                      item.quantity > 0,
              )
            : [];
        const validItemIds = new Set(items.map((item) => item.equipmentId));
        const selectedIds = Array.isArray(parsed.selectedIds)
            ? Array.from(
                  new Set(
                      parsed.selectedIds.filter(
                          (id): id is number =>
                              typeof id === 'number' && validItemIds.has(id),
                      ),
                  ),
              )
            : [];

        return {
            items,
            selectedIds,
            startDate:
                typeof parsed.startDate === 'string' ? parsed.startDate : '',
            endDate: typeof parsed.endDate === 'string' ? parsed.endDate : '',
        };
    } catch {
        return EMPTY_STATE;
    }
}

function persistToStorage(ownerId: number | null, bag: RentalBagState): void {
    if (typeof window === 'undefined' || ownerId === null) {
        return;
    }

    try {
        window.localStorage.setItem(
            storageKeyFor(ownerId),
            JSON.stringify(bag),
        );
    } catch {
        // Ignore storage quota / private-mode write failures cleanly.
    }
}

function emit(): void {
    for (const listener of listeners) {
        listener();
    }
}

function syncRentalBagOwner(ownerId: number | null): void {
    clearLegacyStorage();

    if (storeState.ownerId === ownerId) {
        return;
    }

    storeState = {
        ...storeState,
        ownerId,
        bag: loadFromStorage(ownerId),
    };
    emit();
}

function updateBag(updater: (current: RentalBagState) => RentalBagState): void {
    if (storeState.ownerId === null) {
        return;
    }

    const nextBag = updater(storeState.bag);
    storeState = {
        ...storeState,
        bag: nextBag,
    };
    persistToStorage(storeState.ownerId, nextBag);
    emit();
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);

    if (typeof window === 'undefined') {
        return () => {
            listeners.delete(listener);
        };
    }

    const handleStorage = (event: StorageEvent): void => {
        if (
            storeState.ownerId === null ||
            event.key !== storageKeyFor(storeState.ownerId)
        ) {
            return;
        }

        storeState = {
            ...storeState,
            bag: loadFromStorage(storeState.ownerId),
        };
        emit();
    };

    window.addEventListener('storage', handleStorage);

    return () => {
        listeners.delete(listener);
        window.removeEventListener('storage', handleStorage);
    };
}

function getSnapshot(): InternalStoreState {
    return storeState;
}

const SERVER_SNAPSHOT: InternalStoreState = {
    ownerId: null,
    bag: EMPTY_STATE,
    isOpen: false,
};

function getServerSnapshot(): InternalStoreState {
    return SERVER_SNAPSHOT;
}

/**
 * Calculate rental duration in days using hotel/rental night-count semantics (end_date > start_date, minimum 1 day).
 */
export function calculateRentalDays(
    startDate: string,
    endDate: string,
): number | null {
    if (!startDate || !endDate) {
        return null;
    }

    const startParts = startDate.split('-').map(Number);
    const endParts = endDate.split('-').map(Number);

    if (
        startParts.length !== 3 ||
        endParts.length !== 3 ||
        startParts.some(Number.isNaN) ||
        endParts.some(Number.isNaN)
    ) {
        return null;
    }

    const startUtc = Date.UTC(startParts[0], startParts[1] - 1, startParts[2]);
    const endUtc = Date.UTC(endParts[0], endParts[1] - 1, endParts[2]);
    const diffDays = Math.round((endUtc - startUtc) / (1000 * 60 * 60 * 24));

    return diffDays > 0 ? diffDays : null;
}

/**
 * Compute the next calendar day in YYYY-MM-DD format for date input min boundaries.
 */
export function nextCalendarDate(isoDate: string): string {
    const parts = isoDate.split('-').map(Number);

    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return '';
    }

    const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + 1));

    return date.toISOString().slice(0, 10);
}

export function setRentalBagOpen(isOpen: boolean): void {
    if (storeState.isOpen === isOpen) {
        return;
    }

    storeState = {
        ...storeState,
        isOpen,
    };
    emit();
}

export function setRentalBagDates(startDate: string, endDate: string): void {
    updateBag((current) => {
        if (current.startDate === startDate && current.endDate === endDate) {
            return current;
        }

        return {
            ...current,
            startDate,
            endDate,
        };
    });
}

export function addRentalBagItem(
    item: Omit<RentalBagItem, 'quantity'>,
    quantity: number,
): { added: boolean; clamped: boolean; nextQuantity: number } {
    if (storeState.ownerId === null) {
        return { added: false, clamped: false, nextQuantity: 0 };
    }

    const safeMax = Math.max(0, item.maxAvailable);

    if (safeMax === 0 || quantity <= 0) {
        return { added: false, clamped: false, nextQuantity: 0 };
    }

    let clamped = false;
    let nextQuantity = Math.min(quantity, safeMax);

    updateBag((current) => {
        const existingIndex = current.items.findIndex(
            (entry) => entry.equipmentId === item.equipmentId,
        );

        if (existingIndex === -1) {
            clamped = quantity > safeMax;
            nextQuantity = Math.min(quantity, safeMax);

            return {
                ...current,
                items: [
                    ...current.items,
                    {
                        ...item,
                        maxAvailable: safeMax,
                        quantity: nextQuantity,
                    },
                ],
            };
        }

        const existing = current.items[existingIndex];
        const combined = existing.quantity + quantity;
        clamped = combined > safeMax;
        nextQuantity = Math.min(combined, safeMax);

        const nextItems = [...current.items];
        nextItems[existingIndex] = {
            ...existing,
            ...item,
            maxAvailable: safeMax,
            quantity: nextQuantity,
        };

        return {
            ...current,
            items: nextItems,
        };
    });

    return { added: true, clamped, nextQuantity };
}

export function setRentalBagItemForDirectCheckout(
    item: Omit<RentalBagItem, 'quantity'>,
    quantity: number,
): { added: boolean; clamped: boolean; nextQuantity: number } {
    if (storeState.ownerId === null) {
        return { added: false, clamped: false, nextQuantity: 0 };
    }

    const safeMax = Math.max(0, item.maxAvailable);

    if (safeMax === 0 || quantity <= 0) {
        return { added: false, clamped: false, nextQuantity: 0 };
    }

    const clamped = quantity > safeMax;
    const nextQuantity = Math.min(quantity, safeMax);

    updateBag((current) => {
        const existingIndex = current.items.findIndex(
            (entry) => entry.equipmentId === item.equipmentId,
        );

        const nextItems = [...current.items];

        if (existingIndex === -1) {
            nextItems.push({
                ...item,
                maxAvailable: safeMax,
                quantity: nextQuantity,
            });
        } else {
            nextItems[existingIndex] = {
                ...current.items[existingIndex],
                ...item,
                maxAvailable: safeMax,
                quantity: nextQuantity,
            };
        }

        return {
            ...current,
            items: nextItems,
            selectedIds: [item.equipmentId],
        };
    });

    return { added: true, clamped, nextQuantity };
}

export function updateRentalBagItemQuantity(
    equipmentId: number,
    quantity: number,
): void {
    updateBag((current) => {
        if (quantity <= 0) {
            return {
                ...current,
                items: current.items.filter(
                    (entry) => entry.equipmentId !== equipmentId,
                ),
                selectedIds: current.selectedIds.filter(
                    (id) => id !== equipmentId,
                ),
            };
        }

        return {
            ...current,
            items: current.items.map((entry) => {
                if (entry.equipmentId !== equipmentId) {
                    return entry;
                }

                const maxAllowed = Math.max(1, entry.maxAvailable);

                return {
                    ...entry,
                    quantity: Math.min(quantity, maxAllowed),
                };
            }),
        };
    });
}

export function removeRentalBagItem(equipmentId: number): void {
    updateBag((current) => ({
        ...current,
        items: current.items.filter(
            (entry) => entry.equipmentId !== equipmentId,
        ),
        selectedIds: current.selectedIds.filter((id) => id !== equipmentId),
    }));
}

export function removeRentalBagItems(equipmentIds: number[]): void {
    if (equipmentIds.length === 0) {
        return;
    }

    const idSet = new Set(equipmentIds);

    updateBag((current) => ({
        ...current,
        items: current.items.filter((entry) => !idSet.has(entry.equipmentId)),
        selectedIds: current.selectedIds.filter((id) => !idSet.has(id)),
    }));
}

export function toggleRentalBagItemSelection(equipmentId: number): void {
    updateBag((current) => {
        const exists = current.items.some(
            (entry) => entry.equipmentId === equipmentId,
        );

        if (!exists) {
            return current;
        }

        const isSelected = current.selectedIds.includes(equipmentId);

        return {
            ...current,
            selectedIds: isSelected
                ? current.selectedIds.filter((id) => id !== equipmentId)
                : [...current.selectedIds, equipmentId],
        };
    });
}

export function toggleSelectAllRentalBagItems(): void {
    updateBag((current) => {
        if (current.items.length === 0) {
            return current;
        }

        const allItemIds = current.items.map((item) => item.equipmentId);
        const allSelected = allItemIds.every((id) =>
            current.selectedIds.includes(id),
        );

        return {
            ...current,
            selectedIds: allSelected ? [] : allItemIds,
        };
    });
}

export function setRentalBagSelectedIds(equipmentIds: number[]): void {
    updateBag((current) => {
        const validIds = new Set(current.items.map((item) => item.equipmentId));
        const nextSelectedIds = Array.from(
            new Set(equipmentIds.filter((id) => validIds.has(id))),
        );

        return {
            ...current,
            selectedIds: nextSelectedIds,
        };
    });
}

export function syncRentalBagMetadata(
    updates: Record<number, { pricePerDay: number; maxAvailable: number }>,
): void {
    updateBag((current) => {
        let changed = false;

        const nextItems = current.items.map((entry) => {
            const update = updates[entry.equipmentId];

            if (!update) {
                return entry;
            }

            if (
                entry.pricePerDay === update.pricePerDay &&
                entry.maxAvailable === update.maxAvailable
            ) {
                return entry;
            }

            changed = true;

            return {
                ...entry,
                pricePerDay: update.pricePerDay,
                maxAvailable: update.maxAvailable,
            };
        });

        if (!changed) {
            return current;
        }

        return {
            ...current,
            items: nextItems,
        };
    });
}

export function clearRentalBag(): void {
    updateBag((current) => ({
        ...current,
        items: [],
        selectedIds: [],
    }));
}

export function useRentalBag() {
    const { auth } = usePage().props;
    const customerId = auth.user?.role === 'customer' ? auth.user.id : null;

    useEffect(() => {
        syncRentalBagOwner(customerId);
    }, [customerId]);

    const state = useSyncExternalStore(
        subscribe,
        getSnapshot,
        getServerSnapshot,
    );

    const activeBag =
        customerId !== null && state.ownerId === customerId
            ? state.bag
            : EMPTY_STATE;

    const selectedIdSet = new Set(activeBag.selectedIds);
    const selectedItems = activeBag.items.filter((item) =>
        selectedIdSet.has(item.equipmentId),
    );
    const totalUnits = activeBag.items.reduce(
        (sum, item) => sum + item.quantity,
        0,
    );
    const selectedUnits = selectedItems.reduce(
        (sum, item) => sum + item.quantity,
        0,
    );
    const selectedDailyRateTotal = selectedItems.reduce(
        (sum, item) => sum + item.pricePerDay * item.quantity,
        0,
    );
    const allSelected =
        activeBag.items.length > 0 &&
        selectedItems.length === activeBag.items.length;
    const someSelected =
        selectedItems.length > 0 &&
        selectedItems.length < activeBag.items.length;
    const durationDays = calculateRentalDays(
        activeBag.startDate,
        activeBag.endDate,
    );

    return {
        items: activeBag.items,
        selectedIds: activeBag.selectedIds,
        selectedItems,
        startDate: activeBag.startDate,
        endDate: activeBag.endDate,
        isOpen: state.isOpen,
        totalUnits,
        selectedUnits,
        selectedDailyRateTotal,
        allSelected,
        someSelected,
        durationDays,
        setOpen: setRentalBagOpen,
        setDates: setRentalBagDates,
        addItem: addRentalBagItem,
        setItemForDirectCheckout: setRentalBagItemForDirectCheckout,
        updateQuantity: updateRentalBagItemQuantity,
        removeItem: removeRentalBagItem,
        removeItems: removeRentalBagItems,
        toggleItemSelection: toggleRentalBagItemSelection,
        toggleSelectAll: toggleSelectAllRentalBagItems,
        setSelectedIds: setRentalBagSelectedIds,
        syncMetadata: syncRentalBagMetadata,
        clearBag: clearRentalBag,
    };
}
