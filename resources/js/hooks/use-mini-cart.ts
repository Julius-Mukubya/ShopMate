import { useSyncExternalStore } from 'react';

// Shared presentation state only. All cart data and actions stay on the existing endpoints.
let open = false;
let trigger: HTMLElement | null = null;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}
function notify() {
    listeners.forEach((listener) => listener());
}
export function openMiniCart(element?: HTMLElement) {
    trigger = element ?? null;
    open = true;
    notify();
}
export function closeMiniCart() {
    open = false;
    notify();
}
export function focusCartTrigger() {
    const visibleTrigger =
        trigger?.isConnected && trigger.getClientRects().length
            ? trigger
            : Array.from(
                  document.querySelectorAll<HTMLElement>('[data-cart-trigger]'),
              ).find((element) => element.getClientRects().length > 0);
    visibleTrigger?.focus();
}
export function useMiniCart() {
    return useSyncExternalStore(
        subscribe,
        () => open,
        () => false,
    );
}
