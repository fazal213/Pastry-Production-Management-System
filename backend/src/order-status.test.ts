import test from 'node:test';
import assert from 'node:assert/strict';
import { orderStatuses, statusDecision, type OrderStatus } from './order-status';

const allowed = new Set(['PENDING:CONFIRMED', 'PENDING:CANCELLED', 'CONFIRMED:DELIVERED', 'CONFIRMED:CANCELLED']);
for (const current of orderStatuses) {
    test(`complete transition matrix from ${current}`, () => {
        for (const target of orderStatuses) {
            const expected = current === target ? 'noop' : allowed.has(`${current}:${target}`) ? 'allowed' : 'invalid';
            assert.equal(statusDecision(current, current, target), expected, `${current} -> ${target}`);
        }
    });
}
test('all stale expected statuses are rejected, including cancellation and repeated targets', () => {
    for (const current of orderStatuses) for (const expected of orderStatuses) {
        if (current === expected) continue;
        for (const target of orderStatuses) assert.equal(statusDecision(current, expected, target), 'stale');
    }
});
test('a stale simultaneous cancellation cannot overwrite a confirmation', () => {
    const before: OrderStatus = 'PENDING';
    assert.equal(statusDecision(before, before, 'CONFIRMED'), 'allowed');
    assert.equal(statusDecision('CONFIRMED', before, 'CANCELLED'), 'stale');
    assert.equal(statusDecision('CONFIRMED', 'CONFIRMED', 'CANCELLED'), 'allowed');
});
