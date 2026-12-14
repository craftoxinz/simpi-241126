const idrFormatter = new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
});

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
});

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
});

export function formatRupiah(
    value: number | string | null | undefined,
): string {
    if (value === null || value === undefined || value === '') {
        return '—';
    }

    const numeric = typeof value === 'number' ? value : Number(value);

    if (Number.isNaN(numeric)) {
        return '—';
    }

    return idrFormatter.format(numeric);
}

export function formatDateTime(value: string | null | undefined): string {
    if (!value) {
        return '—';
    }

    const parsed = new Date(value);

    if (Number.isNaN(parsed.getTime())) {
        return '—';
    }

    return dateTimeFormatter.format(parsed);
}

export function formatDate(value: string | null | undefined): string {
    if (!value) {
        return '—';
    }

    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    const parsed = isoMatch
        ? new Date(
              Number(isoMatch[1]),
              Number(isoMatch[2]) - 1,
              Number(isoMatch[3]),
          )
        : new Date(value);

    if (Number.isNaN(parsed.getTime())) {
        return '—';
    }

    return dateFormatter.format(parsed);
}
