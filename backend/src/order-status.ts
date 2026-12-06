// Status changes are forward-only. The same status is a harmless no-op.
export const orderStatuses = ['PENDING', 'CONFIRMED', 'DELIVERED', 'CANCELLED'] as const;
export type OrderStatus = typeof orderStatuses[number];
const next: Record<OrderStatus, readonly OrderStatus[]> = {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['DELIVERED', 'CANCELLED'],
    DELIVERED: [],
    CANCELLED: []
};
export function statusDecision(current: OrderStatus, expected: OrderStatus, target: OrderStatus): 'stale' | 'noop' | 'allowed' | 'invalid' {
    // Reject actions taken from an outdated screen, even if the target is otherwise legal.
    if (current !== expected) return 'stale';
    if (current === target) return 'noop';
    return next[current].includes(target) ? 'allowed' : 'invalid';
}
