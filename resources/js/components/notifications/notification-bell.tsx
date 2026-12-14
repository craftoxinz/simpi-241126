import { router, usePage } from '@inertiajs/react';
import { BellIcon, CheckCheckIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
    read as markNotificationRead,
    readAll as markAllNotificationsRead,
} from '@/routes/notifications';

interface NotificationItem {
    id: string;
    title: string;
    message: string;
    href: string;
    tone: string;
    read_at: string | null;
    created_at: string | null;
}

interface NotificationsSharedProp {
    unread_count: number;
    items: NotificationItem[];
}

const toneDotClass: Record<string, string> = {
    destructive: 'bg-destructive',
    warning: 'bg-amber-500',
    success: 'bg-emerald-500',
    info: 'bg-sky-500',
};

export function NotificationBell() {
    const page = usePage<{ notifications?: NotificationsSharedProp | null }>();
    const notifications = page.props.notifications;
    const [open, setOpen] = useState(false);

    if (!notifications) {
        return null;
    }

    function handleSelect(item: NotificationItem): void {
        setOpen(false);

        if (!item.read_at) {
            router.patch(
                markNotificationRead.url(item.id),
                {},
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        if (item.href && item.href !== '#') {
                            router.visit(item.href);
                        }
                    },
                },
            );
        } else if (item.href && item.href !== '#') {
            router.visit(item.href);
        }
    }

    function handleMarkAllRead(): void {
        router.patch(
            markAllNotificationsRead.url(),
            {},
            {
                preserveScroll: true,
            },
        );
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger
                render={
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="relative"
                        aria-label="Notifikasi"
                    />
                }
            >
                <BellIcon className="size-4" />
                {notifications.unread_count > 0 && (
                    <span className="text-destructive-foreground absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold tabular-nums">
                        {notifications.unread_count > 9
                            ? '9+'
                            : notifications.unread_count}
                    </span>
                )}
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0 sm:w-96">
                <div className="flex items-center justify-between border-b px-4 py-3">
                    <span className="text-sm font-semibold">Notifikasi</span>
                    {notifications.unread_count > 0 && (
                        <button
                            type="button"
                            onClick={handleMarkAllRead}
                            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                        >
                            <CheckCheckIcon className="size-3.5" />
                            Tandai semua dibaca
                        </button>
                    )}
                </div>

                {notifications.items.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-muted-foreground">
                        Belum ada notifikasi.
                    </div>
                ) : (
                    <div className="max-h-96 divide-y overflow-y-auto">
                        {notifications.items.map((item) => (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => handleSelect(item)}
                                className={cn(
                                    'flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-muted/60',
                                    !item.read_at && 'bg-muted/30',
                                )}
                            >
                                <span
                                    className={cn(
                                        'mt-1.5 size-2 shrink-0 rounded-full',
                                        item.read_at
                                            ? 'bg-muted-foreground/30'
                                            : (toneDotClass[item.tone] ??
                                                  'bg-sky-500'),
                                    )}
                                />
                                <div className="min-w-0 flex-1">
                                    <div className="text-sm font-medium">
                                        {item.title}
                                    </div>
                                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                                        {item.message}
                                    </p>
                                    {item.created_at && (
                                        <div className="mt-1 text-[11px] text-muted-foreground/80">
                                            {formatDateTime(item.created_at)}
                                        </div>
                                    )}
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}
