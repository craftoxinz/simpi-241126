import { Head, router, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    CircleOff,
    EllipsisVertical,
    Pencil,
    RotateCcw,
    Search,
    UserCheck,
    UserPlus,
    Users,
    UserX,
    X,
} from 'lucide-react';
import { useState } from 'react';
import StaffController from '@/actions/App/Http/Controllers/StaffController';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
import { RoleBadge } from '@/components/role-badge';
import {
    StaffFormSheet,
    type RoleOption,
    type StaffMember,
} from '@/components/staff/staff-form-sheet';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { index as staffIndex } from '@/routes/staff';

type Filters = {
    search: string;
    role: string;
    status: string;
};

type Props = {
    staff: PaginatedData<StaffMember>;
    filters: Filters;
    roleOptions: RoleOption[];
};

const statusFilterItems = [
    { label: 'Semua Status', value: 'all' },
    { label: 'Aktif', value: 'active' },
    { label: 'Nonaktif', value: 'inactive' },
];

export default function StaffIndex({ staff, filters, roleOptions }: Props) {
    const { auth } = usePage().props;
    const currentUserId = auth.user?.id;
    const normalizedRoleFilter = filters.role || 'all';
    const normalizedStatusFilter = filters.status || 'all';

    const [search, setSearch] = useState(filters.search);
    const [previousFiltersSearch, setPreviousFiltersSearch] = useState(
        filters.search,
    );
    const [lastRequestedSearch, setLastRequestedSearch] = useState<
        string | null
    >(null);
    const [roleFilter, setRoleFilter] = useState(normalizedRoleFilter);
    const [previousRoleFilter, setPreviousRoleFilter] =
        useState(normalizedRoleFilter);
    const [statusFilter, setStatusFilter] = useState(normalizedStatusFilter);
    const [previousStatusFilter, setPreviousStatusFilter] = useState(
        normalizedStatusFilter,
    );

    const [formSheetOpen, setFormSheetOpen] = useState(false);
    const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);

    const [statusTarget, setStatusTarget] = useState<StaffMember | null>(null);
    const [lastStatusTarget, setLastStatusTarget] =
        useState<StaffMember | null>(null);
    const [togglingStatus, setTogglingStatus] = useState(false);

    if (previousFiltersSearch !== filters.search) {
        setPreviousFiltersSearch(filters.search);

        if (filters.search === lastRequestedSearch) {
            setLastRequestedSearch(null);
        } else {
            setLastRequestedSearch(null);
            setSearch(filters.search);
        }
    }

    if (previousRoleFilter !== normalizedRoleFilter) {
        setPreviousRoleFilter(normalizedRoleFilter);
        setRoleFilter(normalizedRoleFilter);
    }

    if (previousStatusFilter !== normalizedStatusFilter) {
        setPreviousStatusFilter(normalizedStatusFilter);
        setStatusFilter(normalizedStatusFilter);
    }

    if (statusTarget !== null && statusTarget !== lastStatusTarget) {
        setLastStatusTarget(statusTarget);
    }

    const displayStatusTarget = statusTarget ?? lastStatusTarget;
    const hasAppliedFilters =
        filters.search !== '' || filters.role !== '' || filters.status !== '';

    const applyFilters = (next: {
        search: string;
        role: string;
        status: string;
        perPage?: number;
    }) => {
        const trimmedSearch = next.search.trim();
        const query: Record<string, string | number> = {};
        const perPage = next.perPage ?? staff.per_page;

        if (trimmedSearch !== '') {
            query.search = trimmedSearch;
        }

        if (next.role !== 'all') {
            query.role = next.role;
        }

        if (next.status !== 'all') {
            query.status = next.status;
        }

        if (perPage !== 10) {
            query.per_page = perPage;
        }

        if (trimmedSearch !== filters.search) {
            setLastRequestedSearch(trimmedSearch);
        }

        router.get(
            StaffController.index.url({ query }),
            {},
            {
                only: ['staff', 'filters'],
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    };

    const debouncedSearch = useDebouncedCallback((nextSearch: string) => {
        if (nextSearch.trim() === filters.search) {
            return;
        }

        applyFilters({
            search: nextSearch,
            role: roleFilter,
            status: statusFilter,
        });
    }, 300);

    const handleSearchChange = (value: string) => {
        setSearch(value);
        debouncedSearch.call(value);
    };

    const handleClearSearch = () => {
        debouncedSearch.cancel();
        setSearch('');

        if (filters.search !== '') {
            applyFilters({
                search: '',
                role: roleFilter,
                status: statusFilter,
            });
        }
    };

    const handleRoleFilterChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextRole = value ?? 'all';
        setRoleFilter(nextRole);
        applyFilters({
            search,
            role: nextRole,
            status: statusFilter,
        });
    };

    const handleStatusFilterChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextStatus = value ?? 'all';
        setStatusFilter(nextStatus);
        applyFilters({
            search,
            role: roleFilter,
            status: nextStatus,
        });
    };

    const handlePerPageChange = (nextPerPage: number) => {
        debouncedSearch.cancel();
        applyFilters({
            search,
            role: roleFilter,
            status: statusFilter,
            perPage: nextPerPage,
        });
    };

    const handleResetFilters = () => {
        debouncedSearch.cancel();
        setSearch('');
        setRoleFilter('all');
        setStatusFilter('all');

        if (hasAppliedFilters) {
            applyFilters({
                search: '',
                role: 'all',
                status: 'all',
            });
        }
    };

    const handlePageChange = (url: string | null) => {
        if (!url) {
            return;
        }

        debouncedSearch.cancel();

        if (search !== filters.search) {
            setSearch(filters.search);
        }

        router.get(
            url,
            {},
            {
                only: ['staff', 'filters'],
                preserveState: true,
                preserveScroll: true,
            },
        );
    };

    const handleOpenCreate = () => {
        setEditingStaff(null);
        setFormSheetOpen(true);
    };

    const handleOpenEdit = (member: StaffMember) => {
        setEditingStaff(member);
        setFormSheetOpen(true);
    };

    const handleConfirmToggleStatus = () => {
        if (!statusTarget) {
            return;
        }

        setTogglingStatus(true);
        router.patch(
            StaffController.toggleStatus.url(statusTarget.id),
            {},
            {
                only: ['staff'],
                preserveScroll: true,
                onFinish: () => {
                    setTogglingStatus(false);
                    setStatusTarget(null);
                },
            },
        );
    };

    const hasActiveFilters =
        search.trim() !== '' || roleFilter !== 'all' || statusFilter !== 'all';

    const roleFilterItems = [
        { label: 'Semua Peran', value: 'all' },
        ...roleOptions.map((option) => ({
            label: option.label,
            value: option.value,
        })),
    ];

    return (
        <>
            <Head title="Akun Staf" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Akun Staf
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola akun pengelola toko, tetapkan peran, dan atur
                            status akses login.
                        </p>
                    </div>

                    <Button onClick={handleOpenCreate}>
                        <UserPlus data-icon="inline-start" />
                        Tambah Staf
                    </Button>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1 sm:max-w-sm">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(event) =>
                                handleSearchChange(event.target.value)
                            }
                            placeholder="Cari nama, email, atau telepon..."
                            className="pr-9 pl-9"
                            aria-label="Cari akun staf"
                        />
                        {search !== '' && (
                            <button
                                type="button"
                                onClick={handleClearSearch}
                                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                                aria-label="Hapus pencarian"
                            >
                                <X className="size-4" />
                            </button>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Select
                            items={roleFilterItems}
                            value={roleFilter}
                            onValueChange={handleRoleFilterChange}
                        >
                            <SelectTrigger className="w-44">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {roleFilterItems.map((item) => (
                                        <SelectItem
                                            key={item.value}
                                            value={item.value}
                                        >
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        <Select
                            items={statusFilterItems}
                            value={statusFilter}
                            onValueChange={handleStatusFilterChange}
                        >
                            <SelectTrigger className="w-40">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {statusFilterItems.map((item) => (
                                        <SelectItem
                                            key={item.value}
                                            value={item.value}
                                        >
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        {hasActiveFilters && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleResetFilters}
                            >
                                <RotateCcw data-icon="inline-start" />
                                Reset
                            </Button>
                        )}
                    </div>
                </div>

                <div className="overflow-hidden rounded-lg border">
                    {staff.data.length === 0 ? (
                        <Empty className="border-0 py-14">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <Users />
                                </EmptyMedia>
                                <EmptyTitle>
                                    {hasActiveFilters
                                        ? 'Tidak ada akun staf yang cocok'
                                        : 'Belum ada akun staf'}
                                </EmptyTitle>
                                <EmptyDescription>
                                    {hasActiveFilters
                                        ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat akun staf lainnya.'
                                        : 'Tambahkan akun staf baru agar kasir atau petugas gudang dapat mulai menggunakan aplikasi.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                {hasActiveFilters ? (
                                    <Button
                                        variant="outline"
                                        onClick={handleResetFilters}
                                    >
                                        <RotateCcw data-icon="inline-start" />
                                        Reset Filter
                                    </Button>
                                ) : (
                                    <Button onClick={handleOpenCreate}>
                                        <UserPlus data-icon="inline-start" />
                                        Tambah Staf
                                    </Button>
                                )}
                            </EmptyContent>
                        </Empty>
                    ) : (
                        <Table>
                            <TableHeader className="bg-muted">
                                <TableRow className="hover:bg-muted">
                                    <TableHead className="px-4 py-3">
                                        Nama
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Email
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        No. Telepon
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Peran
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Status
                                    </TableHead>
                                    <TableHead className="w-12 px-4 py-3 text-right">
                                        <span className="sr-only">Aksi</span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {staff.data.map((member) => {
                                    const isSelf = member.id === currentUserId;

                                    return (
                                        <TableRow key={member.id}>
                                            <TableCell className="px-4 py-3.5 font-medium text-foreground">
                                                <div className="flex items-center gap-2">
                                                    <span>{member.name}</span>
                                                    {isSelf && (
                                                        <Badge variant="secondary">
                                                            Anda
                                                        </Badge>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 text-muted-foreground">
                                                {member.email}
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 text-muted-foreground tabular-nums">
                                                {member.phone_number ?? '—'}
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5">
                                                <RoleBadge
                                                    role={member.role}
                                                    label={member.role_label}
                                                />
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5">
                                                <Badge
                                                    variant="outline"
                                                    className="gap-1.5 px-2.5 text-muted-foreground"
                                                >
                                                    {member.is_active ? (
                                                        <CheckCircle2 className="fill-emerald-500 text-background dark:fill-emerald-400" />
                                                    ) : (
                                                        <CircleOff className="text-muted-foreground" />
                                                    )}
                                                    {member.is_active
                                                        ? 'Aktif'
                                                        : 'Nonaktif'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        render={
                                                            <Button
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                className="text-muted-foreground data-open:bg-muted"
                                                            />
                                                        }
                                                    >
                                                        <EllipsisVertical />
                                                        <span className="sr-only">
                                                            Buka menu aksi untuk{' '}
                                                            {member.name}
                                                        </span>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent
                                                        align="end"
                                                        className="w-auto"
                                                    >
                                                        <DropdownMenuGroup>
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    handleOpenEdit(
                                                                        member,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil />
                                                                Edit
                                                            </DropdownMenuItem>
                                                        </DropdownMenuGroup>

                                                        {!isSelf && (
                                                            <>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuGroup>
                                                                    <DropdownMenuItem
                                                                        variant={
                                                                            member.is_active
                                                                                ? 'destructive'
                                                                                : 'default'
                                                                        }
                                                                        onClick={() =>
                                                                            setStatusTarget(
                                                                                member,
                                                                            )
                                                                        }
                                                                    >
                                                                        {member.is_active ? (
                                                                            <>
                                                                                <UserX />
                                                                                Nonaktifkan
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <UserCheck />
                                                                                Aktifkan
                                                                            </>
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                </DropdownMenuGroup>
                                                            </>
                                                        )}
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    )}
                </div>

                <DataTablePagination
                    pagination={staff}
                    itemLabel="akun staf"
                    onPageChange={handlePageChange}
                    onPerPageChange={handlePerPageChange}
                />
            </div>

            <StaffFormSheet
                open={formSheetOpen}
                onOpenChange={setFormSheetOpen}
                staff={editingStaff}
                roleOptions={roleOptions}
                isEditingSelf={
                    editingStaff !== null && editingStaff.id === currentUserId
                }
            />

            <AlertDialog
                open={statusTarget !== null}
                onOpenChange={(open) => {
                    if (!open && !togglingStatus) {
                        setStatusTarget(null);
                    }
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            {displayStatusTarget?.is_active
                                ? 'Nonaktifkan akun staf?'
                                : 'Aktifkan kembali akun staf?'}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {displayStatusTarget?.is_active
                                ? `Akun ${displayStatusTarget.name} (${displayStatusTarget.email}) tidak akan bisa masuk ke sistem dan sesi aktifnya akan segera dikeluarkan.`
                                : `Akun ${displayStatusTarget?.name} (${displayStatusTarget?.email}) akan kembali dapat masuk ke sistem sesuai perannya.`}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={togglingStatus}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            variant={
                                displayStatusTarget?.is_active
                                    ? 'destructive'
                                    : 'default'
                            }
                            disabled={togglingStatus}
                            onClick={handleConfirmToggleStatus}
                        >
                            {togglingStatus && (
                                <Spinner data-icon="inline-start" />
                            )}
                            {displayStatusTarget?.is_active
                                ? 'Ya, Nonaktifkan'
                                : 'Ya, Aktifkan'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

StaffIndex.layout = {
    breadcrumbs: [
        {
            title: 'Kelola Akun',
        },
        {
            title: 'Akun Staf',
            href: staffIndex(),
        },
    ],
};
