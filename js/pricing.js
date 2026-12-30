// ─── Motor de precios ────────────────────────────────────────────────────────
// El precio en USD sale del margen por categoría + tarifa fija.
// El precio en Bs lo da siempre la tasa vigente del BCV (RateService).

const MARGINS = {
    'Básicos':      0.18,
    'Proteínas':    0.22,
    'Limpieza':     0.25,
    'Snacks':       0.28,
    'Refrigerados': 0.20,
};

const SECURITY_FEE = 0.03; // USD fijo por producto

/**
 * Precio de venta en USD de un producto.
 * @param {Object} product
 * @returns {{ usd: number, margin: number }}
 */
function calcPrice(product) {
    const margin = MARGINS[product.category] ?? 0.18;
    const usd = product.basePriceUSD * (1 + margin) + SECURITY_FEE;
    return { usd, margin };
}

/**
 * Precio en Bs a la tasa vigente.
 * @param {number} usd
 * @returns {number}
 */
function usdToBs(usd) {
    return usd * RateService.getState().usd;
}

/**
 * Devuelve el producto con sus precios ya calculados.
 * @param {Object} product
 */
function pricedProduct(product) {
    const { usd } = calcPrice(product);
    return { ...product, priceUSD: usd, priceBS: usdToBs(usd) };
}
