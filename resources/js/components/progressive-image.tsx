import type { ComponentProps } from 'react';
import { useCallback, useState } from 'react';
import { cn } from '@/lib/utils';

type ProgressiveImageProps = ComponentProps<'img'> & {
    placeholder?: string | null;
    containerClassName?: string;
};

export default function ProgressiveImage({
    src,
    alt,
    placeholder,
    className,
    containerClassName,
    onLoad,
    decoding = 'async',
    ...props
}: ProgressiveImageProps) {
    const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
    const isLoaded = typeof src === 'string' && loadedSrc === src;

    const imageRef = useCallback(
        (node: HTMLImageElement | null) => {
            if (
                node &&
                typeof src === 'string' &&
                node.complete &&
                node.naturalWidth > 0
            ) {
                setLoadedSrc(src);
            }
        },
        [src],
    );

    return (
        <div
            className={cn(
                'relative size-full overflow-hidden bg-muted',
                containerClassName,
            )}
            style={
                placeholder
                    ? {
                          backgroundImage: `url("${placeholder}")`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                      }
                    : undefined
            }
        >
            <img
                ref={imageRef}
                src={src}
                alt={alt}
                decoding={decoding}
                onLoad={(event) => {
                    if (typeof src === 'string') {
                        setLoadedSrc(src);
                    }
                    onLoad?.(event);
                }}
                className={cn(
                    'size-full object-cover transition-opacity duration-500 ease-out',
                    isLoaded ? 'opacity-100' : 'opacity-0',
                    className,
                )}
                {...props}
            />
        </div>
    );
}
