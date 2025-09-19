// Pinokkio.az - Yekun və Düzəliş Edilmiş Skript Faylı

document.addEventListener("DOMContentLoaded", () => {
    // --- Ümumi Dəyişənlər ---
    const API_URL = 'http://localhost:5000/api';
    let cart = {};
    let allProducts = [];

    // --- SƏHİFƏNİN BAŞLADILMASI ---
    initializePage();

    async function initializePage() {
        await checkLoginStatus();
        await loadCartFromAppropriateSource();
        setupPageSpecificScripts();
        setupCommonEventListeners();
    }

    // --- NAVİQASİYA VƏ GİRİŞ KODU ---
    function checkLoginStatus() {
        const token = localStorage.getItem('pinokkio_token');
        const nav = document.querySelector('.main-nav.icon-nav');
        if (!nav) return;

        const cartButtonHTML = nav.querySelector('.cart-btn')?.outerHTML || '';
        const loggedOutNav = `
            <a href="store.html" title="Mağaza"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg></a>
            <a href="contact.html" title="Əlaqə"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg></a>
            <a href="login.html" title="Daxil ol"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg></a>
            ${cartButtonHTML}`;
        const loggedInNav = `
            <a href="store.html" title="Mağaza"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg></a>
            <a href="account.html" title="Hesabım"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg></a>
            <a href="#" id="logoutBtn" title="Çıxış"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg></a>
            ${cartButtonHTML}`;
        
        nav.innerHTML = token ? loggedInNav : loggedOutNav;
        
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                localStorage.removeItem('pinokkio_token');
                localStorage.removeItem('pinokkio_cart'); // Çıxış edərkən lokal səbəti də təmizləyirik
                alert('Hesabınızdan çıxış edildi.');
                window.location.href = 'index.html';
            });
        }
    }

    // --- MƏHSULLARI YÜKLƏMƏ KODU ---
    async function fetchAllProducts() {
        //if (allProducts.length > 0) return allProducts;
        try {
            const response = await fetch(`${API_URL}/products`);
            const products = await response.json();
            allProducts = products.map(p => ({ ...p, price: parseFloat(p.price), img: p.img_url }));
            return allProducts;
        } catch (err) {
            console.error("Məhsulları serverdən yükləmək mümkün olmadı:", err);
            return []; // Xəta olarsa boş massiv qaytarırıq
        }
    }

    // --- SƏHİFƏYƏ XAS FUNKSİYALAR ---
    function setupPageSpecificScripts() {
        if (document.getElementById('heroShop')) {
            renderHomePageProducts();
        }
        if (document.querySelector('.category-nav')) {
            renderStoreProducts();
            setupSearch();
        }
    }

    async function renderHomePageProducts() {
        const products = await fetchAllProducts();
        const productsEl = document.getElementById('products');
        if (!productsEl) return;
        
        productsEl.innerHTML = '';
        products.slice(0, 8).forEach(p => {
            const card = createProductCard(p);
            productsEl.appendChild(card);
        });
        attachProductListeners();
    }

    async function renderStoreProducts() {
        const products = await fetchAllProducts();
        document.querySelectorAll('.grid[id$="-products"]').forEach(el => el.innerHTML = '');
        document.querySelectorAll('.section-title').forEach(el => el.style.display = 'block');
        
        const categoriesResponse = await fetch(`${API_URL}/categories`);
        const categories = await categoriesResponse.json();
        const categoryMap = {};
        categories.forEach(c => categoryMap[c.id] = c.slug);

        products.forEach(p => {
            const categorySlug = categoryMap[p.category_id];
            const container = document.getElementById(`${categorySlug}-products`);
            if (container) {
                const card = createProductCard(p);
                container.appendChild(card);
            }
        });
        attachProductListeners();
    }
    
    function createProductCard(product) {
        const card = document.createElement('article');
        card.className = 'card';
        card.innerHTML = `
          <div class="product-img" data-img="${product.img_url}" data-title="${product.title}">
            <img src="${product.img_url}" alt="${product.title}">
          </div>
          <div style="flex:1"><div class="product-title">${product.title}</div><div style="opacity:.8;font-size:13px;margin-top:6px">Stokda var</div></div>
          <div class="product-bottom">
            <div class="price">${money(product.price)}</div>
            <button class="add-btn" data-id="${product.id}">Səbətə əlavə et</button>
          </div>
        `;
        return card;
    }
    
    function setupSearch() {
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const query = e.target.value.trim();
                if (!query) {
                    renderStoreProducts();
                    return;
                }
                
                fetch(`${API_URL}/products/search?query=${query}`)
                    .then(res => res.json())
                    .then(products => {
                        document.querySelectorAll('.grid[id$="-products"]').forEach(el => el.innerHTML = '');
                        document.querySelectorAll('.section-title').forEach(el => el.style.display = 'none');
                        const resultsContainer = document.getElementById('anime-products');
                        if (products.length === 0) {
                            resultsContainer.innerHTML = '<p>Axtarışınıza uyğun məhsul tapılmadı.</p>';
                            return;
                        }
                        const mappedProducts = products.map(p => ({ ...p, price: parseFloat(p.price), img: p.img_url }));
                        allProducts = mappedProducts; // Axtarış nəticələrini qlobal məhsullar edirik
                        
                        mappedProducts.forEach(p => {
                            const card = createProductCard(p);
                            resultsContainer.appendChild(card);
                        });
                        attachProductListeners();
                    });
            });
        }
    }


    // --- SƏBƏT (CART) FUNKSİYALARI ---
    async function loadCartFromAppropriateSource() {
        const token = localStorage.getItem('pinokkio_token');
        cart = {}; // Səbəti sıfırlayırıq

        if (token) {
            try {
                const response = await fetch(`${API_URL}/cart`, { headers: { 'x-auth-token': token } });
                if (!response.ok) throw new Error('Server cavab vermir');
                const dbCartItems = await response.json();
                dbCartItems.forEach(item => {
                    cart[item.id] = { ...item, price: parseFloat(item.price), img_url: item.img_url, img: item.img_url };
                });
            } catch (err) {
                console.error("Databazadan səbəti yükləmək alınmadı:", err);
            }
        } else {
            cart = JSON.parse(localStorage.getItem('pinokkio_cart') || '{}');
        }
        renderCartCount();
    }

    async function updateCartAPI(productId, quantity) {
        const token = localStorage.getItem('pinokkio_token');
        if (!token) return;

        try {
            await fetch(`${API_URL}/cart`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-auth-token': token },
                body: JSON.stringify({ productId, quantity })
            });
        } catch (err) {
            console.error("Səbəti yeniləmək alınmadı:", err);
        }
    }
    
    function addToCart(id) {
        const productToAdd = allProducts.find(p => p.id === id);
        if (!productToAdd) return;
        
        const currentQty = cart[id] ? cart[id].qty : 0;
        cart[id] = { ...productToAdd, qty: currentQty + 1 };
        
        updateCartAPI(id, cart[id].qty);
        if (!localStorage.getItem('pinokkio_token')) {
            localStorage.setItem('pinokkio_cart', JSON.stringify(cart));
        }
        renderCartCount();
        pulseCart();
    }

    function changeCartItemQuantity(id, change) {
        if (!cart[id]) return;
        const newQty = cart[id].qty + change;
        
        if (newQty <= 0) {
            delete cart[id];
        } else {
            cart[id].qty = newQty;
        }

        updateCartAPI(id, newQty);
        if (!localStorage.getItem('pinokkio_token')) {
            localStorage.setItem('pinokkio_cart', JSON.stringify(cart));
        }
        renderCartModal();
        renderCartCount();
    }

    function clearCart() {
        Object.keys(cart).forEach(id => {
            updateCartAPI(parseInt(id), 0);
        });
        cart = {};
        if (!localStorage.getItem('pinokkio_token')) {
            localStorage.setItem('pinokkio_cart', JSON.stringify(cart));
        }
        renderCartModal();
        renderCartCount();
    }
    
    // --- ÜMUMİ EVENT LISTENER-LƏR VƏ YARDIMÇI FUNKSİYALAR ---
    function setupCommonEventListeners() {
        const yearEl = document.getElementById('year');
        if (yearEl) yearEl.textContent = new Date().getFullYear();

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                document.getElementById('cartModal')?.classList.remove('open');
                document.getElementById('imageModal')?.classList.remove('open');
            }
        });

        document.getElementById('openCart')?.addEventListener('click', () => {
            renderCartModal();
            document.getElementById('cartModal').classList.add('open');
        });
        document.getElementById('closeCart')?.addEventListener('click', () => document.getElementById('cartModal').classList.remove('open'));
        document.getElementById('clearCart')?.addEventListener('click', () => {
            if (confirm('Səbəti təmizləmək istəyirsiniz?')) clearCart();
        });
        document.getElementById('closeImageModal')?.addEventListener('click', () => document.getElementById('imageModal').classList.remove('open'));
        
        document.querySelectorAll('.category-nav a').forEach(link => {
            link.addEventListener('click', function(e) {
                e.preventDefault();
                const targetId = this.getAttribute('href').substring(1);
                const targetElement = document.getElementById(targetId);
                if(targetElement) window.scrollTo({ top: targetElement.offsetTop - 80, behavior: 'smooth' });
            });
        });

        const checkoutBtn = document.getElementById('checkoutFake');
        if (checkoutBtn) {
            checkoutBtn.addEventListener('click', async () => {
                const token = localStorage.getItem('pinokkio_token');
                if (!token) {
                    alert('Sifariş üçün zəhmət olmasa hesabınıza daxil olun.');
                    window.location.href = 'login.html';
                    return;
                }
                if (Object.keys(cart).length === 0) {
                    alert('Səbətiniz boşdur.');
                    return;
                }
                try {
                    const response = await fetch(`${API_URL}/orders`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'x-auth-token': token },
                        body: JSON.stringify({ cart: cart })
                    });
                    const result = await response.json();
                    if (response.ok) {
                        alert('Sifarişiniz uğurla qəbul olundu!');
                        clearCart();
                        window.location.href = 'account.html';
                    } else {
                        alert(`Xəta: ${result.msg}`);
                    }
                } catch (error) {
                    alert('Serverlə əlaqə qurmaq mümkün olmadı.');
                }
            });
        }
    }

    function attachProductListeners() {
        document.querySelectorAll('.add-btn').forEach(btn => {
            btn.onclick = (e) => addToCart(Number(e.currentTarget.dataset.id));
        });
        document.querySelectorAll('.product-img').forEach(imgContainer => {
            imgContainer.onclick = (e) => {
                const imageModal = document.getElementById('imageModal');
                const modalImage = document.getElementById('modalImage');
                if (modalImage && imageModal) {
                    modalImage.src = e.currentTarget.dataset.img;
                    modalImage.alt = e.currentTarget.dataset.title;
                    imageModal.classList.add('open');
                }
            };
        });
    }
    
    function renderCartModal() {
        const cartItemsEl = document.getElementById('cartItems');
        const cartTotalEl = document.getElementById('cartTotal');
        if (!cartItemsEl || !cartTotalEl) return;
        
        cartItemsEl.innerHTML = '';
        if (Object.keys(cart).length === 0) {
            cartItemsEl.innerHTML = '<div style="padding:18px;color:#666">Səbətiniz boşdur.</div>';
            cartTotalEl.textContent = money(0);
            return;
        }

        let total = 0;
        Object.values(cart).forEach(it => {
            total += it.price * it.qty;
            const row = document.createElement('div');
            row.className = 'cart-item';
            row.innerHTML = `
              <img src="${it.img || it.img_url}" alt="${it.title}">
              <div style="flex:1">
                <div style="font-weight:700">${it.title}</div>
                <div style="opacity:.8">${money(it.price)} × ${it.qty}</div>
              </div>
              <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end">
                <div style="font-weight:700">${money(it.price * it.qty)}</div>
                <div style="display:flex;gap:6px">
                  <button class="small-btn decrease-btn" data-id="${it.id}">-</button>
                  <button class="small-btn increase-btn" data-id="${it.id}">+</button>
                </div>
              </div>
            `;
            cartItemsEl.appendChild(row);
        });
        
        cartTotalEl.textContent = money(total);
        
        cartItemsEl.querySelectorAll('.decrease-btn').forEach(b => b.onclick = (e) => changeCartItemQuantity(Number(e.currentTarget.dataset.id), -1));
        cartItemsEl.querySelectorAll('.increase-btn').forEach(b => b.onclick = (e) => changeCartItemQuantity(Number(e.currentTarget.dataset.id), 1));
    }
    
    function pulseCart() {
        const el = document.getElementById('openCart');
        if (el) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 300 });
    }

    function money(n) {
        return (typeof n === 'number' ? n.toFixed(2) : '0.00') + '₼';
    }
});