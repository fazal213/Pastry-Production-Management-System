export type User = {
    id: number;
    name: string;
    email: string;
    role: 'ADMIN' | 'CLERK';
    outlet: number | null;
};
export type Material = {
    id: number;
    name: string;
    price: number | string;
    unit: 'KG' | 'LITER' | 'UNIT';
};
export type Ingredient = {
    materialId: number;
    quantity: number | string;
    unit: string;
    material?: Material;
};
export type Recipe = {
    id: number;
    name: string;
    cost?: number;
    ingredients?: Ingredient[];
};
export type Order = {
    id: number;
    outlet: number;
    date: string;
    status: string;
    updatedAt: string;
    items: {
        recipeId: number;
        quantity: number;
        recipe: Recipe;
    }[];
};
export type Production = {
    id: number;
    recipeId: number;
    recipe: Recipe;
    date: string;
    outlet: number;
    produced: number;
    wasted: number;
    reason: string | null;
    unitCost: number | string;
};
export type Dashboard = {
    today: string;
    orders: Order[];
    production?: Production[];
    materialCount?: number;
};
export type ReportRow = {
    id: number;
    name: string;
    produced: number;
    wasted: number;
    productionCost: number;
    wastageCost: number;
};
