// ─── App principal ────────────────────────────────────────────────────────────

class App {
    constructor() {
        this.currentCategory = 'all';
        this._logoClicks = 0;
        this._logoTimer  = null;
        this.init();
    }

    init() {
        this.renderProducts();
        this.setupEventListeners();
        cart.updateUI();
        this.checkInstallPrompt();
        this.fetchBCVRate();
    }

    // ── Obtener tasa BCV desde API y actualizar banner ───────────────────────
    async fetchBCVRate() {
        try {
            const res  = await fetch('https://bcv-api.rafnixg.dev/rates/');
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();

            // La API devuelve { rates: { USD: number } } o { USD: number }
            const raw = data?.rates?.USD ?? data?.USD ?? null;
            if (!raw || isNaN(parseFloat(raw))) throw new Error('Tasa USD no encontrada en la respuesta');

            setExchangeRate(raw);
            this.showExchangeRateBanner();
        } catch (err) {
            console.warn('⚠️ No se pudo obtener la tasa BCV; usando valor guardado.', err);
            this.showExchangeRateBanner();
        }
    }

    // ── Mostrar tasa activa en el banner ─────────────────────────────────────
    showExchangeRateBanner() {
        const el = document.getElementById('rateBanner');
        if (el) el.textContent = `Tasa oficial BCV del día: 1 USD = ${getExchangeRate().toFixed(2)} Bs`;
    }

    // ── Renderizar grid de productos ─────────────────────────────────────────
    renderProducts(category = 'all') {
        const grid = document.getElementById('productsGrid');
        const list = getProductsByCategory(category);

        if (list.length === 0) {
            grid.innerHTML = `
                <div style="grid-column:1/-1;text-align:center;padding:3rem;color:white;">
                    <p style="font-size:1.5rem;margin-bottom:.5rem;">😕 No hay productos</p>
                    <p>No se encontraron productos en esta categoría</p>
                </div>`;
            return;
        }

        grid.innerHTML = list.map(p => {
            const { usd, bs } = calcPrice(p);
            return `
            <div class="product-card" data-id="${p.id}">
                <div class="product-image">${p.image}</div>
                <div class="product-info">
                    <div class="product-category">${p.category}</div>
                    <h3 class="product-name">${p.name}</h3>
                    <p class="product-description">${p.description}</p>
                    <div class="product-footer">
                        <div class="price-block">
                            <span class="product-price">$${usd.toFixed(2)}</span>
                            <span class="product-price-bs">Bs ${bs.toFixed(2)}</span>
                        </div>
                        <button class="btn-add-to-cart" onclick="app.addToCart(${p.id})">
                            <svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M12 5v14M5 12h14"/>
                            </svg>
                            Agregar
                        </button>
                    </div>
                </div>
            </div>`;
        }).join('');
    }

    // ── Agregar al carrito ───────────────────────────────────────────────────
    addToCart(productId) {
        const product = getProductById(productId);
        if (product) {
            const { usd, bs } = calcPrice(product);
            cart.addItem({ ...product, price: usd, priceBS: bs });
        }
    }

    // ── Event listeners ──────────────────────────────────────────────────────
    setupEventListeners() {
        // Categorías
        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentCategory = e.target.getAttribute('data-category');
                this.renderProducts(this.currentCategory);
            });
        });

        // Carrito
        const cartSidebar = document.getElementById('cartSidebar');
        const overlay     = document.getElementById('overlay');
        const openCart    = () => { cartSidebar.classList.add('active'); overlay.classList.add('active'); document.body.style.overflow = 'hidden'; };
        const closeCart   = () => { cartSidebar.classList.remove('active'); overlay.classList.remove('active'); document.body.style.overflow = ''; };

        document.getElementById('cartBtn').addEventListener('click', openCart);
        document.getElementById('bottomCartBtn').addEventListener('click', openCart);
        document.getElementById('closeCartBtn').addEventListener('click', closeCart);
        overlay.addEventListener('click', closeCart);
        document.getElementById('checkoutBtn').addEventListener('click', () => cart.sendOrder());
        document.addEventListener('keydown', e => { if (e.key === 'Escape') closeCart(); });

        // Triple-click en logo → panel admin
        const logo = document.querySelector('.logo');
        if (logo) {
            logo.addEventListener('click', () => {
                this._logoClicks++;
                clearTimeout(this._logoTimer);
                this._logoTimer = setTimeout(() => { this._logoClicks = 0; }, 600);
                if (this._logoClicks >= 3) {
                    this._logoClicks = 0;
                    this.openAdminPanel();
                }
            });
        }

        // Panel admin – guardar cambios
        document.getElementById('adminSaveBtn')?.addEventListener('click', () => this.saveAdminChanges());
        document.getElementById('adminCancelBtn')?.addEventListener('click', () => this.closeAdminPanel());
        document.getElementById('adminMarginReset')?.addEventListener('click', () => {
            document.getElementById('adminMarginInput').value = '';
        });
    }

    // ── Panel Admin ──────────────────────────────────────────────────────────
    openAdminPanel() {
        const panel = document.getElementById('adminPanel');
        if (!panel) return;
        document.getElementById('adminRateInput').value = getExchangeRate();
        const mo = getGlobalMarginOverride();
        document.getElementById('adminMarginInput').value = mo !== null ? (mo * 100).toFixed(0) : '';
        panel.classList.add('active');
        document.getElementById('overlay').classList.add('active');
    }

    closeAdminPanel() {
        document.getElementById('adminPanel')?.classList.remove('active');
        const anyActive = document.getElementById('cartSidebar').classList.contains('active');
        if (!anyActive) document.getElementById('overlay').classList.remove('active');
    }

    saveAdminChanges() {
        const rateVal   = document.getElementById('adminRateInput').value;
        const marginVal = document.getElementById('adminMarginInput').value;

        let msg = [];
        if (rateVal && setExchangeRate(rateVal))        msg.push(`✅ Tasa → ${parseFloat(rateVal).toFixed(2)} Bs`);
        if (marginVal !== '') {
            if (setGlobalMarginOverride(parseFloat(marginVal) / 100)) msg.push(`✅ Margen → ${marginVal}%`);
        } else {
            clearGlobalMarginOverride();
            msg.push('✅ Márgenes por categoría restaurados');
        }

        this.closeAdminPanel();
        this.renderProducts(this.currentCategory);
        this.showExchangeRateBanner();
        cart.showToast(msg.join(' | ') || '✅ Cambios guardados');
        cart.updateUI();
    }

    // ── PWA install ──────────────────────────────────────────────────────────
    checkInstallPrompt() {
        let deferredPrompt;
        window.addEventListener('beforeinstallprompt', e => {
            e.preventDefault();
            deferredPrompt = e;
            this.showInstallButton(deferredPrompt);
        });
        window.addEventListener('appinstalled', () => {
            cart.showToast('✅ App instalada correctamente');
        });
    }

    showInstallButton(deferredPrompt) {
        if (localStorage.getItem('install-prompt-shown')) return;
        setTimeout(() => {
            if (confirm('¿Deseas instalar "Compras con Jhon" en tu dispositivo?')) {
                deferredPrompt?.prompt();
                deferredPrompt?.userChoice.then(() => {
                    localStorage.setItem('install-prompt-shown', 'true');
                });
            } else {
                localStorage.setItem('install-prompt-shown', 'true');
            }
        }, 3000);
    }
}

