// Snapshot arithmetic is independent of the mutable catalogue and database client.
// Money uses integer arithmetic and is returned as decimal strings to avoid floating-point drift.
type MaterialUnit = 'KG' | 'LITER' | 'UNIT';
type IngredientUnit = MaterialUnit | 'G' | 'ML';
type DecimalInput = string | number | { toString(): string };
export type SnapshotIngredient = {
    materialId: number;
    materialName: string;
    quantityPerUnit: DecimalInput;
    ingredientUnit: IngredientUnit;
    materialUnit: MaterialUnit;
    materialPrice: DecimalInput;
};
export type SnapshotItem = {
    recipeId: number;
    quantity: number;
    snapshotName: string;
    snapshotCapturedAt: Date;
    snapshotSource: 'SUBMITTED' | 'MIGRATION';
    ingredientSnapshots: SnapshotIngredient[];
};

// DECIMAL(14,4) and DECIMAL(12,2) are stored exactly as integer units/cents.
function scaled(value: DecimalInput, places: number): bigint {
    const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value));
    if (!match || (match[2]?.length ?? 0) > places) throw new Error('Invalid snapshot decimal');
    return BigInt(match[1] + (match[2] ?? '').padEnd(places, '0'));
}
function conversion(base: MaterialUnit, ingredient: IngredientUnit): bigint {
    if (base === ingredient) return 1000n;
    if ((base === 'KG' && ingredient === 'G') || (base === 'LITER' && ingredient === 'ML')) return 1n;
    throw new Error('Incompatible snapshot units');
}
const denominator = 10000000n; // quantity precision 10^4 × conversion precision 10^3
function currency(numerator: bigint): string {
    const cents = (numerator + denominator / 2n) / denominator;
    return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}
export function adjustedSnapshot(row: SnapshotItem) {
    if (!Number.isSafeInteger(row.quantity) || row.quantity <= 0 || !row.ingredientSnapshots.length)
        throw new Error('Incomplete order recipe snapshot');
    const count = BigInt(row.quantity);
    let unitNumerator = 0n;
    const ingredients = row.ingredientSnapshots.map(i => {
        const quantity = scaled(i.quantityPerUnit, 4);
        if (quantity <= 0n) throw new Error('Invalid snapshot quantity');
        const cost = quantity * scaled(i.materialPrice, 2) * conversion(i.materialUnit, i.ingredientUnit);
        unitNumerator += cost;
        return {
            id: i.materialId,
            name: i.materialName,
            quantity: Number(quantity * count) / 10000,
            unit: i.ingredientUnit,
            estimatedCost: currency(cost * count)
        };
    });
    return {
        recipeId: row.recipeId,
        name: row.snapshotName,
        quantity: row.quantity,
        snapshotSource: row.snapshotSource,
        snapshotCapturedAt: row.snapshotCapturedAt,
        unitCost: currency(unitNumerator),
        estimatedCost: currency(unitNumerator * count),
        ingredients
    };
}

export function captureIngredients(recipe: { ingredients: { materialId: number; quantity: DecimalInput; unit: IngredientUnit; material: { name: string; price: DecimalInput; unit: MaterialUnit } }[] }) {
    return recipe.ingredients.map(i => ({
        materialId: i.materialId,
        materialName: i.material.name,
        quantityPerUnit: String(i.quantity),
        ingredientUnit: i.unit,
        materialUnit: i.material.unit,
        materialPrice: String(i.material.price)
    }));
}
