import { useEffect, useRef } from 'react';

export function useDebouncedCallback<TArgs extends unknown[]>(
    callback: (...args: TArgs) => void,
    delayMs = 300,
): {
    call: (...args: TArgs) => void;
    cancel: () => void;
} {
    const callbackRef = useRef(callback);
    const timeoutRef = useRef<number | null>(null);

    useEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    useEffect(() => {
        return () => {
            if (timeoutRef.current !== null) {
                window.clearTimeout(timeoutRef.current);
            }
        };
    }, []);

    const cancel = () => {
        if (timeoutRef.current !== null) {
            window.clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }
    };

    const call = (...args: TArgs) => {
        cancel();
        timeoutRef.current = window.setTimeout(() => {
            timeoutRef.current = null;
            callbackRef.current(...args);
        }, delayMs);
    };

    return { call, cancel };
}
