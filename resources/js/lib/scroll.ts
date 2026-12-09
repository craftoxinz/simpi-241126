import { router } from '@inertiajs/react';
import type { MouseEvent } from 'react';

const hashListeners = new Set<() => void>();

export function emitHashChange(): void {
    for (const listener of hashListeners) {
        listener();
    }
}

export function subscribeToLocationHash(listener: () => void): () => void {
    hashListeners.add(listener);

    if (typeof window === 'undefined') {
        return () => {
            hashListeners.delete(listener);
        };
    }

    const handleChange = (): void => {
        listener();
    };

    window.addEventListener('hashchange', handleChange);
    window.addEventListener('popstate', handleChange);
    const removeNavigateListener = router.on('navigate', handleChange);

    return () => {
        hashListeners.delete(listener);
        window.removeEventListener('hashchange', handleChange);
        window.removeEventListener('popstate', handleChange);
        removeNavigateListener();
    };
}

export function getLocationHashSnapshot(): string {
    return typeof window !== 'undefined' ? window.location.hash : '';
}

export function getServerLocationHashSnapshot(): string {
    return '';
}

export function getScrollBehavior(): ScrollBehavior {
    if (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        return 'auto';
    }

    return 'smooth';
}

export function isPlainLeftClick(event: MouseEvent<Element>): boolean {
    return !(
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
    );
}

export function scrollToTop(): void {
    if (typeof window === 'undefined') {
        return;
    }

    window.scrollTo({ top: 0, behavior: getScrollBehavior() });
}

export function scrollToSection(hash: string): boolean {
    if (typeof document === 'undefined') {
        return false;
    }

    const targetId = hash.replace(/^#/, '');

    if (!targetId) {
        return false;
    }

    const element = document.getElementById(targetId);

    if (!element) {
        return false;
    }

    element.scrollIntoView({
        behavior: getScrollBehavior(),
        block: 'start',
    });

    return true;
}
