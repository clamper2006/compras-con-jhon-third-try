// ─── Carrito ─────────────────────────────────────────────────────────────────
// Guarda solo id, nombre, monograma, precio USD y cantidad. El precio en Bs se
// calcula siempre al vuelo con la tasa vigente del BCV.

(function (global) {
    'use strict';

    const CFG = global.APP_CONFIG;
    const listeners = new Set();
    let items = [];

    function load() {
        try {
            const raw = localStorage.getItem(CFG.cartKey);
            const parsed = raw ? JSON.parse(raw) : [];
            items = Array.isArray(parsed) ? parsed.filter((i) => i && i.id && i.quantity > 0) : [];
        } catch (e) {
            items = [];
        }
    }

    function save() {
        try {
            localStorage.setItem(CFG.cartKey, JSON.stringify(items));
        } catch (e) { /* sin almacenamiento: seguimos en memoria */ }
        emit();
    }

    function emit() {
        listeners.forEach((fn) => {
            try { fn(getItems()); } catch (e) { /* noop */ }
        });
    }

    function subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
    }

    function getItems() {
        return items.map((i) => ({ ...i }));
    }

    function count() {
        return items.reduce((acc, i) => acc + i.quantity, 0);
    }

    function totalUSD() {
        return items.reduce((acc, i) => acc + i.priceUSD * i.quantity, 0);
    }

    function totalBS() {
        return RateService.toBs(totalUSD());
    }

    function add(product, quantity = 1) {
        const { usd } = calcPrice(product);
        const existing = items.find((i) => i.id === product.id);
        if (existing) {
            existing.quantity += quantity;
        } else {
            items.push({
                id: product.id,
                name: product.name,
                emoji: product.emoji || '',
                mono: product.mono || '',
                category: product.category,
                priceUSD: usd,
                quantity,
            });
        }
        save();
        return true;
    }

    function remove(id) {
        const before = items.length;
        items = items.filter((i) => i.id !== id);
        if (items.length !== before) save();
    }

    function setQuantity(id, quantity) {
        const item = items.find((i) => i.id === id);
        if (!item) return;
        const q = Math.max(0, Math.min(99, Math.floor(quantity)));
        if (q === 0) {
            remove(id);
            return;
        }
        item.quantity = q;
        save();
    }

    function increment(id, delta = 1) {
        const item = items.find((i) => i.id === id);
        if (!item) return;
        setQuantity(id, item.quantity + delta);
    }

    function clear() {
        items = [];
        save();
    }

    // ── Mensaje de WhatsApp ──────────────────────────────────────────────────
    function buildMessage() {
        if (!items.length) return '';
        const rate = RateService.getState();
        const lines = [];
        lines.push('*Pedido — Compras con Jhon*');
        lines.push('');
        items.forEach((i) => {
            const bs = RateService.toBs(i.priceUSD * i.quantity);
            lines.push(`${i.name} x${i.quantity}`);
            lines.push(`   ${RateService.formatUsd(i.priceUSD * i.quantity)} · ${RateService.formatBs(bs)}`);
        });
        lines.push('');
        lines.push(`*Total:* ${RateService.formatUsd(totalUSD())}`);
        lines.push(`*Total en Bs:* ${RateService.formatBs(totalBS())}`);
        if (rate.effectiveDate) {
            lines.push(`_Tasa BCV del ${RateService.shortDate(rate.effectiveDate)}: ${rate.usd.toFixed(2)} Bs/USD_`);
        }
        lines.push('');
        lines.push('¡Hola! Quiero hacer este pedido.');
        return lines.join('\n');
    }

    function checkout() {
        if (!items.length) return false;
        const url = `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(buildMessage())}`;
        global.open(url, '_blank', 'noopener');
        return true;
    }

    load();

    global.Cart = {
        subscribe,
        getItems,
        count,
        totalUSD,
        totalBS,
        add,
        remove,
        setQuantity,
        increment,
        clear,
        checkout,
        buildMessage,
    };
})(window);
