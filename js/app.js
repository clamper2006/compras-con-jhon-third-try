// ─── App: render, filtros, modales y carrito ─────────────────────────────────

(function (global) {
    'use strict';

    const CFG = global.APP_CONFIG;
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    const CATEGORY_SLUG = {
        'Básicos': 'basicos',
        'Proteínas': 'proteinas',
        'Refrigerados': 'refrigerados',
        'Limpieza': 'limpieza',
        'Snacks': 'snacks',
    };

    const CATEGORIES = ['all', 'Básicos', 'Proteínas', 'Refrigerados', 'Limpieza', 'Snacks'];

    const state = {
        category: 'all',
        query: '',
        lastAdded: null,
    };

    // ── Helpers ──────────────────────────────────────────────────────────────
    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function slug(category) {
        return CATEGORY_SLUG[category] || 'basicos';
    }
    function monogram(name) {
        const words = String(name).replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
        if (!words.length) return '?';
        if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
        return (words[0][0] + words[1][0]).toUpperCase();
    }

    function debounce(fn, ms) {
        let t;
        return (...args) => {
            clearTimeout(t);
            t = setTimeout(() => fn(...args), ms);
        };
    }

    // ── Tasa: pill del header y hero ─────────────────────────────────────────
    function renderRate(rate) {
        const pill = $('#ratePill');
        const text = $('#rateText');
        const dot = $('#rateDot');
        const heroRate = $('#heroRateValue');
        const heroDate = $('#heroRateDate');
        const heroBadge = $('#heroRateBadge');

        if (!pill || !text) return;

        const value = rate.usd.toFixed(2).replace('.', ',');
        const date = rate.effectiveDate ? RateService.shortDate(rate.effectiveDate) : '—';

        text.textContent = `Bs ${value} · ${date}`;
        pill.dataset.state = rate.source === 'api' && !rate.stale ? 'live' : (rate.source === 'emergency' ? 'off' : 'stale');
        pill.setAttribute('aria-label', `Tasa BCV: ${value} bolívares por dólar, fecha valor ${date}`);

        if (dot) dot.dataset.state = pill.dataset.state;

        if (heroRate) heroRate.textContent = `Bs ${value}`;
        if (heroDate) heroDate.textContent = date;
        if (heroBadge) {
            heroBadge.textContent = rate.source === 'emergency'
                ? 'Sin conexión'
                : (rate.stale ? 'Última conocida' : 'Tasa oficial BCV');
            heroBadge.dataset.state = pill.dataset.state;
        }
    }

    // ── Grid de productos ────────────────────────────────────────────────────
    function getFiltered() {
        let list = products;
        if (state.category !== 'all') {
            list = list.filter((p) => p.category === state.category);
        }
        if (state.query.trim()) {
            const q = state.query.trim().toLowerCase();
            list = list.filter((p) =>
                p.name.toLowerCase().includes(q) ||
                p.description.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q)
            );
        }
        return list;
    }

    function cardTemplate(product) {
        const { usd } = calcPrice(product);
        const bs = RateService.toBs(usd);
        const cat = slug(product.category);
        const inCart = Cart.getItems().find((i) => i.id === product.id);
        const qty = inCart ? inCart.quantity : 0;

        return `
            <article class="card" data-id="${product.id}" data-category="${cat}">
                <div class="card-media" data-cat="${cat}">
                    ${product.emoji ? `<span class="card-emoji" aria-hidden="true">${escapeHtml(product.emoji)}</span>` : `<span class="card-mono" aria-hidden="true">${escapeHtml(product.mono || monogram(product.name))}</span>`}
                    ${qty ? `<span class="card-qty" aria-label="${qty} en el carrito">${qty}</span>` : ''}
                </div>
                <div class="card-body">
                    <h3 class="card-name">${escapeHtml(product.name)}</h3>
                    <p class="card-desc">${escapeHtml(product.description)}</p>
                    <div class="card-price">
                        <span class="price-usd">${RateService.formatUsd(usd)}</span>
                        <span class="price-bs" data-bs-for="${product.id}">${RateService.formatBs(bs)}</span>
                    </div>
                    <button class="add-btn" type="button" data-add="${product.id}" aria-label="Agregar ${escapeHtml(product.name)} al carrito">
                        <svg class="icon-plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
                        <svg class="icon-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
                    </button>
                </div>
            </article>
        `;
    }

    function renderProducts() {
        const grid = $('#productsGrid');
        const empty = $('#emptyState');
        const count = $('#resultCount');
        if (!grid) return;

        const list = getFiltered();
        grid.innerHTML = list.map(cardTemplate).join('');
        grid.classList.toggle('is-empty', list.length === 0);

        if (empty) empty.hidden = list.length !== 0;
        if (count) {
            count.textContent = list.length === 1
                ? '1 producto'
                : `${list.length} productos`;
        }

        observeReveals();
    }

    function refreshPrices() {
        // Actualiza los Bs de las cards sin re-renderizar todo
        $$('[data-bs-for]').forEach((el) => {
            const id = Number(el.dataset.bsFor);
            const product = getProductById(id);
            if (!product) return;
            const { usd } = calcPrice(product);
            el.textContent = RateService.formatBs(RateService.toBs(usd));
        });
        renderCart();
    }

    // ── Chips de categoría ───────────────────────────────────────────────────
    function renderChips() {
        const wrap = $('#chips');
        if (!wrap) return;
        wrap.innerHTML = CATEGORIES.map((cat) => {
            const label = cat === 'all' ? 'Todos' : cat;
            const active = state.category === cat;
            return `<button class="chip${active ? ' is-active' : ''}" type="button" role="tab" aria-selected="${active}" data-cat="${cat}">${label}</button>`;
        }).join('');
    }

    // ── Carrito (drawer) ─────────────────────────────────────────────────────
    function renderCart() {
        const list = $('#cartItems');
        const empty = $('#cartEmpty');
        const footer = $('#cartFooter');
        const badge = $('#cartBadge');
        const totalUsd = $('#cartTotalUsd');
        const totalBs = $('#cartTotalBs');
        const count = Cart.count();

        if (badge) {
            badge.textContent = count > 99 ? '99+' : String(count);
            badge.hidden = count === 0;
        }

        if (!list) return;

        const items = Cart.getItems();
        if (!items.length) {
            list.innerHTML = '';
            if (empty) empty.hidden = false;
            if (footer) footer.hidden = true;
            return;
        }

        if (empty) empty.hidden = true;
        if (footer) footer.hidden = false;

        list.innerHTML = items.map((item) => {
            const lineUsd = item.priceUSD * item.quantity;
            const lineBs = RateService.toBs(lineUsd);
            return `
                <li class="cart-item" data-id="${item.id}">
                    <div class="cart-item-media" data-cat="${slug(item.category)}">
                        ${(item.emoji || (getProductById(item.id) || {}).emoji) ? `<span class="cart-emoji" aria-hidden="true">${escapeHtml(item.emoji || getProductById(item.id).emoji)}</span>` : `<span aria-hidden="true">${escapeHtml(item.mono || monogram(item.name))}</span>`}
                    </div>
                    <div class="cart-item-info">
                        <p class="cart-item-name">${escapeHtml(item.name)}</p>
                        <p class="cart-item-price">${RateService.formatUsd(lineUsd)} <span>· ${RateService.formatBs(lineBs)}</span></p>
                        <div class="qty" role="group" aria-label="Cantidad de ${escapeHtml(item.name)}">
                            <button class="qty-btn" type="button" data-dec="${item.id}" aria-label="Quitar uno">−</button>
                            <span class="qty-value">${item.quantity}</span>
                            <button class="qty-btn" type="button" data-inc="${item.id}" aria-label="Agregar uno">+</button>
                        </div>
                    </div>
                    <button class="cart-item-remove" type="button" data-remove="${item.id}" aria-label="Eliminar ${escapeHtml(item.name)}">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
                    </button>
                </li>
            `;
        }).join('');

        if (totalUsd) totalUsd.textContent = RateService.formatUsd(Cart.totalUSD());
        if (totalBs) totalBs.textContent = RateService.formatBs(Cart.totalBS());
    }

    function openCart() {
        const drawer = $('#cartDrawer');
        const scrim = $('#scrim');
        if (!drawer) return;
        drawer.classList.add('is-open');
        drawer.setAttribute('aria-hidden', 'false');
        if (scrim) scrim.hidden = false;
        requestAnimationFrame(() => {
            if (scrim) scrim.classList.add('is-open');
        });
        document.body.classList.add('no-scroll');
        const closeBtn = $('.cart-close', drawer);
        if (closeBtn) closeBtn.focus();
    }

    function closeCart() {
        const drawer = $('#cartDrawer');
        const scrim = $('#scrim');
        if (!drawer) return;
        drawer.classList.remove('is-open');
        drawer.setAttribute('aria-hidden', 'true');
        if (scrim) {
            scrim.classList.remove('is-open');
            setTimeout(() => { scrim.hidden = true; }, 300);
        }
        document.body.classList.remove('no-scroll');
    }

    // ── Modales ──────────────────────────────────────────────────────────────
    let lastFocused = null;

    function openModal(id) {
        const modal = document.getElementById(id);
        if (!modal) return;
        lastFocused = document.activeElement;
        modal.hidden = false;
        requestAnimationFrame(() => modal.classList.add('is-open'));
        document.body.classList.add('no-scroll');
        const focusable = modal.querySelector('button, [href], input, select, textarea');
        if (focusable) focusable.focus();
    }

    function closeModal(modal) {
        if (!modal) return;
        modal.classList.remove('is-open');
        setTimeout(() => {
            modal.hidden = true;
            document.body.classList.remove('no-scroll');
            if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
        }, 260);
    }

    function closeAllModals() {
        $$('.modal.is-open').forEach(closeModal);
    }

    // ── Toast ────────────────────────────────────────────────────────────────
    let toastTimer = null;
    function toast(message) {
        const el = $('#toast');
        if (!el) return;
        el.textContent = message;
        el.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), 2200);
    }

    // ── Reveals ──────────────────────────────────────────────────────────────
    let revealObserver = null;

    function observeReveals() {
        const reduce = global.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce || !('IntersectionObserver' in global)) {
            $$('.card').forEach((el) => el.classList.add('is-visible'));
            return;
        }
        if (!revealObserver) {
            revealObserver = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-visible');
                        revealObserver.unobserve(entry.target);
                    }
                });
            }, { rootMargin: '0px 0px -40px 0px', threshold: 0.05 });
        }
        $$('.card:not(.is-visible)').forEach((el, i) => {
            el.style.setProperty('--reveal-delay', `${Math.min(i, 6) * 60}ms`);
            revealObserver.observe(el);
        });
    }

    // ── Eventos ──────────────────────────────────────────────────────────────
    function bindEvents() {
        // Chips
        const chips = $('#chips');
        if (chips) {
            chips.addEventListener('click', (e) => {
                const btn = e.target.closest('.chip');
                if (!btn) return;
                state.category = btn.dataset.cat;
                renderChips();
                renderProducts();
            });
        }

        // Buscador
        const search = $('#searchInput');
        if (search) {
            search.addEventListener('input', debounce((e) => {
                state.query = e.target.value;
                renderProducts();
            }, 120));
            const clear = $('#searchClear');
            if (clear) {
                clear.addEventListener('click', () => {
                    search.value = '';
                    state.query = '';
                    renderProducts();
                    search.focus();
                });
            }
        }

        // Grid: agregar al carrito (delegación)
        const grid = $('#productsGrid');
        if (grid) {
            grid.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-add]');
                if (!btn) return;
                const id = Number(btn.dataset.add);
                const product = getProductById(id);
                if (!product) return;
                Cart.add(product, 1);
                btn.classList.add('is-added');
                setTimeout(() => btn.classList.remove('is-added'), 900);
                toast(`${product.name} agregado`);
            });
        }

        // Carrito: abrir/cerrar
        const cartBtn = $('#cartBtn');
        if (cartBtn) cartBtn.addEventListener('click', openCart);
        const closeBtn = $('#cartClose');
        if (closeBtn) closeBtn.addEventListener('click', closeCart);
        const scrim = $('#scrim');
        if (scrim) scrim.addEventListener('click', closeCart);

        // Carrito: acciones
        const cartItems = $('#cartItems');
        if (cartItems) {
            cartItems.addEventListener('click', (e) => {
                const inc = e.target.closest('[data-inc]');
                const dec = e.target.closest('[data-dec]');
                const rem = e.target.closest('[data-remove]');
                if (inc) Cart.increment(Number(inc.dataset.inc), 1);
                if (dec) Cart.increment(Number(dec.dataset.dec), -1);
                if (rem) Cart.remove(Number(rem.dataset.remove));
            });
        }

        const checkout = $('#checkoutBtn');
        if (checkout) {
            checkout.addEventListener('click', () => {
                if (!Cart.count()) return;
                Cart.checkout();
            });
        }

        const clearBtn = $('#clearCartBtn');
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                if (!Cart.count()) return;
                Cart.clear();
                toast('Carrito vacío');
            });
        }

        // Modales
        document.addEventListener('click', (e) => {
            const opener = e.target.closest('[data-modal]');
            if (opener) {
                e.preventDefault();
                openModal(opener.dataset.modal);
                return;
            }
            const closer = e.target.closest('[data-close-modal]');
            if (closer) {
                closeModal(closer.closest('.modal'));
                return;
            }
            if (e.target.classList && e.target.classList.contains('modal')) {
                closeModal(e.target);
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                closeAllModals();
                closeCart();
            }
        });

        // Bottom nav
        $$('.bottom-nav a').forEach((link) => {
            link.addEventListener('click', (e) => {
                const href = link.getAttribute('href');
                if (href === '#cart') {
                    e.preventDefault();
                    openCart();
                }
            });
        });

        // Tutorial: se muestra una vez
        const tutorialSeen = localStorage.getItem(CFG.tutorialKey);
        if (!tutorialSeen) {
            setTimeout(() => {
                openModal('tutorialModal');
                try { localStorage.setItem(CFG.tutorialKey, '1'); } catch (err) { /* noop */ }
            }, 900);
        }
    }

    // ── Arranque ─────────────────────────────────────────────────────────────
    function init() {
        renderChips();
        renderProducts();
        renderCart();
        bindEvents();

        RateService.subscribe((rate) => {
            renderRate(rate);
            refreshPrices();
        });

        Cart.subscribe(() => {
            renderCart();
            renderProducts();
        });

        RateService.init();
        renderRate(RateService.getState());

        if ('serviceWorker' in navigator) {
            const hadController = !!navigator.serviceWorker.controller;
            let reloading = false;
            navigator.serviceWorker.addEventListener('controllerchange', () => {
                if (!hadController || reloading) return;
                reloading = true;
                window.location.reload();
            });
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' })
                    .then((reg) => reg.update().catch(() => {}))
                    .catch(() => {});
            });
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    global.App = { openCart, closeCart, openModal, closeModal, toast };
})(window);
