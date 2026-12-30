// Base de datos de productos – Mercado venezolano
const products = [
    // BÁSICOS
 { id: 1, name: "Harina PAN", basePriceUSD: 1.55, category: "Básicos", description: "Harina de maíz precocida 1kg", emoji: "🌽", mono: "HP" },
 { id: 2, name: "Arroz 1kg", basePriceUSD: 1.40, category: "Básicos", description: "Arroz blanco de primera calidad", emoji: "🍚", mono: "AR" },
 { id: 3, name: "Pasta 1kg", basePriceUSD: 1.60, category: "Básicos", description: "Pasta tipo espagueti 1kg", emoji: "🍝", mono: "PA" },
 { id: 4, name: "Azúcar 1kg", basePriceUSD: 1.50, category: "Básicos", description: "Azúcar refinada blanca 1kg", emoji: "🍬", mono: "AZ" },
 { id: 5, name: "Aceite 1L", basePriceUSD: 3.10, category: "Básicos", description: "Aceite vegetal para cocinar 1L", emoji: "🫙", mono: "AC" },
 { id: 6, name: "Leche en polvo 900g", basePriceUSD: 6.80, category: "Básicos", description: "Leche en polvo entera 900g", emoji: "🥛", mono: "LP" },
 { id: 7, name: "Leche líquida 1L", basePriceUSD: 1.80, category: "Básicos", description: "Leche pasteurizada entera 1L", emoji: "🍼", mono: "LL" },
 { id: 8, name: "Café 250g", basePriceUSD: 4.10, category: "Básicos", description: "Café molido 250g", emoji: "☕", mono: "CA" },
 { id: 9, name: "Margarina", basePriceUSD: 2.20, category: "Básicos", description: "Margarina vegetal 500g", emoji: "🧈", mono: "MA" },
 { id: 10, name: "Salsa de tomate", basePriceUSD: 1.70, category: "Básicos", description: "Salsa de tomate en sachet 200g", emoji: "🍅", mono: "ST" },
 { id: 11, name: "Mayonesa", basePriceUSD: 2.80, category: "Básicos", description: "Mayonesa clásica 400g", emoji: "🥫", mono: "MY" },
 { id: 12, name: "Harina de trigo", basePriceUSD: 1.70, category: "Básicos", description: "Harina de trigo todo uso 1kg", emoji: "🌾", mono: "HT" },
 { id: 13, name: "Sal 1kg", basePriceUSD: 1.10, category: "Básicos", description: "Sal de mesa refinada 1kg", emoji: "🧂", mono: "SA" },
 { id: 14, name: "Caraotas 1kg", basePriceUSD: 2.00, category: "Básicos", description: "Caraotas negras secas 1kg", emoji: "🫘", mono: "CR" },
 { id: 15, name: "Lentejas 1kg", basePriceUSD: 1.90, category: "Básicos", description: "Lentejas secas 1kg", emoji: "🟤", mono: "LE" },
    // PROTEÍNAS
 { id: 16, name: "Atún en lata", basePriceUSD: 1.90, category: "Proteínas", description: "Atún en aceite 170g", emoji: "🐟", mono: "AT" },
 { id: 17, name: "Sardinas", basePriceUSD: 1.50, category: "Proteínas", description: "Sardinas en salsa de tomate 425g", emoji: "🐠", mono: "SD" },
 { id: 18, name: "Huevos cartón", basePriceUSD: 4.30, category: "Proteínas", description: "Huevos de gallina cartón x30", emoji: "🥚", mono: "HV" },
 { id: 19, name: "Pollo entero", basePriceUSD: 4.80, category: "Proteínas", description: "Pollo entero fresco aprox 2kg", emoji: "🍗", mono: "PO" },
 { id: 20, name: "Carne molida 1kg", basePriceUSD: 7.10, category: "Proteínas", description: "Carne molida de res 1kg", emoji: "🥩", mono: "CM" },
    // REFRIGERADOS
 { id: 21, name: "Queso blanco 1kg", basePriceUSD: 5.80, category: "Refrigerados", description: "Queso blanco duro 1kg", emoji: "🧀", mono: "QB" },
 { id: 22, name: "Jamón 1kg", basePriceUSD: 6.30, category: "Refrigerados", description: "Jamón de pierna 1kg", emoji: "🥓", mono: "JA" },
 { id: 23, name: "Pan de sandwich", basePriceUSD: 2.50, category: "Refrigerados", description: "Pan de molde tipo sandwich", emoji: "🍞", mono: "PS" },
    // LIMPIEZA
 { id: 24, name: "Papel higiénico", basePriceUSD: 3.80, category: "Limpieza", description: "Papel higiénico doble hoja x4 rollos", emoji: "🧻", mono: "PH" },
 { id: 25, name: "Detergente", basePriceUSD: 4.50, category: "Limpieza", description: "Detergente en polvo 1kg", emoji: "🧺", mono: "DE" },
 { id: 26, name: "Jabón de baño", basePriceUSD: 1.20, category: "Limpieza", description: "Jabón de baño x3 unidades", emoji: "🧼", mono: "JB" },
 { id: 27, name: "Champú", basePriceUSD: 4.30, category: "Limpieza", description: "Champú 400ml", emoji: "🚿", mono: "CH" },
    // SNACKS
 { id: 28, name: "Galletas", basePriceUSD: 1.80, category: "Snacks", description: "Galletas de soda 320g", emoji: "🍪", mono: "GA" },
 { id: 29, name: "Refresco 2L", basePriceUSD: 2.30, category: "Snacks", description: "Refresco cola 2 litros", emoji: "🥤", mono: "RF" },
 { id: 30, name: "Agua mineral", basePriceUSD: 1.30, category: "Snacks", description: "Agua mineral sin gas 1.5L", emoji: "💧", mono: "AM" },
];

function getAllProducts()            { return products; }
function getProductsByCategory(cat)  { return cat === 'all' ? products : products.filter(p => p.category === cat); }
function getProductById(id)          { return products.find(p => p.id === id); }
function searchProducts(query) {
    const q = query.toLowerCase();
    return products.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
}
