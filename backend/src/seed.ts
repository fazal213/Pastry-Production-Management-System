import { db } from './db';
// Optional sample catalogue only; no passwords or fake production history.
try {
    const materials = await Promise.all([['Flour', 200, 'KG'], ['Coconut Oil', 350, 'LITER'], ['Onion', 720, 'KG'], ['Tomato', 940, 'KG'], ['Ghee', 821, 'KG']].map(([name, price, unit]) => db.material.upsert({ where: { name: String(name) }, update: {}, create: { name: String(name), price: Number(price), unit: unit as 'KG' | 'LITER' } })));
    for (const name of ['Fish Bun', 'Swiss Roll', 'Curry Bun', 'Chicken Puff', 'Samosa', 'Chicken Bun'])
        await db.recipe.upsert({ where: { name }, update: {}, create: { name, ingredients: { create: [{ materialId: materials[0].id, quantity: 100, unit: 'G' }, { materialId: materials[4].id, quantity: 10, unit: 'G' }] } } });
    console.log('Example catalogue added. Replace sample recipe quantities before using in business.');
}
finally {
    await db.$disconnect();
}
