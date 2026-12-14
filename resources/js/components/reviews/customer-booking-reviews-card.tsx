import { useForm } from '@inertiajs/react';
import { StarIcon } from 'lucide-react';
import { useState } from 'react';
import type { CustomerBookingItemDetail } from '@/components/bookings/types';
import {
    StarRatingDisplay,
    StarRatingInput,
} from '@/components/reviews/star-rating';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/format';
import { store as storeReview } from '@/routes/customer/bookings/reviews';
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';

interface Props {
    invoiceNo: string;
    items: CustomerBookingItemDetail[];
}

export function CustomerBookingReviewsCard({ invoiceNo, items }: Props) {
    const [activeItem, setActiveItem] =
        useState<CustomerBookingItemDetail | null>(null);

    const form = useForm({
        rating: 5,
        comment: '',
    });

    const openReviewDialog = (item: CustomerBookingItemDetail): void => {
        form.reset();
        form.setData({ rating: 5, comment: '' });
        form.clearErrors();
        setActiveItem(item);
    };

    const handleSubmit = (event: React.FormEvent): void => {
        event.preventDefault();

        if (!activeItem) {
            return;
        }

        form.post(
            storeReview.url({
                booking: invoiceNo,
                bookingItem: activeItem.id,
            }),
            {
                preserveScroll: true,
                onSuccess: () => {
                    setActiveItem(null);
                    form.reset();
                },
            },
        );
    };

    return (
        <>
            <Card className="print:hidden">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <StarIcon className="size-4 text-amber-400" />
                        Ulasan Alat
                    </CardTitle>
                    <CardDescription>
                        Bagikan pengalaman Anda menggunakan alat yang disewa
                        untuk membantu penyewa lain.
                    </CardDescription>
                </CardHeader>

                <CardContent className="flex flex-col divide-y divide-border">
                    {items.map((item) => (
                        <div
                            key={item.id}
                            className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                        >
                            <div className="flex items-start gap-3">
                                <div className="size-12 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                                    <img
                                        src={
                                            item.primary_photo_url ??
                                            equipmentPlaceholder
                                        }
                                        alt={item.name}
                                        className="size-full object-cover"
                                    />
                                </div>

                                <div className="flex flex-col gap-1">
                                    <span className="text-sm font-medium text-foreground">
                                        {item.name}
                                    </span>

                                    {item.review ? (
                                        <div className="flex flex-col gap-1">
                                            <div className="flex items-center gap-2">
                                                <StarRatingDisplay
                                                    rating={item.review.rating}
                                                    size="xs"
                                                />
                                                {item.review.created_at && (
                                                    <span className="text-xs text-muted-foreground">
                                                        {formatDate(
                                                            item.review
                                                                .created_at,
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                            {item.review.comment && (
                                                <p className="text-xs leading-relaxed text-muted-foreground">
                                                    {item.review.comment}
                                                </p>
                                            )}
                                        </div>
                                    ) : (
                                        <span className="text-xs text-muted-foreground">
                                            Belum diulas (opsional)
                                        </span>
                                    )}
                                </div>
                            </div>

                            {item.can_review && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="shrink-0"
                                    onClick={() => openReviewDialog(item)}
                                >
                                    Tulis Ulasan
                                </Button>
                            )}
                        </div>
                    ))}
                </CardContent>
            </Card>

            <Dialog
                open={activeItem !== null}
                onOpenChange={(open) => {
                    if (!open && !form.processing) {
                        setActiveItem(null);
                    }
                }}
            >
                <DialogContent>
                    <form
                        onSubmit={handleSubmit}
                        className="flex flex-col gap-4"
                    >
                        <DialogHeader>
                            <DialogTitle>Tulis Ulasan</DialogTitle>
                            <DialogDescription>
                                {activeItem?.name}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="flex flex-col gap-2">
                            <Label>Rating</Label>
                            <StarRatingInput
                                value={form.data.rating}
                                onChange={(rating) =>
                                    form.setData('rating', rating)
                                }
                                disabled={form.processing}
                            />
                            {form.errors.rating && (
                                <p className="text-xs text-destructive">
                                    {form.errors.rating}
                                </p>
                            )}
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="review-comment">
                                Komentar Singkat (Opsional)
                            </Label>
                            <Textarea
                                id="review-comment"
                                rows={3}
                                value={form.data.comment}
                                onChange={(e) =>
                                    form.setData('comment', e.target.value)
                                }
                                placeholder="Bagaimana kondisi dan kenyamanan alat ini saat digunakan?"
                                disabled={form.processing}
                            />
                            {form.errors.comment && (
                                <p className="text-xs text-destructive">
                                    {form.errors.comment}
                                </p>
                            )}
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setActiveItem(null)}
                                disabled={form.processing}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing
                                    ? 'Mengirim...'
                                    : 'Kirim Ulasan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
