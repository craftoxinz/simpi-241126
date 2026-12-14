import { StarIcon } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

export function StarRatingDisplay({
    rating,
    size = 'sm',
    className,
}: {
    rating: number;
    size?: 'xs' | 'sm' | 'md';
    className?: string;
}) {
    const iconSize =
        size === 'xs' ? 'size-3' : size === 'md' ? 'size-5' : 'size-4';
    const rounded = Math.round(rating);

    return (
        <div
            className={cn('inline-flex items-center gap-0.5', className)}
            aria-label={`Rating ${rating} dari 5`}
        >
            {[1, 2, 3, 4, 5].map((star) => (
                <StarIcon
                    key={star}
                    className={cn(
                        iconSize,
                        star <= rounded
                            ? 'fill-amber-400 text-amber-400'
                            : 'fill-transparent text-muted-foreground/35',
                    )}
                />
            ))}
        </div>
    );
}

export function StarRatingInput({
    value,
    onChange,
    disabled = false,
}: {
    value: number;
    onChange: (rating: number) => void;
    disabled?: boolean;
}) {
    const [hovered, setHovered] = useState<number | null>(null);
    const activeValue = hovered ?? value;

    return (
        <div
            className="inline-flex items-center gap-1"
            role="radiogroup"
            aria-label="Pilih rating 1 sampai 5 bintang"
            onMouseLeave={() => setHovered(null)}
        >
            {[1, 2, 3, 4, 5].map((star) => {
                const filled = star <= activeValue;

                return (
                    <button
                        key={star}
                        type="button"
                        role="radio"
                        aria-checked={value === star}
                        aria-label={`${star} bintang`}
                        disabled={disabled}
                        onMouseEnter={() => setHovered(star)}
                        onClick={() => onChange(star)}
                        className="rounded-sm p-0.5 transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
                    >
                        <StarIcon
                            className={cn(
                                'size-7 transition-colors',
                                filled
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'fill-transparent text-muted-foreground/40',
                            )}
                        />
                    </button>
                );
            })}
        </div>
    );
}