// ─── Tutorial de primer uso ────────────────────────────────────────────────────

class Tutorial {
    constructor() {
        this.currentStep = 1;
        this.overlay = document.getElementById('tutorialOverlay');
        if (!this.overlay) return;

        // Mostrar solo si no se ha completado
        if (localStorage.getItem('ccj_tutorial_done')) {
            this.overlay.classList.add('tut-hidden');
            return;
        }

        this._bindEvents();
        document.body.style.overflow = 'hidden';
    }

    _bindEvents() {
        document.getElementById('tutNext1')?.addEventListener('click',   () => this._step1Next());
        document.getElementById('tutBack2')?.addEventListener('click',   () => this._goTo(1));
        document.getElementById('tutNext2')?.addEventListener('click',   () => this._goTo(3));
        document.getElementById('tutBack3')?.addEventListener('click',   () => this._goTo(2));
        document.getElementById('tutFinish')?.addEventListener('click',  () => this.finish());
    }

    // ── Validar y avanzar desde el paso 1 ──────────────────────────────────────
    _step1Next() {
        const name  = document.getElementById('tutName').value.trim();
        const phone = document.getElementById('tutPhone').value.trim();
        const email = document.getElementById('tutEmail').value.trim();

        if (!name || !phone || !email) {
            cart.showToast('⚠️ Por favor, completa todos los campos.');
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            cart.showToast('⚠️ Ingresa un correo electrónico válido.');
            return;
        }

        localStorage.setItem('ccj_user_data', JSON.stringify({ name, phone, email }));
        this._goTo(2);
    }

    // ── Navegar a un paso ───────────────────────────────────────────────────────
    _goTo(step) {
        // Ocultar paso actual
        document.getElementById(`tutStep${this.currentStep}`)?.classList.remove('active');
        document.getElementById(`tutDot${this.currentStep}`)?.classList.remove('active');

        // Mostrar paso destino
        this.currentStep = step;
        document.getElementById(`tutStep${step}`)?.classList.add('active');
        document.getElementById(`tutDot${step}`)?.classList.add('active');

        // Scroll al inicio del modal
        this.overlay.querySelector('.tut-modal')?.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // ── Finalizar tutorial ──────────────────────────────────────────────────────
    finish() {
        localStorage.setItem('ccj_tutorial_done', 'true');
        this.overlay.style.animation = 'none';
        this.overlay.style.opacity   = '0';
        this.overlay.style.transition = 'opacity .3s ease';

        setTimeout(() => {
            this.overlay.classList.add('tut-hidden');
            document.body.style.overflow = '';

            // Saludo personalizado si guardó nombre
            try {
                const userData = JSON.parse(localStorage.getItem('ccj_user_data') || '{}');
                if (userData.name) {
                    cart.showToast(`¡Bienvenido, ${userData.name}! 🛒`);
                }
            } catch (_) { /* silenciar errores de parse */ }
        }, 300);
    }
}

// ── Bootstrap ─────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
    window.tutorial = new Tutorial();
});

if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./service-worker.js')
        .then(r => console.log('✅ SW registrado:', r.scope))
        .catch(e => console.log('❌ SW error:', e));
}
