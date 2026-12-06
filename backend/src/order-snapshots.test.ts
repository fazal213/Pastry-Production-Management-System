import test from 'node:test';
import assert from 'node:assert/strict';
import { adjustedSnapshot, captureIngredients, type SnapshotItem } from './order-snapshots';
function sample(): SnapshotItem {
    return {
        recipeId: 1, quantity: 100, snapshotName: 'Fish Bun', snapshotSource: 'SUBMITTED', snapshotCapturedAt: new Date('2026-12-06T00:00:00Z'),
        ingredientSnapshots: [
            { materialId: 1, materialName: 'Flour', quantityPerUnit: '50.0000', ingredientUnit: 'G', materialUnit: 'KG', materialPrice: '200.00' },
            { materialId: 2, materialName: 'Oil', quantityPerUnit: '5', ingredientUnit: 'ML', materialUnit: 'LITER', materialPrice: '300.00' },
            { materialId: 3, materialName: 'Egg', quantityPerUnit: '0.5', ingredientUnit: 'UNIT', materialUnit: 'UNIT', materialPrice: '40' }
        ]
    };
}
test('g/kg, ml/liter and unit costs use the saved prices and ordered quantity', () => {
    const result = adjustedSnapshot(sample());
    assert.deepEqual(result.ingredients.map(i => i.quantity), [5000, 500, 50]);
    assert.deepEqual(result.ingredients.map(i => i.estimatedCost), ['1000.00', '150.00', '2000.00']);
    assert.equal(result.unitCost, '31.50');
    assert.equal(result.estimatedCost, '3150.00');
});
test('captured ingredients are independent of subsequent catalogue changes', () => {
    const recipe = { ingredients: [{ materialId: 1, quantity: '50', unit: 'G' as const, material: { name: 'Flour', price: '200', unit: 'KG' as const } }] };
    const captured = captureIngredients(recipe);
    recipe.ingredients[0].quantity = '75'; recipe.ingredients[0].material.price = '250'; recipe.ingredients[0].material.name = 'New Flour';
    const result = adjustedSnapshot({ ...sample(), ingredientSnapshots: captured });
    assert.equal(result.ingredients[0].name, 'Flour');
    assert.equal(result.ingredients[0].quantity, 5000);
    assert.equal(result.estimatedCost, '1000.00');
});
test('legacy snapshot provenance is preserved', () => {
    const row = { ...sample(), snapshotSource: 'MIGRATION' as const };
    assert.equal(adjustedSnapshot(row).snapshotSource, 'MIGRATION');
    assert.equal(adjustedSnapshot(row).snapshotCapturedAt, row.snapshotCapturedAt);
});
test('round only final totals and retain exact fractional unit inputs', () => {
    const row = { ...sample(), quantity: 3, ingredientSnapshots: [{ ...sample().ingredientSnapshots[0], quantityPerUnit: '0.5', materialPrice: '10.00' }] };
    const result = adjustedSnapshot(row);
    assert.equal(result.unitCost, '0.01');
    assert.equal(result.estimatedCost, '0.02');
    assert.equal(result.ingredients[0].quantity, 1.5);
});
test('invalid or empty snapshots are rejected without live catalogue fallback', () => {
    assert.throws(() => adjustedSnapshot({ ...sample(), ingredientSnapshots: [] }));
    assert.throws(() => adjustedSnapshot({ ...sample(), quantity: 0 }));
    assert.throws(() => adjustedSnapshot({ ...sample(), ingredientSnapshots: [{ ...sample().ingredientSnapshots[0], materialUnit: 'LITER' }] }));
    assert.throws(() => adjustedSnapshot({ ...sample(), ingredientSnapshots: [{ ...sample().ingredientSnapshots[0], quantityPerUnit: '0' }] }));
});
