import { useCallback, useEffect, useRef } from 'react';

export function useDebouncedCallback<TArgs extends unknown[]>(
    callback: (...args: TArgs) => void,
    delayMs = 300,
): {
    call: (...args: TArgs) => void;
    cancel: () => void;
} {
    const callbackRef = useRef(callback);
    const timeoutRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(
        null,
    );

    useEffect(() => {
        callbackRef.current = callback;
    }, [callback]);

    const cancel = useCallback(() => {
        if (timeoutRef.current !== null) {
            globalThis.clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
        }
    }, []);

    useEffect(() => cancel, [cancel]);

    const call = (...args: TArgs) => {
        cancel();
        timeoutRef.current = globalThis.setTimeout(() => {
            timeoutRef.current = null;
            callbackRef.current(...args);
        }, delayMs);
    };

    return { call, cancel };
}
