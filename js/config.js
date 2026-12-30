// ─── Configuración global de la app ──────────────────────────────────────────
// Un solo lugar para lo que se toca al desplegar: versión, WhatsApp y tasa.

const APP_CONFIG = {
    version: '6.0.0',

    // Pedidos por WhatsApp (placeholder de prueba)
    whatsapp: '584120000000',

    // Tasa oficial BCV (público, CORS abierto, sin API key)
    rateEndpoint: 'https://bcv.today/api/v1/rate.json',
    rateCacheKey: 'ccj_rate_v1',
    rateHistoryKey: 'ccj_rate_history_v1',
    rateMaxAgeMs: 6 * 60 * 60 * 1000,   // 6 horas
    rateTimeoutMs: 8000,
    rateEmergency: 950.05,              // solo si nunca hubo conexión
    timezone: 'America/Caracas',

    // Claves de almacenamiento
    cartKey: 'ccj_cart_v1',
    tutorialKey: 'ccj_tutorial_seen_v1',
};

window.APP_CONFIG = APP_CONFIG;
