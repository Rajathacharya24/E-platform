(function () {
    'use strict';

    const $ = (selector, root = document) => root.querySelector(selector);
    const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
    const money = (value) => usd.format(Number(value || 0));

    const IMG_FALLBACK = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480">' +
        '<rect width="100%" height="100%" fill="#eef2f7"/>' +
        '<text x="50%" y="50%" font-family="sans-serif" font-size="26" fill="#9aa7b8" ' +
        'text-anchor="middle" dominant-baseline="middle">No image</text></svg>'
    );

    const ORDER_STATUSES = ['PLACED', 'SHIPPED', 'DELIVERED', 'CANCELLED'];

    const state = {
        user: null,
        view: 'shop',
        products: [],
        adminProducts: [],
        categories: [],
        cart: { items: [], itemCount: 0, total: 0 },
        search: '',
        category: null,
        editingProductId: null
    };

    /* ------------------------------------------------------------------ */
    /* Helpers                                                             */
    /* ------------------------------------------------------------------ */

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function imgSrc(product) {
        const url = product && product.imageUrl ? String(product.imageUrl).trim() : '';
        return url || IMG_FALLBACK;
    }

    function imageTag(product, alt, className) {
        const cls = className ? ` class="${className}"` : '';
        return `<img${cls} src="${escapeHtml(imgSrc(product))}" alt="${escapeHtml(alt)}" loading="lazy" ` +
            `onerror="this.onerror=null;this.src='${IMG_FALLBACK}'">`;
    }

    function titleCase(value) {
        const text = String(value || '').toLowerCase();
        return text.charAt(0).toUpperCase() + text.slice(1);
    }

    function formatDate(iso) {
        const date = new Date(iso);
        if (Number.isNaN(date.getTime())) return '';
        const day = date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
        const time = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
        return `${day} · ${time}`;
    }

    function isAdmin() {
        return !!state.user && state.user.role === 'ADMIN';
    }

    async function api(path, options = {}) {
        const { method = 'GET', body } = options;
        const response = await fetch(path, {
            method,
            credentials: 'same-origin',
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined
        });

        if (response.status === 204) return null;

        const text = await response.text();
        let data = null;
        if (text) {
            try { data = JSON.parse(text); } catch (_) { data = null; }
        }

        if (!response.ok) {
            const message = (data && data.message) || `Request failed (${response.status})`;
            const error = new Error(message);
            error.status = response.status;
            throw error;
        }
        return data;
    }

    async function guard(fn) {
        try {
            await fn();
        } catch (error) {
            toast(error && error.message ? error.message : 'Something went wrong', 'error');
        }
    }

    let toastTimer;
    function toast(message, type = 'success') {
        const el = $('#toast');
        el.textContent = message;
        el.className = `toast ${type}`;
        el.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            el.hidden = true;
        }, 3200);
    }

    /* ------------------------------------------------------------------ */
    /* Auth                                                               */
    /* ------------------------------------------------------------------ */

    async function refreshAuth() {
        try {
            state.user = await api('/api/auth/me');
        } catch (_) {
            state.user = null;
        }
        renderAuthArea();
    }

    function renderAuthArea() {
        const area = $('#authArea');
        if (state.user) {
            const initial = (state.user.name || state.user.email || '?').trim().charAt(0).toUpperCase();
            area.innerHTML = `
                <div class="user-chip">
                    <span class="user-avatar">${escapeHtml(initial)}</span>
                    <span class="user-name">${escapeHtml(state.user.name)}</span>
                    <button class="btn btn-ghost btn-sm" id="logoutBtn" type="button">Sign out</button>
                </div>`;
        } else {
            area.innerHTML = '<button class="btn btn-primary btn-sm" id="signInBtn" type="button">Sign in</button>';
        }
        $('#adminNav').hidden = !isAdmin();
    }

    function openAuth(tab = 'login') {
        switchAuthTab(tab);
        $('#authModal').hidden = false;
        document.body.style.overflow = 'hidden';
    }

    function closeAuth() {
        $('#authModal').hidden = true;
        document.body.style.overflow = '';
    }

    function switchAuthTab(tab) {
        $$('.tab[data-auth-tab]').forEach((el) => {
            el.classList.toggle('is-active', el.dataset.authTab === tab);
        });
        const isLogin = tab === 'login';
        $('#loginForm').hidden = !isLogin;
        $('#registerForm').hidden = isLogin;
        $('#authTitle').textContent = isLogin ? 'Welcome back' : 'Create your account';
        $('#authSubtitle').textContent = isLogin
            ? 'Sign in to keep shopping.'
            : 'Join NovaCart in just a few seconds.';
    }

    async function afterAuth(user) {
        state.user = user;
        renderAuthArea();
        closeAuth();
        $('#loginForm').reset();
        $('#registerForm').reset();

        if (state.user) {
            await guard(loadCart);
        }

        toast(`Welcome, ${user.name.split(' ')[0]}!`);

        if (state.view === 'orders') await guard(loadOrders);
        if (state.view === 'admin') await guard(enterAdmin);
    }

    async function logout() {
        await api('/api/auth/logout', { method: 'POST' });
        state.user = null;
        state.cart = { items: [], itemCount: 0, total: 0 };
        renderAuthArea();
        renderCart();
        closeCart();
        toast('Signed out');
        if (state.view === 'admin') showView('shop');
    }

    /* ------------------------------------------------------------------ */
    /* Products                                                           */
    /* ------------------------------------------------------------------ */

    async function loadProducts() {
        const params = new URLSearchParams();
        if (state.search) params.set('search', state.search);
        if (state.category) params.set('category', state.category);
        const qs = params.toString();
        state.products = await api('/api/products' + (qs ? '?' + qs : ''));
        renderProducts();
    }

    async function loadCategories() {
        state.categories = await api('/api/products/categories');
        renderCategories();
    }

    function renderCategories() {
        const chips = ['All', ...state.categories];
        $('#categoryChips').innerHTML = chips.map((category) => {
            const isAll = category === 'All';
            const active = isAll ? !state.category : state.category === category;
            const value = isAll ? '' : category;
            return `<button type="button" class="chip ${active ? 'is-active' : ''}" ` +
                `data-category="${escapeHtml(value)}">${escapeHtml(category)}</button>`;
        }).join('');
    }

    function renderProducts() {
        const grid = $('#productGrid');
        const empty = $('#emptyProducts');

        if (!state.products.length) {
            grid.innerHTML = '';
            empty.hidden = false;
            return;
        }

        empty.hidden = true;
        grid.innerHTML = state.products.map(productCard).join('');
    }

    function productCard(product) {
        const out = product.stock < 1;
        let flag = '';
        if (out) {
            flag = '<span class="stock-flag out">Sold out</span>';
        } else if (product.stock <= 5) {
            flag = `<span class="stock-flag">Only ${product.stock} left</span>`;
        }

        return `
            <article class="product-card" data-product-id="${product.id}" tabindex="0" role="button"
                     aria-label="${escapeHtml(product.name)}">
                <div class="product-media">
                    ${imageTag(product, product.name)}
                    ${flag}
                </div>
                <div class="product-body">
                    <span class="product-category">${escapeHtml(product.category)}</span>
                    <h3 class="product-name">${escapeHtml(product.name)}</h3>
                    <div class="product-foot">
                        <span class="product-price">${money(product.price)}</span>
                        <button type="button" class="btn btn-primary btn-sm card-add"
                                data-add="${product.id}" ${out ? 'disabled' : ''}>Add</button>
                    </div>
                </div>
            </article>`;
    }

    async function openProductModal(id) {
        let product = state.products.find((item) => item.id === id);
        if (!product) {
            product = await api(`/api/products/${id}`);
        }
        const out = product.stock < 1;
        const stockClass = out ? 'out' : product.stock <= 5 ? 'low' : '';
        const stockLabel = out ? 'Out of stock' : `${product.stock} in stock`;

        $('#productModalBody').innerHTML = `
            <div class="product-detail">
                <div class="product-detail-media">
                    ${imageTag(product, product.name)}
                </div>
                <div class="product-detail-info">
                    <span class="product-category">${escapeHtml(product.category)}</span>
                    <h2>${escapeHtml(product.name)}</h2>
                    <p class="product-detail-desc">${escapeHtml(product.description || 'No description available.')}</p>
                    <div class="product-detail-meta">
                        <span class="product-price">${money(product.price)}</span>
                        <span class="stock-pill ${stockClass}">${escapeHtml(stockLabel)}</span>
                    </div>
                    <button type="button" class="btn btn-primary btn-block" data-add="${product.id}"
                            ${out ? 'disabled' : ''}>${out ? 'Out of stock' : 'Add to cart'}</button>
                </div>
            </div>`;
        $('#productModal').hidden = false;
        document.body.style.overflow = 'hidden';
    }

    function closeProductModal() {
        $('#productModal').hidden = true;
        document.body.style.overflow = '';
    }

    async function handleAdd(productId, closeAfter) {
        if (!state.user) {
            openAuth('login');
            return;
        }
        try {
            await api('/api/cart', { method: 'POST', body: { productId, quantity: 1 } });
            await loadCart();
            toast('Added to cart');
            if (closeAfter) closeProductModal();
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    /* ------------------------------------------------------------------ */
    /* Cart                                                               */
    /* ------------------------------------------------------------------ */

    function openCart() {
        if (!state.user) {
            openAuth('login');
            return;
        }
        guard(loadCart);
        $('#cartOverlay').hidden = false;
        $('#cartDrawer').hidden = false;
        document.body.style.overflow = 'hidden';
    }

    function closeCart() {
        $('#cartOverlay').hidden = true;
        $('#cartDrawer').hidden = true;
        document.body.style.overflow = '';
    }

    async function loadCart() {
        if (!state.user) {
            state.cart = { items: [], itemCount: 0, total: 0 };
            renderCart();
            return;
        }
        state.cart = await api('/api/cart');
        renderCart();
    }

    function renderCart() {
        const cart = state.cart || { items: [], itemCount: 0, total: 0 };
        const badge = $('#cartBadge');
        badge.textContent = cart.itemCount;
        badge.hidden = cart.itemCount < 1;

        $('#cartTotal').textContent = money(cart.total);

        const itemsEl = $('#cartItems');
        const emptyEl = $('#emptyCart');

        if (!cart.items.length) {
            itemsEl.innerHTML = '';
            emptyEl.hidden = false;
            return;
        }

        emptyEl.hidden = true;
        itemsEl.innerHTML = cart.items.map(cartItemHtml).join('');
    }

    function cartItemHtml(item) {
        const product = item.product;
        return `
            <div class="cart-item">
                ${imageTag(product, product.name, 'cart-thumb')}
                <div class="cart-item-info">
                    <div class="cart-item-top">
                        <span class="cart-item-name">${escapeHtml(product.name)}</span>
                        <button type="button" class="icon-btn cart-remove" data-remove="${item.id}"
                                aria-label="Remove item">&times;</button>
                    </div>
                    <div class="cart-item-bottom">
                        <div class="qty-control">
                            <button type="button" data-qty="${item.id}" data-delta="-1" aria-label="Decrease">&minus;</button>
                            <span>${item.quantity}</span>
                            <button type="button" data-qty="${item.id}" data-delta="1" aria-label="Increase">+</button>
                        </div>
                        <span class="cart-line-total">${money(item.lineTotal)}</span>
                    </div>
                </div>
            </div>`;
    }

    async function handleQuantity(itemId, delta) {
        const item = state.cart.items.find((entry) => entry.id === itemId);
        if (!item) return;
        const next = item.quantity + delta;
        try {
            if (next < 1) {
                await api(`/api/cart/${itemId}`, { method: 'DELETE' });
            } else {
                await api(`/api/cart/${itemId}`, { method: 'PUT', body: { quantity: next } });
            }
            await loadCart();
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    async function handleRemove(itemId) {
        try {
            await api(`/api/cart/${itemId}`, { method: 'DELETE' });
            await loadCart();
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    async function checkout() {
        if (!state.user) {
            openAuth('login');
            return;
        }
        if (!state.cart || state.cart.itemCount === 0) {
            toast('Your cart is empty', 'error');
            return;
        }
        try {
            await api('/api/orders', { method: 'POST' });
            await loadCart();
            await loadProducts();
            if (isAdmin()) await loadAdminProducts();
            closeCart();
            toast('Order placed — thank you!');
            showView('orders');
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    /* ------------------------------------------------------------------ */
    /* Orders                                                             */
    /* ------------------------------------------------------------------ */

    async function loadOrders() {
        if (!state.user) {
            state.orders = [];
            renderOrders();
            return;
        }
        state.orders = await api('/api/orders');
        renderOrders();
    }

    function renderOrders() {
        const list = $('#ordersList');
        const empty = $('#emptyOrders');
        const orders = state.orders || [];

        if (!orders.length) {
            list.innerHTML = '';
            empty.hidden = false;
            return;
        }

        empty.hidden = true;
        list.innerHTML = orders.map(orderCard).join('');
    }

    function orderCard(order) {
        const items = order.items.map((item) => `
            <li class="order-item">
                <span>${escapeHtml(item.productName)}<span class="qty">× ${item.quantity}</span></span>
                <span>${money(Number(item.price) * item.quantity)}</span>
            </li>`).join('');

        return `
            <article class="order-card">
                <div class="order-head">
                    <div>
                        <span class="order-id">Order #${order.id}</span>
                        <span class="order-date">${escapeHtml(formatDate(order.createdAt))}</span>
                    </div>
                    <span class="status-badge status-${order.status.toLowerCase()}">${escapeHtml(titleCase(order.status))}</span>
                </div>
                <ul class="order-items">${items}</ul>
                <div class="order-foot">
                    <span>Total</span>
                    <strong>${money(order.total)}</strong>
                </div>
            </article>`;
    }

    /* ------------------------------------------------------------------ */
    /* Admin                                                              */
    /* ------------------------------------------------------------------ */

    async function enterAdmin() {
        const admin = isAdmin();
        $('#adminDenied').hidden = admin;
        $('#adminContent').hidden = !admin;
        if (!admin) return;

        await loadAdminProducts();
        await loadAdminOrders();
    }

    async function loadAdminProducts() {
        state.adminProducts = await api('/api/products');
        renderAdminProducts();
    }

    function renderAdminProducts() {
        const products = state.adminProducts || [];
        $('#adminProductCount').textContent = `${products.length} product${products.length === 1 ? '' : 's'}`;

        const rows = $('#adminProductRows');
        if (!products.length) {
            rows.innerHTML = '<tr><td colspan="4" class="muted">No products yet.</td></tr>';
            return;
        }

        rows.innerHTML = products.map((product) => `
            <tr>
                <td>
                    <div class="row-product">
                        ${imageTag(product, product.name)}
                        <span>${escapeHtml(product.name)}</span>
                    </div>
                </td>
                <td>${money(product.price)}</td>
                <td>${product.stock}</td>
                <td>
                    <div class="row-actions">
                        <button type="button" class="btn btn-ghost btn-sm" data-edit="${product.id}">Edit</button>
                        <button type="button" class="btn btn-danger btn-sm" data-del="${product.id}">Delete</button>
                    </div>
                </td>
            </tr>`).join('');
    }

    function startEditProduct(id) {
        const product = (state.adminProducts || []).find((item) => item.id === id);
        if (!product) return;
        state.editingProductId = id;
        $('#productFormTitle').textContent = 'Edit product';
        $('#productSubmitBtn').textContent = 'Save changes';
        $('#pName').value = product.name || '';
        $('#pCategory').value = product.category || '';
        $('#pPrice').value = product.price;
        $('#pStock').value = product.stock;
        $('#pImage').value = product.imageUrl || '';
        $('#pDescription').value = product.description || '';
        $('#productForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('#pName').focus();
    }

    function resetProductForm() {
        state.editingProductId = null;
        $('#productForm').reset();
        $('#productFormTitle').textContent = 'Add product';
        $('#productSubmitBtn').textContent = 'Add product';
    }

    async function saveProduct(event) {
        event.preventDefault();
        const payload = {
            name: $('#pName').value.trim(),
            category: $('#pCategory').value.trim(),
            price: Number($('#pPrice').value),
            stock: Number($('#pStock').value),
            imageUrl: $('#pImage').value.trim() || null,
            description: $('#pDescription').value.trim() || null
        };

        try {
            if (state.editingProductId) {
                await api(`/api/products/${state.editingProductId}`, { method: 'PUT', body: payload });
                toast('Product updated');
            } else {
                await api('/api/products', { method: 'POST', body: payload });
                toast('Product added');
            }
            resetProductForm();
            await loadProducts();
            await loadAdminProducts();
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    async function deleteProduct(id) {
        const product = (state.adminProducts || []).find((item) => item.id === id);
        const name = product ? product.name : 'this product';
        if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
        try {
            await api(`/api/products/${id}`, { method: 'DELETE' });
            toast('Product deleted');
            if (state.editingProductId === id) resetProductForm();
            await loadProducts();
            await loadAdminProducts();
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    async function loadAdminOrders() {
        state.adminOrders = await api('/api/orders');
        renderAdminOrders();
    }

    function renderAdminOrders() {
        const orders = state.adminOrders || [];
        const rows = $('#adminOrderRows');

        if (!orders.length) {
            rows.innerHTML = '<tr><td colspan="5" class="muted">No orders yet.</td></tr>';
            return;
        }

        rows.innerHTML = orders.map((order) => {
            const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
            const options = ORDER_STATUSES.map((status) =>
                `<option value="${status}" ${status === order.status ? 'selected' : ''}>${titleCase(status)}</option>`
            ).join('');

            return `
                <tr>
                    <td>#${order.id}</td>
                    <td class="customer-cell">
                        ${escapeHtml(order.customerName)}
                        <small>${escapeHtml(order.customerEmail)}</small>
                    </td>
                    <td>${count}</td>
                    <td>${money(order.total)}</td>
                    <td>
                        <select class="status-select" data-order-id="${order.id}" aria-label="Order status">
                            ${options}
                        </select>
                    </td>
                </tr>`;
        }).join('');
    }

    async function updateOrderStatus(orderId, status) {
        try {
            await api(`/api/orders/${orderId}/status`, { method: 'PUT', body: { status } });
            toast('Order updated');
            await loadAdminOrders();
        } catch (error) {
            toast(error.message, 'error');
            await loadAdminOrders();
        }
    }

    /* ------------------------------------------------------------------ */
    /* Views                                                              */
    /* ------------------------------------------------------------------ */

    function showView(view) {
        state.view = view;
        $('#shopView').hidden = view !== 'shop';
        $('#ordersView').hidden = view !== 'orders';
        $('#adminView').hidden = view !== 'admin';

        $$('.nav-link[data-view]').forEach((button) => {
            button.classList.toggle('is-active', button.dataset.view === view);
        });

        window.scrollTo({ top: 0, behavior: 'smooth' });

        if (view === 'orders') guard(loadOrders);
        if (view === 'admin') guard(enterAdmin);
    }

    /* ------------------------------------------------------------------ */
    /* Events                                                             */
    /* ------------------------------------------------------------------ */

    function bindEvents() {
        $$('.nav-link[data-view], .brand[data-view]').forEach((el) => {
            el.addEventListener('click', (event) => {
                event.preventDefault();
                showView(el.dataset.view);
            });
        });

        $('#heroShopBtn').addEventListener('click', () => {
            showView('shop');
            $('#productGrid').scrollIntoView({ behavior: 'smooth', block: 'start' });
        });

        let searchTimer;
        $('#searchInput').addEventListener('input', (event) => {
            const value = event.target.value;
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => {
                state.search = value.trim();
                if (state.view !== 'shop') showView('shop');
                guard(loadProducts);
            }, 250);
        });

        $('#categoryChips').addEventListener('click', (event) => {
            const chip = event.target.closest('[data-category]');
            if (!chip) return;
            state.category = chip.dataset.category || null;
            renderCategories();
            guard(loadProducts);
        });

        $('#productGrid').addEventListener('click', (event) => {
            const addBtn = event.target.closest('[data-add]');
            if (addBtn) {
                event.stopPropagation();
                handleAdd(Number(addBtn.dataset.add), false);
                return;
            }
            const card = event.target.closest('[data-product-id]');
            if (card) guard(() => openProductModal(Number(card.dataset.productId)));
        });

        $('#productGrid').addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            const card = event.target.closest('[data-product-id]');
            if (!card) return;
            event.preventDefault();
            guard(() => openProductModal(Number(card.dataset.productId)));
        });

        $('#productModalBody').addEventListener('click', (event) => {
            const addBtn = event.target.closest('[data-add]');
            if (addBtn) handleAdd(Number(addBtn.dataset.add), true);
        });

        $('#cartButton').addEventListener('click', openCart);
        $('#closeCartBtn').addEventListener('click', closeCart);
        $('#cartOverlay').addEventListener('click', closeCart);
        $('#checkoutBtn').addEventListener('click', () => guard(checkout));

        $('#cartItems').addEventListener('click', (event) => {
            const qtyBtn = event.target.closest('[data-qty]');
            if (qtyBtn) {
                handleQuantity(Number(qtyBtn.dataset.qty), Number(qtyBtn.dataset.delta));
                return;
            }
            const removeBtn = event.target.closest('[data-remove]');
            if (removeBtn) handleRemove(Number(removeBtn.dataset.remove));
        });

        $('#authArea').addEventListener('click', (event) => {
            if (event.target.closest('#logoutBtn')) {
                guard(logout);
                return;
            }
            if (event.target.closest('#signInBtn')) openAuth('login');
        });

        $$('.tab[data-auth-tab]').forEach((tab) => {
            tab.addEventListener('click', () => switchAuthTab(tab.dataset.authTab));
        });

        $('#closeAuthBtn').addEventListener('click', closeAuth);
        $('#authModal').addEventListener('click', (event) => {
            if (event.target === $('#authModal')) closeAuth();
        });

        $('#loginForm').addEventListener('submit', (event) => {
            event.preventDefault();
            guard(async () => {
                const user = await api('/api/auth/login', {
                    method: 'POST',
                    body: {
                        email: $('#loginEmail').value.trim(),
                        password: $('#loginPassword').value
                    }
                });
                await afterAuth(user);
            });
        });

        $('#registerForm').addEventListener('submit', (event) => {
            event.preventDefault();
            guard(async () => {
                const user = await api('/api/auth/register', {
                    method: 'POST',
                    body: {
                        name: $('#registerName').value.trim(),
                        email: $('#registerEmail').value.trim(),
                        password: $('#registerPassword').value
                    }
                });
                await afterAuth(user);
            });
        });

        $('#closeProductBtn').addEventListener('click', closeProductModal);
        $('#productModal').addEventListener('click', (event) => {
            if (event.target === $('#productModal')) closeProductModal();
        });

        $('#refreshOrdersBtn').addEventListener('click', () => guard(loadOrders));
        $('#refreshAdminOrdersBtn').addEventListener('click', () => guard(loadAdminOrders));

        $('#productForm').addEventListener('submit', saveProduct);
        $('#resetProductFormBtn').addEventListener('click', resetProductForm);

        $('#adminProductRows').addEventListener('click', (event) => {
            const editBtn = event.target.closest('[data-edit]');
            if (editBtn) {
                startEditProduct(Number(editBtn.dataset.edit));
                return;
            }
            const delBtn = event.target.closest('[data-del]');
            if (delBtn) deleteProduct(Number(delBtn.dataset.del));
        });

        $('#adminOrderRows').addEventListener('change', (event) => {
            const select = event.target.closest('[data-order-id]');
            if (!select) return;
            updateOrderStatus(Number(select.dataset.orderId), select.value);
        });

        document.addEventListener('keydown', (event) => {
            if (event.key !== 'Escape') return;
            if (!$('#productModal').hidden) closeProductModal();
            else if (!$('#authModal').hidden) closeAuth();
            else if (!$('#cartDrawer').hidden) closeCart();
        });
    }

    /* ------------------------------------------------------------------ */
    /* Boot                                                               */
    /* ------------------------------------------------------------------ */

    async function init() {
        bindEvents();
        await guard(async () => {
            await refreshAuth();
            await Promise.all([loadCategories(), loadProducts()]);
            if (state.user) await loadCart();
        });
        showView('shop');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
