// ─── Servicio de tasa BCV ────────────────────────────────────────────────────
// Fuente: https://bcv.today/api/v1/rate.json (público, CORS abierto).
// Regla de fecha valor: el BCV publica la tasa del día siguiente con
// anticipación. Si effective_date es posterior a hoy (America/Caracas), la
// tasa vigente hoy es la última anterior que tengamos en el histórico.

(function (global) {
    'use strict';

    const CFG = global.APP_CONFIG;
    const listeners = new Set();

    const state = {
        usd: CFG.rateEmergency,
        eur: null,
        effectiveDate: null,
        fetchedAt: null,
        stale: true,
        source: 'emergency',   // 'api' | 'cache' | 'emergency'
        loading: true,
        error: null,
    };

    // ── Utilidades de fecha ──────────────────────────────────────────────────
    function caracasDate(date = new Date()) {
        return new Intl.DateTimeFormat('en-CA', {
            timeZone: CFG.timezone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).format(date);
    }

    function shortDate(iso) {
        if (!iso) return '';
        const [y, m, d] = iso.split('-').map(Number);
        if (!y || !m || !d) return iso;
        return new Intl.DateTimeFormat('es-VE', { day: 'numeric', month: 'short' })
            .format(new Date(Date.UTC(y, m - 1, d, 12)));
    }

    // ── Almacenamiento ───────────────────────────────────────────────────────
    function readJSON(key) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    }

    function writeJSON(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            /* almacenamiento lleno o bloqueado: seguimos en memoria */
        }
    }

    function readHistory() {
        const h = readJSON(CFG.rateHistoryKey);
        return h && typeof h === 'object' ? h : {};
    }

    function rememberRate(usd, effectiveDate) {
        if (!usd || !effectiveDate) return;
        const history = readHistory();
        if (history[effectiveDate] === usd) return;
        history[effectiveDate] = usd;
        // Conservamos los últimos 60 días
        const keys = Object.keys(history).sort();
        while (keys.length > 60) delete history[keys.shift()];
        writeJSON(CFG.rateHistoryKey, history);
    }

    // ── Resolución de la tasa vigente ────────────────────────────────────────
    function resolve(payload) {
        const today = caracasDate();
        const usd = Number(payload.USD);
        const effectiveDate = payload.effective_date || payload.date || today;

        if (!isFinite(usd) || usd <= 0) throw new Error('Tasa inválida');

        rememberRate(usd, effectiveDate);

        // Si la fecha valor es futura, la vigente hoy es la última anterior.
        if (effectiveDate > today) {
            const history = readHistory();
            const past = Object.keys(history)
                .filter((d) => d <= today)
                .sort()
                .pop();
            if (past) {
                return {
                    usd: history[past],
                    eur: null,
                    effectiveDate: past,
                    pendingDate: effectiveDate,
                };
            }
        }

        return {
            usd,
            eur: Number(payload.EUR) || null,
            effectiveDate,
            pendingDate: null,
        };
    }

    // ── Notificación ─────────────────────────────────────────────────────────
    function emit() {
        listeners.forEach((fn) => {
            try { fn(getState()); } catch (e) { /* un suscriptor roto no frena a los demás */ }
        });
    }

    function getState() {
        return { ...state };
    }

    function subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
    }

    // ── Carga ────────────────────────────────────────────────────────────────
    function applyResolved(resolved, source, fetchedAt) {
        state.usd = resolved.usd;
        state.eur = resolved.eur;
        state.effectiveDate = resolved.effectiveDate;
        state.pendingDate = resolved.pendingDate || null;
        state.fetchedAt = fetchedAt;
        state.source = source;
        state.stale = source !== 'api';
        state.loading = false;
        state.error = null;
        emit();
    }

    function loadFromCache() {
        const cached = readJSON(CFG.rateCacheKey);
        if (!cached || !cached.usd) return false;
        const resolved = resolve({
            USD: cached.usd,
            EUR: cached.eur,
            effective_date: cached.effectiveDate,
        });
        applyResolved(resolved, 'cache', cached.fetchedAt || null);
        return true;
    }

    async function fetchRate() {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), CFG.rateTimeoutMs);

        try {
            const res = await fetch(CFG.rateEndpoint, {
                signal: controller.signal,
                cache: 'no-store',
                headers: { Accept: 'application/json' },
            });
            if (!res.ok) throw new Error('HTTP ' + res.status);

            const payload = await res.json();
            const resolved = resolve(payload);
            const fetchedAt = Date.now();

            writeJSON(CFG.rateCacheKey, {
                usd: payload.USD,
                eur: payload.EUR || null,
                effectiveDate: payload.effective_date || payload.date,
                fetchedAt,
            });

            applyResolved(resolved, 'api', fetchedAt);
            return true;
        } catch (err) {
            state.loading = false;
            state.error = err && err.name === 'AbortError' ? 'timeout' : 'network';
            if (state.source === 'emergency') state.stale = true;
            emit();
            return false;
        } finally {
            clearTimeout(timer);
        }
    }

    function isFresh() {
        return state.fetchedAt && Date.now() - state.fetchedAt < CFG.rateMaxAgeMs;
    }

    async function refresh(force = false) {
        if (!force && isFresh()) return true;
        return fetchRate();
    }

    function init() {
        const hadCache = loadFromCache();
        if (!hadCache) {
            state.loading = true;
            emit();
        }
        refresh().then(() => {
            state.loading = false;
            emit();
        });

        // Reintentos: al volver online y al volver a la pestaña
        global.addEventListener('online', () => refresh(true));
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && !isFresh()) refresh(true);
        });
    }

    // ── Formato ──────────────────────────────────────────────────────────────
    const bsFormatter = new Intl.NumberFormat('es-VE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    const usdFormatter = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

    function formatBs(amount) {
        return 'Bs ' + bsFormatter.format(amount || 0);
    }

    function formatUsd(amount) {
        return '$' + usdFormatter.format(amount || 0);
    }

    function toBs(usdAmount) {
        return (Number(usdAmount) || 0) * state.usd;
    }

    global.RateService = {
        init,
        refresh,
        subscribe,
        getState,
        formatBs,
        formatUsd,
        toBs,
        shortDate,
        caracasDate,
    };
})(window);
