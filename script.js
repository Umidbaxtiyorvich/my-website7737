// Browser extension xatoliklarini yashirish - BOSHQA USUL
(function() {
    'use strict';
    
    // Barcha xatolik patternlarini regex bilan aniqlash
    const errorPatterns = [
        /message\s+port\s+closed/i,
        /runtime\.lastError/i,
        /unchecked\s+runtime/i,
        /asynchronous\s+response/i,
        /uncaught\s*\(in\s*promise\)/i,
        /a\s+listener\s+indicated/i,
        /port\s+closed\s+before/i,
        /response\s+was\s+received/i,
        /lastError/i,
        /runtime/i,
        /message\s+port/i,
        /closed\s+before/i
    ];
    
    function shouldHideMessage(message) {
        if (!message) return false;
        const msgStr = String(message).toLowerCase();
        return errorPatterns.some(pattern => pattern.test(msgStr)) ||
               msgStr.includes('gtmpx.com') ||
               msgStr.includes('gtmpx') ||
               msgStr.includes('yabrowser') ||
               msgStr.includes('extid') ||
               msgStr.includes('496d1d3cd4554f65801d87cd43de37f5') ||
               msgStr.includes('connection_timed_out') ||
               msgStr.includes('err_connection_timed_out') ||
               msgStr.includes('net::err_connection_timed_out') ||
               msgStr.includes('ga?v=2') ||
               msgStr.includes('net::err_');
    }
    
    // Barcha console metodlarini to'liq override qilish
    const consoleMethods = ['error', 'warn', 'log', 'info', 'debug', 'trace', 'assert', 'table', 'dir', 'dirxml', 'group', 'groupCollapsed', 'groupEnd', 'time', 'timeEnd', 'count', 'clear', 'profile', 'profileEnd'];
    const originalMethods = {};
    
    consoleMethods.forEach(method => {
        if (typeof console[method] === 'function') {
            originalMethods[method] = console[method];
            console[method] = function(...args) {
                const message = args.map(arg => {
                    if (typeof arg === 'string') return arg;
                    if (arg && typeof arg === 'object') {
                        if (arg.message) return String(arg.message);
                        if (arg.stack) return String(arg.stack);
                        if (arg.toString) return String(arg);
                        try {
                            return JSON.stringify(arg);
                        } catch (e) {
                            return String(arg);
                        }
                    }
                    return String(arg);
                }).join(' ');
                
                if (shouldHideMessage(message)) {
                    return; // Xatolikni yashirish
                }
                originalMethods[method].apply(console, args);
            };
        }
    });
    
    // window.onerror - barcha xatoliklarni tutish
    let originalOnError = window.onerror;
    window.onerror = function(message, source, lineno, colno, error) {
        const errorStr = String(message || '') + ' ' + 
                        (error ? (String(error.message || '') + ' ' + String(error.stack || '')) : '') + ' ' + 
                        String(source || '');
        if (shouldHideMessage(errorStr)) {
            return true; // Xatolikni yashirish
        }
        if (originalOnError) {
            return originalOnError.call(this, message, source, lineno, colno, error);
        }
        return false;
    };
    
    // Unhandled promise rejection
    window.addEventListener('unhandledrejection', function(e) {
        const reason = e.reason;
        let reasonStr = '';
        
        if (reason) {
            if (typeof reason === 'string') {
                reasonStr = reason;
            } else if (reason && typeof reason === 'object') {
                if (reason.message) reasonStr = String(reason.message);
                else if (reason.stack) reasonStr = String(reason.stack);
                else if (reason.toString) reasonStr = String(reason);
                else {
                    try {
                        reasonStr = JSON.stringify(reason);
                    } catch (e) {
                        reasonStr = String(reason);
                    }
                }
            } else {
                reasonStr = String(reason);
            }
        }
        
        if (shouldHideMessage(reasonStr)) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            return false;
        }
    }, true);
    
    // Global error event listener
    window.addEventListener('error', function(e) {
        const errorStr = String(e.message || '') + ' ' + 
                        String(e.filename || '') + ' ' + 
                        String(e.target?.src || '') + ' ' +
                        (e.error ? (String(e.error.message || '') + ' ' + String(e.error.stack || '')) : '');
        if (shouldHideMessage(errorStr)) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            return false;
        }
    }, true);
    
    // Network error listener (for fetch/XHR errors)
    const originalFetch = window.fetch;
    if (originalFetch) {
        window.fetch = function(...args) {
            const url = args[0];
            if (url && shouldHideMessage(String(url))) {
                // Block the request silently
                return Promise.reject(new Error('Network request blocked'));
            }
            return originalFetch.apply(this, args).catch(function(error) {
                const errorStr = String(error.message || '') + ' ' + String(error.stack || '') + ' ' + String(url || '');
                if (shouldHideMessage(errorStr)) {
                    // Return a rejected promise that won't show in console
                    return Promise.reject(new Error('Network request blocked'));
                }
                throw error;
            });
        };
    }
    
    // Block XMLHttpRequest to gtmpx.com
    const originalXHROpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function(method, url, ...args) {
        if (url && shouldHideMessage(String(url))) {
            // Block the request silently
            return;
        }
        return originalXHROpen.apply(this, [method, url, ...args]);
    };
    
    // Block script/link/image loading from gtmpx.com
    const originalCreateElement = document.createElement;
    document.createElement = function(tagName, ...args) {
        const element = originalCreateElement.apply(this, [tagName, ...args]);
        if (tagName && (tagName.toLowerCase() === 'script' || tagName.toLowerCase() === 'link' || tagName.toLowerCase() === 'img')) {
            const originalSetAttribute = element.setAttribute;
            element.setAttribute = function(name, value) {
                if ((name === 'src' || name === 'href') && value && shouldHideMessage(String(value))) {
                    // Block setting the attribute silently
                    return;
                }
                return originalSetAttribute.apply(this, [name, value]);
            };
        }
        return element;
    };
    
    // Chrome extension xatoliklarini to'liq bloklash
    if (window.chrome && window.chrome.runtime) {
        try {
            const originalSendMessage = window.chrome.runtime.sendMessage;
            if (originalSendMessage) {
                window.chrome.runtime.sendMessage = function(...args) {
                    try {
                        return originalSendMessage.apply(this, args);
                    } catch (e) {
                        if (shouldHideMessage(e.message || String(e))) {
                            return;
                        }
                        throw e;
                    }
                };
            }
        } catch (e) {
            // Ignore
        }
    }
})();

// Products Data - Load from localStorage or use default
let productsData = [];
function loadProductsData() {
    const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
    if (storedProducts.length > 0) {
        productsData = storedProducts;
    } else {
        // Default products for store
        productsData = [
            
        ];
        localStorage.setItem('storeProducts', JSON.stringify(productsData));
    }
}

// Alias for compatibility
let menuData = productsData;
function loadMenuData() {
    loadProductsData();
    menuData = productsData;
}

// Sync restaurantMenu with storeProducts for compatibility
function syncMenuData() {
    const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
    const storedMenu = JSON.parse(localStorage.getItem('restaurantMenu')) || [];
    
    // If storeProducts exists and is different from restaurantMenu, use storeProducts
    if (storedProducts.length > 0) {
        if (JSON.stringify(storedProducts) !== JSON.stringify(storedMenu)) {
            // Update restaurantMenu to match storeProducts
            localStorage.setItem('restaurantMenu', JSON.stringify(storedProducts));
        }
        productsData = storedProducts;
        menuData = storedProducts;
    } else if (storedMenu.length > 0) {
        // If storeProducts is empty but restaurantMenu exists, sync to storeProducts
        localStorage.setItem('storeProducts', JSON.stringify(storedMenu));
        productsData = storedMenu;
        menuData = storedMenu;
    }
}

// Check for menu updates every 2 seconds
setInterval(() => {
    syncMenuData();
    const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
    if (storedProducts.length > 0 && JSON.stringify(storedProducts) !== JSON.stringify(menuData)) {
        menuData = storedProducts;
        productsData = storedProducts;
        if (document.getElementById('menuGrid')) {
            renderMenu('all');
        }
    }
}, 2000);

// Cart
let cart = JSON.parse(localStorage.getItem('cart')) || [];

// Current User (don't auto-load on index.html - force re-authentication)
let currentUser = null;

// Users Database
let users = JSON.parse(localStorage.getItem('users')) || [];

// Auto Login Function - Admin paneldan kelganda
function autoLoginFromAdmin() {
    const urlParams = new URLSearchParams(window.location.search);
    const autoLogin = urlParams.get('autoLogin');
    
    if (autoLogin === 'true') {
        // Foydalanuvchilar ro'yxatini yuklash
        const storedUsers = JSON.parse(localStorage.getItem('users')) || [];
        users = storedUsers;
        
        // Admin paneldan kelgan - avtomatik login qilish
        const adminPhone = '+998908970229';
        const adminPassword = 'umid1122';
        
        // Foydalanuvchini topish yoki yaratish
        let user = users.find(u => u.phone === adminPhone);
        
        if (!user) {
            // Agar foydalanuvchi yo'q bo'lsa, yaratish
            const newUser = {
                id: Date.now(),
                name: 'Admin',
                phone: adminPhone,
                password: adminPassword,
                registeredAt: new Date().toISOString()
            };
            users.push(newUser);
            localStorage.setItem('users', JSON.stringify(users));
            user = newUser;
        } else {
            // Parolni yangilash (agar o'zgargan bo'lsa)
            user.password = adminPassword;
            const userIndex = users.findIndex(u => u.id === user.id);
            if (userIndex !== -1) {
                users[userIndex] = user;
                localStorage.setItem('users', JSON.stringify(users));
            }
        }
        
        // Login qilish
        currentUser = user;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        
        // URL dan autoLogin parametrini olib tashlash
        const newUrl = window.location.pathname;
        window.history.replaceState({}, document.title, newUrl);
        
        return true;
    }
    
    return false;
}

// Initialize page content
function initializePage() {
    // Load currentUser only if NOT on index.html
    const currentPath = window.location.pathname;
    const currentHref = window.location.href;
    const isIndexPage = currentPath.includes('index.html') || 
                        currentPath === '/' || 
                        currentPath.endsWith('index.html') ||
                        currentPath.endsWith('/') ||
                        (currentPath === '' && !currentHref.includes('home.html'));
    
    // Avtomatik login tekshirish (admin paneldan kelgan bo'lsa)
    const urlParams = new URLSearchParams(window.location.search);
    const autoLogin = urlParams.get('autoLogin');
    
    if (!isIndexPage) {
        if (autoLogin === 'true') {
            // Admin paneldan kelgan bo'lsa, avtomatik login qilish
            const autoLoggedIn = autoLoginFromAdmin();
            if (!autoLoggedIn) {
                // Agar autoLoginFromAdmin ishlamasa, localStorage dan yuklash
                currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
            }
        } else {
            // Oddiy sahifalarda localStorage dan yuklash
            currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;
        }
    } else {
        // On index.html, clear currentUser to force re-authentication
        currentUser = null;
        localStorage.removeItem('currentUser');
    }
    
    // Auth ni faqat bir marta tekshirish
    authChecked = false;
    checkAuth();
    setupAuthEventListeners();
    
    // Only load menu and other features if not on index.html
    if (!isIndexPage) {
        loadProductsData(); // Load products data first
        updateCartCount();
        setupEventListeners();
        setupSmoothScroll();
        loadMyOrders();
        
        // Load home page specific features
        const currentPath = window.location.pathname;
        const currentHref = window.location.href;
        const isHomePage = currentPath.includes('home.html') || 
                          currentPath.endsWith('home.html') || 
                          currentPath.includes('/home') ||
                          currentHref.includes('home.html') ||
                          currentHref.includes('/home') ||
                          (currentPath === '/' && !currentPath.includes('index.html')) ||
                          currentPath.endsWith('/');
        
        if (isHomePage) {
            // Avval mahsulotlarni yuklash, keyin chegirmalarni
            loadProductsData();
            syncMenuData();
            loadCategories();
            loadHeroCarousel();
            loadFeaturedProducts();
            loadNewProducts();
            loadDiscountedProducts(); // Chegirmalarni yuklash
            setupSearch();
        } else {
            // For other pages
            loadMenuData();
            renderMenu('all');
            loadDiscountedProducts();
            loadAds();
        }
        
        // Sync menu data on load
        syncMenuData();
        
        // Listen for products updates from admin panel
        window.addEventListener('productsUpdated', () => {
            syncMenuData();
            const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
            if (storedProducts.length > 0) {
                productsData = storedProducts;
                menuData = productsData;
                
                // Reload page-specific content
                if (window.location.pathname.includes('home.html') || window.location.pathname.endsWith('home.html')) {
                    loadCategories();
                    loadFeaturedProducts();
                    loadNewProducts();
                }
            }
        });
        
        // Listen for categories updates from admin panel
        window.addEventListener('categoriesUpdated', () => {
            if (window.location.pathname.includes('home.html') || window.location.pathname.endsWith('home.html')) {
                loadCategories();
            }
        });
        
        // Listen for discounts updates from admin panel
        window.addEventListener('discountsUpdated', () => {
            // Mahsulotlarni yangilash
            loadProductsData();
            syncMenuData();
            // Kichik kechikish bilan chegirmalarni yuklash va barcha sahifalarda yangilash
            setTimeout(() => {
                // Chegirmalarni yuklash
                loadDiscountedProducts();
                
                // Barcha sahifalarda mahsulotlarni yangilash
                if (window.location.pathname.includes('home.html') || window.location.pathname.endsWith('home.html')) {
                    loadFeaturedProducts(); // Tavsiya etilgan mahsulotlarni yangilash
                    loadNewProducts(); // Yangi mahsulotlarni yangilash
                }
                
                // products.html sahifasida ham yangilash
                if (window.location.pathname.includes('products.html') || window.location.pathname.endsWith('products.html')) {
                    // products.html sahifasida filter funksiyasi mavjud bo'lsa, uni chaqirish
                    if (typeof window.filterProducts === 'function') {
                        window.filterProducts();
                    }
                }
                
                // categories.html sahifasida ham yangilash
                if (window.location.pathname.includes('categories.html') || window.location.pathname.endsWith('categories.html')) {
                    // categories.html sahifasida load funksiyasi mavjud bo'lsa, uni chaqirish
                    if (typeof window.loadCategoryProducts === 'function') {
                        window.loadCategoryProducts();
                    }
                }
            }, 100);
        });
        
        // Check for products updates every 2 seconds
        setInterval(() => {
            syncMenuData();
            const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
            if (storedProducts.length > 0 && JSON.stringify(storedProducts) !== JSON.stringify(productsData)) {
                productsData = storedProducts;
                menuData = productsData;
                if (window.location.pathname.includes('home.html') || window.location.pathname.endsWith('home.html')) {
                    loadFeaturedProducts();
                    loadNewProducts();
                }
            }
        }, 2000);
        // Check for order updates every 3 seconds
        setInterval(loadMyOrders, 3000);
        // Check for discount and ad updates every 2 seconds
        setInterval(() => {
            // Avval admin paneldan chegirmalarni sinxronlashtirish (agar funksiya mavjud bo'lsa)
            if (typeof window.syncDiscountsFromBoshombor === 'function') {
                window.syncDiscountsFromBoshombor();
            }
            loadDiscountedProducts();
            if (!window.location.pathname.includes('home.html')) {
                loadAds();
            }
        }, 2000);
    }
}

// Initialize on DOMContentLoaded
document.addEventListener('DOMContentLoaded', initializePage);

// BOSHQA USUL: Sahifaga qaytganda to'liq reload qilish
let lastUrl = window.location.href;

// Sahifa yuklanganda URL ni saqlash
window.addEventListener('load', function() {
    lastUrl = window.location.href;
});

// Sahifa o'zgarganda tekshirish
function checkPageChange() {
    const currentUrl = window.location.href;
    const currentPath = window.location.pathname;
    const isHomePage = currentUrl.includes('home.html') || 
                      currentUrl.includes('/home') ||
                      currentPath.includes('home.html') || 
                      currentPath.endsWith('home.html') || 
                      currentPath.includes('/home') ||
                      (currentPath === '/' && !currentPath.includes('index.html')) ||
                      currentPath.endsWith('/');
    
    if (isHomePage && currentUrl !== lastUrl) {
        lastUrl = currentUrl;
        // Sahifa kontentini qayta yuklash
        setTimeout(() => {
            // DOM elementlarining mavjudligini tekshirish
            const categoriesGrid = document.getElementById('categoriesGrid');
            const heroCarousel = document.getElementById('heroCarousel');
            const featuredProducts = document.getElementById('featuredProducts');
            const newProducts = document.getElementById('newProducts');
            const discountsCarousel = document.getElementById('discountsCarousel');
            
            if (categoriesGrid || heroCarousel || featuredProducts || newProducts || discountsCarousel) {
                loadProductsData();
                syncMenuData();
                if (categoriesGrid) loadCategories();
                if (heroCarousel) loadHeroCarousel();
                if (featuredProducts) loadFeaturedProducts();
                if (newProducts) loadNewProducts();
                if (discountsCarousel) loadDiscountedProducts();
                setupSearch();
                updateCartCount();
            }
        }, 200);
    }
}

// pageshow event - cache dan yuklanganda
window.addEventListener('pageshow', function(event) {
    if (event.persisted) {
        // Cache dan yuklanganda to'liq reload qilish
        const currentPath = window.location.pathname;
        const currentHref = window.location.href;
        const isHomePage = currentPath.includes('home.html') || 
                          currentPath.endsWith('home.html') || 
                          currentPath.includes('/home') ||
                          currentHref.includes('home.html') ||
                          currentHref.includes('/home') ||
                          (currentPath === '/' && !currentPath.includes('index.html')) ||
                          currentPath.endsWith('/');
        
        if (isHomePage) {
            // Sahifani to'liq reload qilish
            window.location.reload();
        }
    } else {
        checkPageChange();
    }
});

// visibilitychange event - sahifa ko'rinadigan bo'lganda
document.addEventListener('visibilitychange', function() {
    if (!document.hidden) {
        checkPageChange();
    }
});

// Popstate event - browser history orqali qaytganda
window.addEventListener('popstate', function() {
    setTimeout(checkPageChange, 100);
});

// Hashchange event listener
window.addEventListener('hashchange', checkPageChange);

// Admin Credentials (for checking)
const ADMIN_LOGIN = '+998908970229';
const ADMIN_PASSWORD = 'umid1122';

// Check Authentication
let authChecked = false; // Flag to prevent multiple checks
function checkAuth() {
    // Agar allaqachon tekshirilgan bo'lsa va currentUser mavjud bo'lsa, qayta tekshirmaslik
    if (authChecked && currentUser) {
        hideAuthModal();
        return;
    }
    
    // URL parametrlarini tekshirish
    const urlParams = new URLSearchParams(window.location.search);
    const autoLogin = urlParams.get('autoLogin');
    
    // On index.html, always show auth modal (don't auto-login)
    const currentPath = window.location.pathname;
    const currentHref = window.location.href;
    const isIndexPage = currentPath.includes('index.html') || 
                        currentPath === '/' || 
                        currentPath.endsWith('index.html') ||
                        (currentPath === '' && !currentHref.includes('home.html'));
    
    if (isIndexPage) {
        // Index sahifada faqat bir marta modal ko'rsatish
        if (!authChecked) {
            // Clear current user on index page to force re-authentication
            currentUser = null;
            localStorage.removeItem('currentUser');
            showAuthModal();
            authChecked = true;
        }
    } else {
        // Boshqa sahifalarda
        if (autoLogin === 'true') {
            // Admin paneldan kelgan bo'lsa, avtomatik login qilish
            if (currentUser) {
                hideAuthModal();
                updateUserInfo();
                authChecked = true;
            } else {
                // Agar currentUser yo'q bo'lsa, autoLoginFromAdmin ni chaqirish
                const autoLoggedIn = autoLoginFromAdmin();
                if (autoLoggedIn && currentUser) {
                    hideAuthModal();
                    updateUserInfo();
                    authChecked = true;
                } else {
                    showAuthModal();
                    authChecked = true;
                }
            }
        } else if (currentUser) {
            // Foydalanuvchi kirgan bo'lsa, modal yopish
            hideAuthModal();
            updateUserInfo();
            authChecked = true;
        } else {
            // Foydalanuvchi kirgan bo'lmasa, modal ko'rsatish (faqat bir marta)
            if (!authChecked) {
                showAuthModal();
                authChecked = true;
            }
        }
    }
}

// Show Auth Modal
function showAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

// Hide Auth Modal
function hideAuthModal() {
    const modal = document.getElementById('authModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// Setup Auth Event Listeners
function setupAuthEventListeners() {
    // Tab switching
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const tabType = tab.dataset.tab;
            switchAuthTab(tabType);
        });
    });

    // Switch to register
    document.getElementById('switchToRegister')?.addEventListener('click', (e) => {
        e.preventDefault();
        switchAuthTab('register');
    });

    // Switch to login
    document.getElementById('switchToLogin')?.addEventListener('click', (e) => {
        e.preventDefault();
        switchAuthTab('login');
    });

    // Forgot password link
    document.getElementById('forgotPasswordLink')?.addEventListener('click', (e) => {
        e.preventDefault();
        switchAuthTab('forgotPassword');
    });

    // Back to login from forgot password
    document.getElementById('backToLogin')?.addEventListener('click', (e) => {
        e.preventDefault();
        switchAuthTab('login');
    });

    // Login form
    document.getElementById('loginForm')?.addEventListener('submit', handleLogin);

    // Register form
    document.getElementById('registerForm')?.addEventListener('submit', handleRegister);

    // Forgot password form
    document.getElementById('forgotPasswordForm')?.addEventListener('submit', handleForgotPassword);
}

// Switch Auth Tab
function switchAuthTab(tab) {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    
    // Show tab only for login and register
    if (tab === 'login' || tab === 'register') {
        document.querySelector(`[data-tab="${tab}"]`)?.classList.add('active');
    }
    
    document.getElementById(`${tab}Form`)?.classList.add('active');
    
    // Clear error messages
    document.querySelectorAll('.error-message, .success-message').forEach(msg => {
        msg.classList.remove('show');
    });
    
    // Clear form inputs
    document.querySelectorAll('form input').forEach(input => {
        if (input.type !== 'submit') {
            input.value = '';
        }
    });
}

// Handle Login
function handleLogin(e) {
    e.preventDefault();
    const phone = document.getElementById('loginPhone').value.trim();
    const password = document.getElementById('loginPassword').value;
    
    // Boshombor login tekshiruvi (boshombor.html uchun)
    const BOSHOMBOR_LOGIN = '+998908970229';
    const BOSHOMBOR_PASSWORD = 'umid1122';
    
    // Avval boshombor login tekshiruvi - agar login va parol mos kelsa boshombor.html'ga o'tkazish
    if (phone === BOSHOMBOR_LOGIN && password === BOSHOMBOR_PASSWORD) {
        // Boshombor sessiyasini yaratish
        const sessionData = {
            timestamp: Date.now(),
            login: BOSHOMBOR_LOGIN
        };
        localStorage.setItem('boshombor_session', JSON.stringify(sessionData));
        
        showNotification('Muvaffaqiyatli kirildi! Boshombor panelga yo\'naltirilmoqda...');
        
        // Redirect to boshombor.html
        setTimeout(() => {
            window.location.href = 'boshombor.html';
        }, 1000);
        return;
    }
    
    // Admin login tekshiruvi
    if (phone === ADMIN_LOGIN && password === ADMIN_PASSWORD) {
        // Create admin user object
        const adminUser = {
            id: 'admin',
            name: 'Admin',
            phone: ADMIN_LOGIN,
            password: ADMIN_PASSWORD,
            isAdmin: true
        };
        currentUser = adminUser;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        hideAuthModal();
        updateUserInfo();
        showNotification('Muvaffaqiyatli kirildi! Admin panelga yo\'naltirilmoqda...');
        
        // Redirect to admin panel
        setTimeout(() => {
            window.location.href = 'admin.html';
        }, 1000);
        return;
    }
    
    // Check regular user - agar login va parol mos kelmasa home.html'ga o'tkazish
    const user = users.find(u => u.phone === phone && u.password === password);
    
    if (user) {
        currentUser = user;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        authChecked = true; // Auth tekshirilgan deb belgilash
        hideAuthModal();
        updateUserInfo();
        showNotification('Muvaffaqiyatli kirildi!');
        
        // Redirect to home page
        setTimeout(() => {
            window.location.href = 'home.html';
        }, 1000);
    } else {
        // Agar login va parol mos kelmasa, xatolik ko'rsatish
        showError('loginForm', 'Telefon raqami yoki parol noto\'g\'ri!');
    }
}

// Handle Register
function handleRegister(e) {
    e.preventDefault();
    const name = document.getElementById('registerName').value.trim();
    const phone = document.getElementById('registerPhone').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;
    
    // Validation
    if (password !== confirmPassword) {
        showError('registerForm', 'Parollar mos kelmaydi!');
        return;
    }
    
    if (password.length < 4) {
        showError('registerForm', 'Parol kamida 4 belgidan iborat bo\'lishi kerak!');
        return;
    }
    
    // Check if user already exists
    const existingUser = users.find(u => u.phone === phone);
    
    if (existingUser) {
        // Update existing user's password
        existingUser.password = password;
        existingUser.name = name; // Update name too
        existingUser.registeredAt = existingUser.registeredAt || new Date().toISOString();
        
        // Update in users array
        const userIndex = users.findIndex(u => u.phone === phone);
        users[userIndex] = existingUser;
        localStorage.setItem('users', JSON.stringify(users));
        
        // Also update in admin users list
        let adminUsers = JSON.parse(localStorage.getItem('adminUsers')) || [];
        const adminUserIndex = adminUsers.findIndex(u => u.phone === phone);
        if (adminUserIndex !== -1) {
            adminUsers[adminUserIndex] = existingUser;
        } else {
            adminUsers.push(existingUser);
        }
        localStorage.setItem('adminUsers', JSON.stringify(adminUsers));
        
        currentUser = existingUser;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        
        hideAuthModal();
        updateUserInfo();
        showNotification('Parol yangilandi va muvaffaqiyatli kirildi!');
    } else {
        // Create new user
        const newUser = {
            id: Date.now(),
            name: name,
            phone: phone,
            password: password,
            registeredAt: new Date().toISOString()
        };
        
        users.push(newUser);
        localStorage.setItem('users', JSON.stringify(users));
        
        // Also save to admin users list (for admin panel)
        let adminUsers = JSON.parse(localStorage.getItem('adminUsers')) || [];
        adminUsers.push(newUser);
        localStorage.setItem('adminUsers', JSON.stringify(adminUsers));
        
        currentUser = newUser;
        localStorage.setItem('currentUser', JSON.stringify(currentUser));
        
        hideAuthModal();
        updateUserInfo();
        showNotification('Muvaffaqiyatli ro\'yxatdan o\'tdingiz!');
    }
    
    // Check where to redirect based on login credentials
    const BOSHOMBOR_LOGIN = '+998908970229';
    const BOSHOMBOR_PASSWORD = 'umid1122';
    
    if (phone === BOSHOMBOR_LOGIN && password === BOSHOMBOR_PASSWORD) {
        // Boshombor sessiyasini yaratish
        const sessionData = {
            timestamp: Date.now(),
            login: BOSHOMBOR_LOGIN
        };
        localStorage.setItem('boshombor_session', JSON.stringify(sessionData));
        setTimeout(() => {
            window.location.href = 'boshombor.html';
        }, 1000);
    } else if (phone === ADMIN_LOGIN && password === ADMIN_PASSWORD) {
        // Redirect to admin panel if matches
        setTimeout(() => {
            window.location.href = 'admin.html';
        }, 1000);
    } else {
        // Redirect to home page if doesn't match
        setTimeout(() => {
            window.location.href = 'home.html';
        }, 1000);
    }
}

// Handle Forgot Password
function handleForgotPassword(e) {
    e.preventDefault();
    const phone = document.getElementById('forgotPhone').value.trim();
    const newPassword = document.getElementById('newPassword').value;
    const confirmNewPassword = document.getElementById('confirmNewPassword').value;
    
    // Validation
    if (newPassword !== confirmNewPassword) {
        showError('forgotPasswordForm', 'Parollar mos kelmaydi!');
        return;
    }
    
    if (newPassword.length < 4) {
        showError('forgotPasswordForm', 'Parol kamida 4 belgidan iborat bo\'lishi kerak!');
        return;
    }
    
    // Check if user exists
    const existingUser = users.find(u => u.phone === phone);
    
    if (!existingUser) {
        showError('forgotPasswordForm', 'Bu telefon raqami ro\'yxatdan o\'tmagan! Iltimos, avval ro\'yxatdan o\'ting.');
        return;
    }
    
    // Update password
    existingUser.password = newPassword;
    
    // Update in users array
    const userIndex = users.findIndex(u => u.phone === phone);
    users[userIndex] = existingUser;
    localStorage.setItem('users', JSON.stringify(users));
    
    // Also update in admin users list
    let adminUsers = JSON.parse(localStorage.getItem('adminUsers')) || [];
    const adminUserIndex = adminUsers.findIndex(u => u.phone === phone);
    if (adminUserIndex !== -1) {
        adminUsers[adminUserIndex] = existingUser;
    } else {
        adminUsers.push(existingUser);
    }
    localStorage.setItem('adminUsers', JSON.stringify(adminUsers));
    
    // Auto login after password reset
    currentUser = existingUser;
    localStorage.setItem('currentUser', JSON.stringify(currentUser));
    
    hideAuthModal();
    updateUserInfo();
    showNotification('Parol muvaffaqiyatli yangilandi!');
    
    // Redirect based on credentials
    const BOSHOMBOR_LOGIN = '+998908970229';
    const BOSHOMBOR_PASSWORD = 'umid1122';
    
    setTimeout(() => {
        if (phone === BOSHOMBOR_LOGIN && newPassword === BOSHOMBOR_PASSWORD) {
            // Boshombor sessiyasini yaratish
            const sessionData = {
                timestamp: Date.now(),
                login: BOSHOMBOR_LOGIN
            };
            localStorage.setItem('boshombor_session', JSON.stringify(sessionData));
            window.location.href = 'boshombor.html';
        } else if (phone === ADMIN_LOGIN && newPassword === ADMIN_PASSWORD) {
            window.location.href = 'admin.html';
        } else {
            window.location.href = 'home.html';
        }
    }, 1000);
}

// Load Categories for Home Page
function loadCategories() {
    const categoriesGrid = document.getElementById('categoriesGrid');
    if (!categoriesGrid) return;
    
    const categories = JSON.parse(localStorage.getItem('restaurantCategories')) || [
        
    ];
    
    if (categories.length === 0) {
        localStorage.setItem('restaurantCategories', JSON.stringify(categories));
    }
    
    categoriesGrid.innerHTML = categories.filter(cat => !cat.parentId).map(category => `
        <a href="products.html?category=${category.id}" class="category-card">
            <div class="category-icon">${category.emoji || '📦'}</div>
            <h3>${category.name}</h3>
        </a>
    `).join('');
}

// Load Hero Carousel
let currentSlide = 0;
function loadHeroCarousel() {
    const heroCarousel = document.getElementById('heroCarousel');
    const carouselDots = document.getElementById('carouselDots');
    if (!heroCarousel) return;
    
    const ads = JSON.parse(localStorage.getItem('restaurantAds')) || [];
    
    if (ads.length === 0) {
        // Default banners
        const defaultBanners = [
            { id: 1, title: 'Yangi Mahsulotlar', description: 'Eng yaxshi narxlarda', image: '', emoji: '🛍️' },
            { id: 2, title: 'Katta Chegirmalar', description: '50% gacha chegirma', image: '', emoji: '💰' },
            { id: 3, title: 'Tez Yetkazib Berish', description: '1-3 kun ichida', image: '', emoji: '🚚' }
        ];
        heroCarousel.innerHTML = defaultBanners.map(banner => `
            <div class="hero-banner-slide">
                <div class="hero-banner-content">
                    <h2>${banner.title}</h2>
                    <p>${banner.description}</p>
                    <a href="products.html" class="btn btn-primary">Ko'rish</a>
                </div>
                <div style="font-size: 10rem; opacity: 0.2; position: absolute; right: 10%; top: 50%; transform: translateY(-50%);">${banner.emoji}</div>
            </div>
        `).join('');
        
        if (carouselDots) {
            carouselDots.innerHTML = defaultBanners.map((_, i) => `
                <button class="carousel-dot ${i === 0 ? 'active' : ''}" data-slide="${i}"></button>
            `).join('');
        }
    } else {
        heroCarousel.innerHTML = ads.map(ad => `
            <div class="hero-banner-slide">
                ${ad.image ? `<img src="${ad.image}" alt="${ad.title}" loading="lazy" onload="this.style.opacity='1'">` : ''}
                <div class="hero-banner-content">
                    <h2>${ad.title}</h2>
                    <p>${ad.description || ''}</p>
                    ${ad.link ? `<a href="${ad.link}" class="btn btn-primary">Ko'rish</a>` : ''}
                </div>
            </div>
        `).join('');
        
        if (carouselDots) {
            carouselDots.innerHTML = ads.map((_, i) => `
                <button class="carousel-dot ${i === 0 ? 'active' : ''}" data-slide="${i}"></button>
            `).join('');
        }
        
        // Rasmlarni avtomatik o'lchamga moslash
        setTimeout(() => {
            const images = heroCarousel.querySelectorAll('img');
            images.forEach(img => {
                img.style.opacity = '0';
                img.style.transition = 'opacity 0.3s ease';
                if (img.complete) {
                    img.style.opacity = '1';
                } else {
                    img.onload = function() {
                        this.style.opacity = '1';
                    };
                }
            });
        }, 100);
    }
    
    // Setup carousel controls
    setupCarousel();
}

// Setup Carousel
function setupCarousel() {
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const carousel = document.getElementById('heroCarousel');
    const dots = document.querySelectorAll('.carousel-dot');
    
    if (!carousel) return;
    
    const slides = carousel.querySelectorAll('.hero-banner-slide');
    let currentSlide = 0;
    
    function showSlide(index) {
        if (slides.length === 0) return;
        currentSlide = (index + slides.length) % slides.length;
        carousel.style.transform = `translateX(-${currentSlide * 100}%)`;
        
        dots.forEach((dot, i) => {
            dot.classList.toggle('active', i === currentSlide);
        });
    }
    
    function nextSlide() {
        showSlide(currentSlide + 1);
    }
    
    function prevSlide() {
        showSlide(currentSlide - 1);
    }
    
    if (prevBtn) prevBtn.addEventListener('click', prevSlide);
    if (nextBtn) nextBtn.addEventListener('click', nextSlide);
    
    dots.forEach((dot, i) => {
        dot.addEventListener('click', () => showSlide(i));
    });
    
    // Auto slide every 3 seconds
    setInterval(nextSlide, 3000);
}

// Load Featured Products
function loadFeaturedProducts() {
    const featuredGrid = document.getElementById('featuredProducts');
    if (!featuredGrid) return;
    
    const featured = productsData.filter(p => p.isFeatured !== false).slice(0, 8);
    
    if (featured.length === 0) {
        featuredGrid.innerHTML = '<p class="empty-message">Hozircha tavsiya etilgan mahsulotlar yo\'q</p>';
        return;
    }
    
    featuredGrid.innerHTML = featured.map(product => renderProductCard(product)).join('');
}

// Load New Products
function loadNewProducts() {
    const newGrid = document.getElementById('newProducts');
    if (!newGrid) return;
    
    // Eng oxirgi qo'shilgan 10 ta mahsulotni olish
    // Mahsulotlarni id yoki createdAt bo'yicha teskari tartiblash (eng yangisi birinchi)
    const sortedProducts = [...productsData].sort((a, b) => {
        // Agar createdAt bo'lsa, uni ishlatish
        if (a.createdAt && b.createdAt) {
            return new Date(b.createdAt) - new Date(a.createdAt);
        }
        // Aks holda id bo'yicha tartiblash (eng katta id = eng yangi)
        return (b.id || 0) - (a.id || 0);
    });
    
    // Eng oxirgi 10 ta mahsulotni olish
    const newProducts = sortedProducts.slice(0, 10);
    
    if (newProducts.length === 0) {
        newGrid.innerHTML = '<p class="empty-message">Hozircha yangi mahsulotlar yo\'q</p>';
        return;
    }
    
    newGrid.innerHTML = newProducts.map(product => renderProductCard(product)).join('');
}

// Render Product Card
function renderProductCard(product) {
    const discountedProducts = JSON.parse(localStorage.getItem('discountedProducts')) || [];
    // Avval productId bo'yicha qidirish
    let discount = discountedProducts.find(d => {
        const dId = typeof d.productId === 'string' ? parseInt(d.productId) : d.productId;
        const pId = typeof product.id === 'string' ? parseInt(product.id) : product.id;
        return dId === pId || dId == pId || String(dId) === String(pId);
    });
    
    // Agar topilmasa, boshomborId orqali qidirish
    if (!discount && product.boshomborId) {
        discount = discountedProducts.find(d => {
            const dBoshomborId = d.boshomborId ? (typeof d.boshomborId === 'string' ? parseInt(d.boshomborId) : d.boshomborId) : null;
            const pBoshomborId = typeof product.boshomborId === 'string' ? parseInt(product.boshomborId) : product.boshomborId;
            return dBoshomborId === pBoshomborId || dBoshomborId == pBoshomborId;
        });
    }
    
    // Agar hali ham topilmasa, productName orqali qidirish
    if (!discount && product.name) {
        discount = discountedProducts.find(d => {
            const dName = (d.productName || '').trim().toLowerCase();
            const pName = (product.name || '').trim().toLowerCase();
            return dName && pName && dName === pName;
        });
    }
    
    // Admin paneldan kelgan newPrice ni ishlatish, agar yo'q bo'lsa hisoblash
    const discountPrice = discount ? (discount.newPrice || Math.round((discount.originalPrice || product.price) * (1 - discount.discountPercent / 100))) : null;
    
    // Boshombor dan ostatkani olish
    const stock = getProductStock(product.name);
    const stockDisplay = stock > 0 ? stock : 0;
    const stockClass = stock <= 0 ? 'style="color: #ef4444; font-weight: 600;"' : 'style="color: #10b981; font-weight: 600;"';
    
    // Rasmni ko'rsatish - agar rasm bo'lsa va to'g'ri bo'lsa, rasmni ko'rsatish, aks holda emoji
    const imageDisplay = product.image && product.image.trim() !== '' 
        ? `<img src="${product.image}" alt="${product.name}" style="width: 100%; height: 100%; object-fit: cover;" 
                 onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
           <div style="display: none; font-size: 4rem; width: 100%; height: 100%; align-items: center; justify-content: center;">${product.emoji || '📦'}</div>`
        : `<div style="font-size: 4rem; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;">${product.emoji || '📦'}</div>`;
    
    return `
        <div class="product-card" onclick="viewProduct(${product.id})">
            ${discount ? `<div class="product-badge">-${discount.discountPercent}%</div>` : ''}
            <div class="product-image">
                ${imageDisplay}
            </div>
            <div class="product-info">
                <h3 class="product-name">${product.name}</h3>
                <p style="color: var(--text-light); font-size: 0.9rem; margin-bottom: 1rem;">${product.description || ''}</p>
                <div class="product-price">
                    ${discountPrice ? `<span class="product-price-old">${formatPrice(product.price)} so'm</span>` : ''}
                    <span class="product-price-current">${formatPrice(discountPrice || product.price)} so'm</span>
                </div>
                <p ${stockClass} style="margin-top: 0.5rem; font-size: 0.85rem;">
                    📦 Omborda: ${stockDisplay} ta
                </p>
                <button class="btn btn-primary" style="width: 100%; margin-top: 1rem;" onclick="event.stopPropagation(); addToCart(${product.id})">
                    Savatga qo'shish
                </button>
            </div>
        </div>
    `;
}

// View Product
function viewProduct(productId) {
    // For now, just add to cart or show details
    // Can be extended to show product detail page
    const product = productsData.find(p => p.id === productId);
    if (product) {
        addToCart(productId);
    }
}

// Setup Search
function setupSearch() {
    const searchInput = document.getElementById('searchInput');
    const searchBtn = document.getElementById('searchBtn');
    
    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                performSearch();
            }
        });
    }
    
    if (searchBtn) {
        searchBtn.addEventListener('click', performSearch);
    }
}

// Perform Search
function performSearch() {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return;
    
    const query = searchInput.value.trim();
    if (query) {
        window.location.href = `products.html?search=${encodeURIComponent(query)}`;
    }
}

// Load Discounted Products for Home Page
function loadDiscountedProducts() {
    const discountsCarousel = document.getElementById('discountsCarousel');
    const discountedCarousel = document.getElementById('discountedCarousel');
    const carousel = discountedCarousel || discountsCarousel;
    
    if (!carousel) {
        return;
    }
    
    // Admin paneldan chegirmadagi mahsulotlarni olish
    const discountedProducts = JSON.parse(localStorage.getItem('discountedProducts')) || [];
    
    if (discountedProducts.length === 0) {
        if (carousel) {
            carousel.innerHTML = '<p class="empty-message">Hozircha chegirmadagi mahsulotlar yo\'q</p>';
        }
        return;
    }
    
    // Mahsulotlarni storeProducts dan olish (admin panel asosiy manba)
    const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
    const storedMenu = JSON.parse(localStorage.getItem('restaurantMenu')) || [];
    
    // storeProducts ni ustun qo'yish, agar bo'sh bo'lsa restaurantMenu dan olish
    let allProducts = storedProducts.length > 0 ? storedProducts : storedMenu;
    
    // Agar productsData mavjud bo'lsa, uni ham tekshirish
    if (productsData && productsData.length > 0) {
        // productsData va allProducts ni birlashtirish (duplikatlarni olib tashlash)
        const allProductsMap = new Map();
        allProducts.forEach(p => allProductsMap.set(p.id, p));
        productsData.forEach(p => {
            if (!allProductsMap.has(p.id)) {
                allProductsMap.set(p.id, p);
            }
        });
        allProducts = Array.from(allProductsMap.values());
    }
    
    // Agar hali ham mahsulotlar yo'q bo'lsa, yana bir bor yuklash
    if (allProducts.length === 0) {
        loadProductsData();
        syncMenuData();
        const storedProducts2 = JSON.parse(localStorage.getItem('storeProducts')) || [];
        const storedMenu2 = JSON.parse(localStorage.getItem('restaurantMenu')) || [];
        allProducts = storedProducts2.length > 0 ? storedProducts2 : storedMenu2;
    }
    
    // Chegirmadagi mahsulotlarni topish - ID ni turini tekshirish
    const discounted = discountedProducts.map(d => {
        // ID ni number ga o'girish (agar string bo'lsa)
        const productId = typeof d.productId === 'string' ? parseInt(d.productId) : d.productId;
        const boshomborId = d.boshomborId ? (typeof d.boshomborId === 'string' ? parseInt(d.boshomborId) : d.boshomborId) : null;
        
        // Avval allProducts dan qidirish - ID ni turini tekshirish
        let product = allProducts.find(p => {
            const pId = typeof p.id === 'string' ? parseInt(p.id) : p.id;
            // Number va string ID larni solishtirish
            return pId === productId || pId == productId || String(pId) === String(productId);
        });
        
        // Agar topilmasa, boshomborId orqali qidirish
        if (!product && boshomborId) {
            product = allProducts.find(p => {
                const pBoshomborId = p.boshomborId ? (typeof p.boshomborId === 'string' ? parseInt(p.boshomborId) : p.boshomborId) : null;
                return pBoshomborId === boshomborId || pBoshomborId == boshomborId;
            });
        }
        
        // Agar topilmasa, productName orqali qidirish
        if (!product && d.productName) {
            const dName = (d.productName || '').trim().toLowerCase();
            product = allProducts.find(p => {
                const pName = (p.name || '').trim().toLowerCase();
                return pName && dName && pName === dName;
            });
        }
        
        // Agar topilmasa, productsData dan qidirish
        if (!product && productsData && productsData.length > 0) {
            product = productsData.find(p => {
                const pId = typeof p.id === 'string' ? parseInt(p.id) : p.id;
                return pId === productId || pId == productId || String(pId) === String(productId);
            });
            
            // productsData dan ham boshomborId orqali qidirish
            if (!product && boshomborId && productsData) {
                product = productsData.find(p => {
                    const pBoshomborId = p.boshomborId ? (typeof p.boshomborId === 'string' ? parseInt(p.boshomborId) : p.boshomborId) : null;
                    return pBoshomborId === boshomborId || pBoshomborId == boshomborId;
                });
            }
            
            // productsData dan ham productName orqali qidirish
            if (!product && d.productName && productsData) {
                const dName = (d.productName || '').trim().toLowerCase();
                product = productsData.find(p => {
                    const pName = (p.name || '').trim().toLowerCase();
                    return pName && dName && pName === dName;
                });
            }
        }
        
        // Agar hali ham topilmasa, ID ni to'g'ridan-to'g'ri solishtirish
        if (!product) {
            product = allProducts.find(p => p.id == productId || p.id === productId);
        }
        
        // Agar hali ham topilmasa va productName mavjud bo'lsa, virtual product yaratish
        if (!product && d.productName) {
            product = {
                id: productId,
                name: d.productName,
                emoji: '📦',
                description: '',
                price: d.originalPrice || 0,
                image: null
            };
        }
        
        return { ...d, product };
    }).filter(d => d.product); // Faqat product bo'lganlarini ko'rsatish
    
    if (discounted.length === 0) {
        // Agar chegirmalar bor lekin mahsulotlar topilmasa, xabar ko'rsatish
        if (carousel) {
            carousel.innerHTML = '<p class="empty-message" style="text-align: center; padding: 2rem;">Chegirmadagi mahsulotlar topilmadi. Iltimos, sahifani yangilang.</p>';
        }
        return;
    }
    
    // Chegirmadagi mahsulotlarni ko'rsatish
    if (!carousel) {
        return;
    }
    
    carousel.innerHTML = discounted.map(d => {
        // Admin paneldan kelgan newPrice ni ishlatish, agar yo'q bo'lsa hisoblash
        const discountPrice = d.newPrice || Math.round((d.originalPrice || d.product.price) * (1 - d.discountPercent / 100));
        const originalPrice = d.originalPrice || d.product.price;
        
        // Boshombor dan ostatkani olish
        const stock = typeof getProductStock === 'function' ? getProductStock(d.product.name) : 0;
        const stockDisplay = stock > 0 ? stock : 0;
        const stockClass = stock <= 0 ? 'style="color: #ef4444; font-weight: 600;"' : 'style="color: #10b981; font-weight: 600;"';
        
        // Rasmni ko'rsatish - agar rasm bo'lsa va to'g'ri bo'lsa, rasmni ko'rsatish, aks holda emoji
        const productImage = d.product.image && d.product.image.trim() !== '' 
            ? `<img src="${d.product.image}" alt="${d.product.name}" style="width: 100%; height: 100%; object-fit: cover;" 
                     onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
               <div style="display: none; font-size: 4rem; width: 100%; height: 100%; align-items: center; justify-content: center;">${d.product.emoji || '📦'}</div>`
            : `<div style="font-size: 4rem; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;">${d.product.emoji || '📦'}</div>`;
        
        return `
            <div class="product-card" onclick="viewProduct(${d.product.id})">
                <div class="product-badge">-${d.discountPercent}%</div>
                <div class="product-image">
                    ${productImage}
                </div>
                <div class="product-info">
                    <h3 class="product-name">${d.product.name}</h3>
                    <p style="color: var(--text-light); font-size: 0.9rem; margin-bottom: 1rem;">${d.product.description || ''}</p>
                    <div class="product-price">
                        <span class="product-price-old">${formatPrice(originalPrice)} so'm</span>
                        <span class="product-price-current">${formatPrice(discountPrice)} so'm</span>
                    </div>
                    <p ${stockClass} style="margin-top: 0.5rem; font-size: 0.85rem;">
                        📦 Omborda: ${stockDisplay} ta
                    </p>
                    <button class="btn btn-primary" style="width: 100%; margin-top: 1rem;" onclick="event.stopPropagation(); addToCart(${d.product.id})">
                        Savatga qo'shish
                    </button>
                </div>
            </div>
        `;
    }).join('');
    
    // Initialize carousel if it's the new discounted carousel
    if (discountedCarousel && discounted.length > 0) {
        initDiscountedCarousel();
    }
}

// Initialize Discounted Products Carousel
let currentDiscountIndex = 0;
function initDiscountedCarousel() {
    const carousel = document.getElementById('discountedCarousel');
    const prevBtn = document.getElementById('prevDiscountBtn');
    const nextBtn = document.getElementById('nextDiscountBtn');
    
    if (!carousel || !prevBtn || !nextBtn) return;
    
    const cards = carousel.querySelectorAll('.product-card');
    if (cards.length === 0) return;
    
    const cardsPerView = window.innerWidth > 1200 ? 4 : window.innerWidth > 768 ? 3 : 2;
    const maxIndex = Math.max(0, cards.length - cardsPerView);
    
    function updateCarousel() {
        const offset = -currentDiscountIndex * (100 / cardsPerView);
        carousel.style.transform = `translateX(${offset}%)`;
        
        prevBtn.style.opacity = currentDiscountIndex === 0 ? '0.5' : '1';
        prevBtn.style.pointerEvents = currentDiscountIndex === 0 ? 'none' : 'auto';
        
        nextBtn.style.opacity = currentDiscountIndex >= maxIndex ? '0.5' : '1';
        nextBtn.style.pointerEvents = currentDiscountIndex >= maxIndex ? 'none' : 'auto';
    }
    
    prevBtn.addEventListener('click', () => {
        if (currentDiscountIndex > 0) {
            currentDiscountIndex--;
            updateCarousel();
        }
    });
    
    nextBtn.addEventListener('click', () => {
        if (currentDiscountIndex < maxIndex) {
            currentDiscountIndex++;
            updateCarousel();
        }
    });
    
    // Auto-scroll every 5 seconds
    let autoScrollInterval = setInterval(() => {
        if (currentDiscountIndex < maxIndex) {
            currentDiscountIndex++;
        } else {
            currentDiscountIndex = 0;
        }
        updateCarousel();
    }, 5000);
    
    // Pause on hover
    const carouselWrapper = carousel.closest('.discounted-carousel-wrapper');
    if (carouselWrapper) {
        carouselWrapper.addEventListener('mouseenter', () => {
            clearInterval(autoScrollInterval);
        });
        carouselWrapper.addEventListener('mouseleave', () => {
            autoScrollInterval = setInterval(() => {
                if (currentDiscountIndex < maxIndex) {
                    currentDiscountIndex++;
                } else {
                    currentDiscountIndex = 0;
                }
                updateCarousel();
            }, 5000);
        });
    }
    
    // Handle window resize
    window.addEventListener('resize', () => {
        const newCardsPerView = window.innerWidth > 1200 ? 4 : window.innerWidth > 768 ? 3 : 2;
        const newMaxIndex = Math.max(0, cards.length - newCardsPerView);
        if (currentDiscountIndex > newMaxIndex) {
            currentDiscountIndex = newMaxIndex;
        }
        updateCarousel();
    });
    
    updateCarousel();
}

// Format Price
function formatPrice(price) {
    return new Intl.NumberFormat('uz-UZ').format(price);
}

// Show Error
function showError(formId, message) {
    const form = document.getElementById(formId);
    let errorDiv = form.querySelector('.error-message');
    
    if (!errorDiv) {
        errorDiv = document.createElement('div');
        errorDiv.className = 'error-message';
        form.insertBefore(errorDiv, form.firstChild);
    }
    
    errorDiv.textContent = message;
    errorDiv.classList.add('show');
    
    setTimeout(() => {
        errorDiv.classList.remove('show');
    }, 5000);
}

// Update User Info
function updateUserInfo() {
    if (currentUser) {
        const userInfoNav = document.getElementById('userInfoNav');
        const userInfo = document.querySelector('.user-info');
        if (userInfoNav && userInfo) {
            userInfoNav.style.display = 'flex';
            userInfo.textContent = `Salom, ${currentUser.name}`;
        }
    } else {
        const userInfoNav = document.getElementById('userInfoNav');
        if (userInfoNav) {
            userInfoNav.style.display = 'none';
        }
    }
}

// Logout
function logout() {
    if (confirm('Tizimdan chiqmoqchimisiz?')) {
        currentUser = null;
        localStorage.removeItem('currentUser');
        updateUserInfo();
        showNotification('Tizimdan chiqdingiz!');
        // Redirect to index.html (login/register page)
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 500);
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // Category buttons
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            const category = e.target.dataset.category;
            renderMenu(category);
        });
    });

    // Cart link
    document.querySelector('.cart-link')?.addEventListener('click', (e) => {
        e.preventDefault();
        openCart();
    });

    // Close cart
    document.getElementById('closeCart')?.addEventListener('click', closeCart);

    // Checkout
    document.getElementById('checkoutBtn')?.addEventListener('click', checkout);

    // Contact form
    document.getElementById('contactForm')?.addEventListener('submit', handleContactForm);

    // Mobile menu
    document.getElementById('hamburger')?.addEventListener('click', toggleMobileMenu);

    // Close cart on outside click
    document.getElementById('cartModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'cartModal') {
            closeCart();
        }
    });
}

// Render Menu
function renderMenu(category = 'all') {
    const menuGrid = document.getElementById('menuGrid');
    if (!menuGrid) return;
    
    // Load categories
    const categories = JSON.parse(localStorage.getItem('restaurantCategories')) || [];
    
    // Render category tabs
    const categoryTabs = document.getElementById('categoryTabs');
    if (categoryTabs) {
        let tabsHtml = '<button class="category-btn ' + (category === 'all' ? 'active' : '') + '" data-category="all">Hammasi</button>';
        
        // Get root categories (no parent)
        const rootCategories = categories.filter(cat => !cat.parentId);
        
        rootCategories.forEach(cat => {
            const isActive = typeof category === 'number' && category === cat.id;
            tabsHtml += `<button class="category-btn ${isActive ? 'active' : ''}" data-category="${cat.id}">${cat.emoji} ${cat.name}</button>`;
        });
        
        categoryTabs.innerHTML = tabsHtml;
        
        // Add event listeners
        categoryTabs.querySelectorAll('.category-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                categoryTabs.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                const catId = e.target.dataset.category;
                renderMenu(catId === 'all' ? 'all' : parseInt(catId));
            });
        });
    }

    // Filter menu items
    let filteredMenu = [];
    
    if (category === 'all') {
        filteredMenu = menuData;
    } else if (typeof category === 'number') {
        // Filter by category ID
        filteredMenu = menuData.filter(item => {
            // Get item's category ID (can be string or number)
            const itemCategoryId = item.categoryId || item.category;
            
            // Convert to number for comparison
            const itemCatIdNum = typeof itemCategoryId === 'string' ? parseInt(itemCategoryId) : itemCategoryId;
            
            // Direct match
            if (itemCatIdNum === category) {
                return true;
            }
            
            // Check if item belongs to a subcategory of this category
            const itemCategory = categories.find(c => {
                const catId = typeof c.id === 'string' ? parseInt(c.id) : c.id;
                return catId === itemCatIdNum;
            });
            
            if (itemCategory && itemCategory.parentId) {
                const parentId = typeof itemCategory.parentId === 'string' ? parseInt(itemCategory.parentId) : itemCategory.parentId;
                if (parentId === category) {
                    return true;
                }
            }
            
            return false;
        });
    } else {
        // Legacy string category support
        filteredMenu = menuData.filter(item => item.category === category);
    }

    if (filteredMenu.length === 0) {
        menuGrid.innerHTML = '<p class="empty-message" style="text-align: center; padding: 2rem; color: var(--text-light);">Bu kategoriyada hozircha mahsulotlar yo\'q</p>';
    } else {
        menuGrid.innerHTML = filteredMenu.map(item => {
            // Chegirma narxini topish
            const discountedProducts = JSON.parse(localStorage.getItem('discountedProducts')) || [];
            // Avval productId bo'yicha qidirish
            let discount = discountedProducts.find(d => {
                const dId = typeof d.productId === 'string' ? parseInt(d.productId) : d.productId;
                const pId = typeof item.id === 'string' ? parseInt(item.id) : item.id;
                return dId === pId || dId == pId || String(dId) === String(pId);
            });
            
            // Agar topilmasa, boshomborId orqali qidirish
            if (!discount && item.boshomborId) {
                discount = discountedProducts.find(d => {
                    const dBoshomborId = d.boshomborId ? (typeof d.boshomborId === 'string' ? parseInt(d.boshomborId) : d.boshomborId) : null;
                    const pBoshomborId = typeof item.boshomborId === 'string' ? parseInt(item.boshomborId) : item.boshomborId;
                    return dBoshomborId === pBoshomborId || dBoshomborId == pBoshomborId;
                });
            }
            
            // Agar hali ham topilmasa, productName orqali qidirish
            if (!discount && item.name) {
                discount = discountedProducts.find(d => {
                    const dName = (d.productName || '').trim().toLowerCase();
                    const pName = (item.name || '').trim().toLowerCase();
                    return dName && pName && dName === pName;
                });
            }
            // Admin paneldan kelgan newPrice ni ishlatish, agar yo'q bo'lsa hisoblash
            const discountPrice = discount ? (discount.newPrice || Math.round((discount.originalPrice || item.price) * (1 - discount.discountPercent / 100))) : null;
            
            // Boshombor dan ostatkani olish
            const stock = getProductStock(item.name);
            const stockDisplay = stock > 0 ? stock : 0;
            const stockClass = stock <= 0 ? 'style="color: #ef4444; font-weight: 600;"' : 'style="color: #10b981; font-weight: 600;"';
            return `
            <div class="menu-item" data-id="${item.id}" style="position: relative;">
                ${discount ? `<div class="product-badge" style="position: absolute; top: 10px; right: 10px; background: #ef4444; color: white; padding: 0.3rem 0.6rem; border-radius: 5px; font-size: 0.8rem; font-weight: bold; z-index: 10;">-${discount.discountPercent}%</div>` : ''}
                <div class="menu-item-image">${item.emoji}</div>
                <div class="menu-item-content">
                    <h3 class="menu-item-title">${item.name}</h3>
                    <p class="menu-item-description">${item.description}</p>
                    <p ${stockClass} style="margin-top: 0.5rem; font-size: 0.85rem;">
                        📦 Omborda: ${stockDisplay} ta
                    </p>
                    <div class="menu-item-footer">
                        <div class="menu-item-price">
                            <div style="display: flex; flex-direction: column; align-items: flex-start; gap: 0.25rem;">
                                ${discountPrice ? `<span style="text-decoration: line-through; color: var(--text-light); font-size: 0.85rem; opacity: 0.7;">${formatPrice(item.price)} so'm</span>` : ''}
                                <span style="color: var(--primary-color); font-weight: bold; font-size: 1.2rem;">${formatPrice(discountPrice || item.price)} so'm</span>
                            </div>
                        </div>
                        <button class="add-to-cart-btn" onclick="addToCart(${item.id})">
                            Savatga qo'shish
                        </button>
                    </div>
                </div>
            </div>
        `;
        }).join('');
    }
}

// Boshombor dan ostatkani olish funksiyasi
function getProductStock(productName) {
    try {
        const STORAGE_KEY = 'account-book-records-v1';
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return 0;
        
        const boshomborState = JSON.parse(raw);
        const goods = Array.isArray(boshomborState.goods) ? boshomborState.goods : [];
        
        // Tovar nomi bo'yicha ostatkani hisoblash
        let stock = 0;
        goods.forEach(item => {
            if (item.name && item.name.toLowerCase() === productName.toLowerCase()) {
                stock += Number(item.qty || 0);
            }
        });
        
        return stock;
    } catch (error) {
        console.error('Ostatkani olishda xatolik:', error);
        return 0;
    }
}

// Add to Cart
function addToCart(itemId) {
    const item = menuData.find(i => i.id === itemId);
    if (!item) return;

    // Chegirma narxini topish
    const discountedProducts = JSON.parse(localStorage.getItem('discountedProducts')) || [];
    // Avval productId bo'yicha qidirish
    let discount = discountedProducts.find(d => {
        const dId = typeof d.productId === 'string' ? parseInt(d.productId) : d.productId;
        const pId = typeof itemId === 'string' ? parseInt(itemId) : itemId;
        return dId === pId || dId == pId || String(dId) === String(pId);
    });
    
    // Agar topilmasa, boshomborId orqali qidirish
    if (!discount && item && item.boshomborId) {
        discount = discountedProducts.find(d => {
            const dBoshomborId = d.boshomborId ? (typeof d.boshomborId === 'string' ? parseInt(d.boshomborId) : d.boshomborId) : null;
            const pBoshomborId = typeof item.boshomborId === 'string' ? parseInt(item.boshomborId) : item.boshomborId;
            return dBoshomborId === pBoshomborId || dBoshomborId == pBoshomborId;
        });
    }
    
    // Agar hali ham topilmasa, productName orqali qidirish
    if (!discount && item && item.name) {
        discount = discountedProducts.find(d => {
            const dName = (d.productName || '').trim().toLowerCase();
            const pName = (item.name || '').trim().toLowerCase();
            return dName && pName && dName === pName;
        });
    }
    
    // Agar chegirma bo'lsa, chegirma narxini ishlatish, aks holda oddiy narxni
    let finalPrice = item.price;
    if (discount) {
        // Admin paneldan kelgan newPrice ni ishlatish, agar yo'q bo'lsa hisoblash
        finalPrice = discount.newPrice || Math.round((discount.originalPrice || item.price) * (1 - discount.discountPercent / 100));
    }

    // Ostatkani tekshirish
    const stock = getProductStock(item.name);
    const existingItem = cart.find(i => i.id === itemId);
    const requestedQuantity = existingItem ? existingItem.quantity + 1 : 1;
    
    if (stock < requestedQuantity) {
        showNotification(`❌ "${item.name}" uchun ostatka yetarli emas! Mavjud: ${stock} ta`, 'error');
        return;
    }

    if (existingItem) {
        existingItem.quantity += 1;
        // Chegirma narxini yangilash (agar chegirma qo'shilgan bo'lsa)
        if (discount) {
            existingItem.price = finalPrice;
        }
    } else {
        cart.push({ 
            ...item, 
            price: finalPrice, // Chegirma narxini ishlatish
            quantity: 1 
        });
    }

    saveCart();
    updateCartCount();
    renderCart();
    showNotification(`${item.name} savatga qo'shildi!`);
}

// Remove from Cart
function removeFromCart(itemId) {
    cart = cart.filter(item => item.id !== itemId);
    saveCart();
    updateCartCount();
    renderCart();
}

// Update Quantity
function updateQuantity(itemId, change) {
    const item = cart.find(i => i.id === itemId);
    if (!item) return;

    const newQuantity = item.quantity + change;
    
    // Agar miqdor oshirilayotgan bo'lsa, ostatkani tekshirish
    if (change > 0) {
        const stock = getProductStock(item.name);
        if (stock < newQuantity) {
            showNotification(`❌ "${item.name}" uchun ostatka yetarli emas! Mavjud: ${stock} ta`, 'error');
            return;
        }
    }

    item.quantity = newQuantity;
    if (item.quantity <= 0) {
        removeFromCart(itemId);
        return;
    }

    saveCart();
    updateCartCount();
    renderCart();
}

// Save Cart to LocalStorage
function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
}

// Update Cart Count
function updateCartCount() {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    const cartCount = document.getElementById('cartCount');
    if (cartCount) {
        cartCount.textContent = count;
    }
}

// Open Cart
function openCart() {
    const cartModal = document.getElementById('cartModal');
    if (cartModal) {
        cartModal.classList.add('active');
        renderCart();
    }
}

// Close Cart
function closeCart() {
    const cartModal = document.getElementById('cartModal');
    if (cartModal) {
        cartModal.classList.remove('active');
    }
}

// Render Cart
function renderCart() {
    const cartItems = document.getElementById('cartItems');
    const cartTotal = document.getElementById('cartTotal');
    
    if (!cartItems) return;

    if (cart.length === 0) {
        cartItems.innerHTML = '<p class="empty-cart">Savat bo\'sh</p>';
        if (cartTotal) cartTotal.textContent = '0';
        return;
    }

    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    cartItems.innerHTML = cart.map(item => `
        <div class="cart-item">
            <div class="cart-item-info">
                <h4>${item.emoji} ${item.name}</h4>
                <p class="cart-item-price">${item.price.toLocaleString()} so'm x ${item.quantity}</p>
            </div>
            <div class="cart-item-actions">
                <button class="quantity-btn" onclick="updateQuantity(${item.id}, -1)">-</button>
                <span>${item.quantity}</span>
                <button class="quantity-btn" onclick="updateQuantity(${item.id}, 1)">+</button>
                <button class="remove-item-btn" onclick="removeFromCart(${item.id})">O'chirish</button>
            </div>
        </div>
    `).join('');

    if (cartTotal) {
        cartTotal.textContent = total.toLocaleString();
    }
}

// Checkout
function checkout() {
    if (cart.length === 0) {
        alert('Savat bo\'sh!');
        return;
    }

    if (!currentUser) {
        alert('Iltimos, avval tizimga kiring!');
        showAuthModal();
        return;
    }

    // Barcha tovarlar uchun ostatkani tekshirish
    const outOfStockItems = [];
    for (const item of cart) {
        const stock = getProductStock(item.name);
        if (stock < item.quantity) {
            outOfStockItems.push({
                name: item.name,
                requested: item.quantity,
                available: stock
            });
        }
    }

    // Agar ostatka yetarli bo'lmagan tovarlar bo'lsa
    if (outOfStockItems.length > 0) {
        let message = 'Quyidagi tovarlar uchun ostatka yetarli emas:\n\n';
        outOfStockItems.forEach(item => {
            message += `• ${item.name}: So'ralgan ${item.requested} ta, Mavjud ${item.available} ta\n`;
        });
        message += '\nIltimos, miqdorni kamaytiring yoki tovarni savatdan olib tashlang.';
        alert(message);
        return;
    }

    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const confirmOrder = confirm(`Buyurtma berishni tasdiqlaysizmi?\n\nJami: ${total.toLocaleString()} so'm`);
    
    if (confirmOrder) {
        // Create order with user info
        const order = {
            id: Date.now(),
            customerName: currentUser.name,
            customerPhone: currentUser.phone,
            customerId: currentUser.id,
            items: cart.map(item => ({
                name: item.name,
                quantity: item.quantity,
                price: item.price
            })),
            total: total,
            status: 'pending',
            createdAt: new Date().toISOString()
        };

        // Save to completed orders (for admin dashboard)
        let completedOrders = JSON.parse(localStorage.getItem('completedOrders')) || [];
        completedOrders.push(order);
        localStorage.setItem('completedOrders', JSON.stringify(completedOrders));

        alert('Buyurtmangiz qabul qilindi! Tez orada siz bilan bog\'lanamiz.');
        cart = [];
        saveCart();
        updateCartCount();
        renderCart();
        closeCart();
        loadMyOrders(); // Refresh orders list
    }
}

// Handle Contact Form
function handleContactForm(e) {
    e.preventDefault();
    alert('Xabaringiz yuborildi! Tez orada siz bilan bog\'lanamiz.');
    e.target.reset();
}

// Toggle Mobile Menu
function toggleMobileMenu() {
    const navMenu = document.getElementById('navMenu');
    const hamburger = document.getElementById('hamburger');
    if (navMenu) {
        navMenu.classList.toggle('active');
    }
    if (hamburger) {
        hamburger.classList.toggle('active');
    }
    // Prevent body scroll when menu is open and add overlay
    if (navMenu && navMenu.classList.contains('active')) {
        document.body.style.overflow = 'hidden';
        document.body.classList.add('menu-open');
    } else {
        document.body.style.overflow = '';
        document.body.classList.remove('menu-open');
    }
}

// Close mobile menu when clicking outside
document.addEventListener('click', function(e) {
    const navMenu = document.getElementById('navMenu');
    const hamburger = document.getElementById('hamburger');
    
    if (navMenu && navMenu.classList.contains('active')) {
        // If click is outside menu and hamburger
        if (!navMenu.contains(e.target) && (!hamburger || !hamburger.contains(e.target))) {
            navMenu.classList.remove('active');
            if (hamburger) {
                hamburger.classList.remove('active');
            }
            document.body.style.overflow = '';
            document.body.classList.remove('menu-open');
        }
    }
});

// Close mobile menu when clicking on nav links
document.addEventListener('DOMContentLoaded', function() {
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', function() {
            const navMenu = document.getElementById('navMenu');
            const hamburger = document.getElementById('hamburger');
            if (navMenu) {
                navMenu.classList.remove('active');
            }
            if (hamburger) {
                hamburger.classList.remove('active');
            }
            document.body.style.overflow = '';
            document.body.classList.remove('menu-open');
        });
    });
});

// Smooth Scroll
function setupSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
                // Close mobile menu
                const navMenu = document.getElementById('navMenu');
                const hamburger = document.getElementById('hamburger');
                if (navMenu) {
                    navMenu.classList.remove('active');
                }
                if (hamburger) {
                    hamburger.classList.remove('active');
                }
                document.body.style.overflow = '';
                document.body.classList.remove('menu-open');
            }
        });
    });
}

// Load My Orders
function loadMyOrders() {
    if (!currentUser) {
        const ordersList = document.getElementById('myOrdersList');
        if (ordersList) {
            ordersList.innerHTML = '<p class="empty-message">Iltimos, avval tizimga kiring</p>';
        }
        return;
    }

    const ordersList = document.getElementById('myOrdersList');
    if (!ordersList) return;

    // Get all orders from completedOrders that belong to current user
    const allOrders = JSON.parse(localStorage.getItem('completedOrders')) || [];
    const myOrders = allOrders.filter(order => order.customerId === currentUser.id);

    if (myOrders.length === 0) {
        ordersList.innerHTML = '<p class="empty-message">Sizda hozircha zakazlar yo\'q</p>';
        return;
    }

    // Sort by date (newest first)
    const sortedOrders = [...myOrders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    ordersList.innerHTML = sortedOrders.map(order => {
        const statusText = getOrderStatusText(order.status);
        const statusClass = order.status;
        
        return `
            <div class="order-card-user">
                <div class="order-header-user">
                    <div>
                        <div class="order-id-user">Zakaz #${order.id}</div>
                        <div class="order-date-user">${formatDate(order.createdAt)}</div>
                    </div>
                    <span class="order-status-user ${statusClass}">${statusText}</span>
                </div>
                <div class="order-items-user">
                    ${order.items.map(item => `
                        <div class="order-item-user">
                            <span>${item.name} x ${item.quantity}</span>
                            <span>${formatPrice(item.price * item.quantity)} so'm</span>
                        </div>
                    `).join('')}
                </div>
                <div class="order-total-user">
                    <span>Jami:</span>
                    <span>${formatPrice(order.total)} so'm</span>
                </div>
            </div>
        `;
    }).join('');
}

// Get Order Status Text
function getOrderStatusText(status) {
    const statuses = {
        pending: 'Kutilmoqda',
        preparing: 'Tayyorlanmoqda',
        ready: 'Tayyor',
        completed: 'Bajarilgan'
    };
    return statuses[status] || status;
}

// Format Date
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('uz-UZ', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Format Price
function formatPrice(price) {
    return price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

// Load Ads
function loadAds() {
    const adsCarousel = document.getElementById('adsCarousel');
    if (!adsCarousel) return;
    
    const ads = JSON.parse(localStorage.getItem('restaurantAds')) || [];
    
    if (ads.length === 0) {
        adsCarousel.innerHTML = '<div class="ad-slide active"><div class="ad-slide-content"><div class="ad-emoji">🍽️</div><h3>B1 Restaurant</h3><p>Mazali taomlar va ajoyib xizmat</p></div></div>';
        // Clear rotation interval if no ads
        clearInterval(window.adsRotationInterval);
        return;
    }
    
    adsCarousel.innerHTML = ads.map((ad, index) => `
        <div class="ad-slide ${index === 0 ? 'active' : ''}" data-link="${ad.link || ''}">
            <div class="ad-slide-content">
                ${ad.image.startsWith('http') || ad.image.startsWith('data:') ? 
                    `<img src="${ad.image}" alt="${ad.title}" class="ad-image-responsive">` : 
                    `<div class="ad-emoji">${ad.image}</div>`
                }
                ${ad.title ? `<h3>${ad.title}</h3>` : ''}
                ${ad.description ? `<p>${ad.description}</p>` : ''}
            </div>
        </div>
    `).join('');
    
    // Add click event to slides
    adsCarousel.querySelectorAll('.ad-slide').forEach(slide => {
        const link = slide.dataset.link;
        if (link) {
            slide.style.cursor = 'pointer';
            slide.addEventListener('click', () => window.open(link, '_blank'));
        }
    });
    
    // Start auto-rotation if multiple ads
    if (ads.length > 1) {
        clearInterval(window.adsRotationInterval);
        currentAdIndex = 0; // Reset index
        window.adsRotationInterval = setInterval(rotateAds, 2000); // Rotate every 2 seconds
    } else {
        clearInterval(window.adsRotationInterval);
    }
}

// Rotate Ads
let currentAdIndex = 0;
function rotateAds() {
    const slides = document.querySelectorAll('.ad-slide');
    if (slides.length <= 1) return;
    
    if (slides[currentAdIndex]) {
        slides[currentAdIndex].classList.remove('active');
    }
    currentAdIndex = (currentAdIndex + 1) % slides.length;
    if (slides[currentAdIndex]) {
        slides[currentAdIndex].classList.add('active');
    }
}

// Load Discounted Products
// Eski loadDiscountedProducts funksiyasi - o'chirildi, yangi funksiya 823-qatorda ishlatiladi

// Add to cart with discount price
function addToCartWithDiscount(productId, discountPrice) {
    const product = menuData.find(p => p.id === productId);
    if (!product) return;
    
    // Ostatkani tekshirish
    const stock = getProductStock(product.name);
    const cartItem = cart.find(item => item.id === productId);
    const requestedQuantity = cartItem ? cartItem.quantity + 1 : 1;
    
    if (stock < requestedQuantity) {
        showNotification(`❌ "${product.name}" uchun ostatka yetarli emas! Mavjud: ${stock} ta`, 'error');
        return;
    }
    
    if (cartItem) {
        cartItem.quantity++;
    } else {
        cart.push({
            ...product,
            price: discountPrice, // Use discounted price
            quantity: 1
        });
    }
    
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartCount();
    showNotification(`${product.name} savatga qo'shildi!`);
}

// Show Notification
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    const bgColor = type === 'error' ? '#ef4444' : '#10b981';
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: ${bgColor};
        color: white;
        padding: 1rem 2rem;
        border-radius: 10px;
        box-shadow: 0 5px 20px rgba(0,0,0,0.3);
        z-index: 3000;
        animation: slideIn 0.3s ease;
        max-width: 400px;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Add animations
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from {
            transform: translateX(400px);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    @keyframes slideOut {
        from {
            transform: translateX(0);
            opacity: 1;
        }
        to {
            transform: translateX(400px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// ============================================
// localStorage Export/Import Funksiyalari
// Bir brauzerdan boshqasiga ma'lumotlarni ko'chirish uchun
// ============================================

/**
 * Barcha localStorage ma'lumotlarini export qilish (JSON fayl sifatida)
 * @returns {void}
 */
function exportLocalStorageData() {
    try {
        const data = {};
        
        // Barcha localStorage kalitlarini olish
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key) {
                try {
                    // JSON sifatida parse qilishga harakat qilish
                    const value = localStorage.getItem(key);
                    data[key] = value;
                } catch (e) {
                    console.warn(`Kalit "${key}" ni export qilishda xatolik:`, e);
                }
            }
        }
        
        // JSON fayl sifatida yuklab olish
        const jsonString = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `b1store_backup_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        showNotification('Ma\'lumotlar muvaffaqiyatli eksport qilindi!');
        console.log('Export qilingan ma\'lumotlar:', data);
    } catch (error) {
        console.error('Export qilishda xatolik:', error);
        alert('Ma\'lumotlarni eksport qilishda xatolik yuz berdi: ' + error.message);
    }
}

/**
 * JSON fayldan localStorage ma'lumotlarini import qilish
 * @param {File} file - JSON fayl
 * @returns {Promise<void>}
 */
function importLocalStorageData(file) {
    return new Promise((resolve, reject) => {
        if (!file) {
            reject(new Error('Fayl tanlanmadi'));
            return;
        }
        
        const reader = new FileReader();
        
        reader.onload = function(e) {
            try {
                const data = JSON.parse(e.target.result);
                
                // Tasdiqlash
                const confirmMessage = `Bu fayl ${Object.keys(data).length} ta kalitni o'z ichiga oladi.\n\n` +
                                     `Hozirgi ma'lumotlar o'chirilib, yangi ma'lumotlar yuklanadi.\n\n` +
                                     `Davom etasizmi?`;
                
                if (!confirm(confirmMessage)) {
                    reject(new Error('Import bekor qilindi'));
                    return;
                }
                
                // Barcha localStorage'ni tozalash
                localStorage.clear();
                
                // Yangi ma'lumotlarni yuklash
                let importedCount = 0;
                for (const key in data) {
                    try {
                        localStorage.setItem(key, data[key]);
                        importedCount++;
                    } catch (e) {
                        console.warn(`Kalit "${key}" ni import qilishda xatolik:`, e);
                    }
                }
                
                showNotification(`Ma'lumotlar muvaffaqiyatli import qilindi! ${importedCount} ta kalit yuklandi.`);
                console.log('Import qilingan ma\'lumotlar:', data);
                
                // Sahifani qayta yuklash
                setTimeout(() => {
                    window.location.reload();
                }, 1500);
                
                resolve();
            } catch (error) {
                console.error('Import qilishda xatolik:', error);
                alert('Faylni import qilishda xatolik yuz berdi. Iltimos, fayl formati to\'g\'ri ekanligini tekshiring.\n\nXatolik: ' + error.message);
                reject(error);
            }
        };
        
        reader.onerror = function(error) {
            console.error('Fayl o\'qishda xatolik:', error);
            alert('Faylni o\'qishda xatolik yuz berdi.');
            reject(error);
        };
        
        reader.readAsText(file);
    });
}

/**
 * Import fayl tanlash uchun input yaratish va ishlatish
 * @returns {void}
 */
function importLocalStorageDataWithFilePicker() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = function(e) {
        const file = e.target.files[0];
        if (file) {
            importLocalStorageData(file).catch(error => {
                console.error('Import xatolik:', error);
            });
        }
    };
    input.click();
}

/**
 * localStorage ma'lumotlarini konsolga chiqarish (debug uchun)
 * @returns {void}
 */
function showLocalStorageData() {
    console.log('=== localStorage Ma\'lumotlari ===');
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
            try {
                const value = localStorage.getItem(key);
                data[key] = JSON.parse(value);
            } catch (e) {
                data[key] = localStorage.getItem(key);
            }
        }
    }
    console.table(data);
    console.log('Barcha ma\'lumotlar:', data);
    return data;
}

// Global funksiyalar sifatida export qilish (konsolda ishlatish uchun)
window.exportLocalStorageData = exportLocalStorageData;
window.importLocalStorageData = importLocalStorageData;
window.importLocalStorageDataWithFilePicker = importLocalStorageDataWithFilePicker;
window.showLocalStorageData = showLocalStorageData;

console.log('%c✅ localStorage Export/Import funksiyalari yuklandi!', 'color: green; font-weight: bold;');
console.log('%cKonsolda quyidagi funksiyalarni ishlatishingiz mumkin:', 'color: blue;');
console.log('  - exportLocalStorageData() - Ma\'lumotlarni export qilish');
console.log('  - importLocalStorageDataWithFilePicker() - Ma\'lumotlarni import qilish');
console.log('  - showLocalStorageData() - Ma\'lumotlarni ko\'rish (debug)');

// ============================================
// AVTOMATIK SINXRONLASHTIRISH FUNKSIYALARI
// ============================================

let autoBackupEnabled = false;
let autoBackupInterval = null;
let lastBackupHash = '';

/**
 * localStorage ma'lumotlarining hash'ini hisoblash
 * @returns {string}
 */
function calculateLocalStorageHash() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
            data[key] = localStorage.getItem(key);
        }
    }
    return JSON.stringify(data);
}

/**
 * Avtomatik backup'ni yoqish/o'chirish
 * @param {boolean} enable - Yoqish/o'chirish
 * @param {number} intervalMinutes - Backup interval (daqiqa) - default: 30
 */
function setAutoBackup(enable = true, intervalMinutes = 30) {
    if (autoBackupInterval) {
        clearInterval(autoBackupInterval);
        autoBackupInterval = null;
    }
    
    autoBackupEnabled = enable;
    
    if (enable) {
        const intervalMs = intervalMinutes * 60 * 1000;
        lastBackupHash = calculateLocalStorageHash();
        
        autoBackupInterval = setInterval(() => {
            const currentHash = calculateLocalStorageHash();
            if (currentHash !== lastBackupHash) {
                console.log('🔄 Avtomatik backup boshlandi...');
                exportLocalStorageData();
                lastBackupHash = currentHash;
            }
        }, intervalMs);
        
        console.log(`✅ Avtomatik backup yoqildi (har ${intervalMinutes} daqiqada)`);
        showNotification(`Avtomatik backup yoqildi (har ${intervalMinutes} daqiqada)`);
    } else {
        console.log('⏸️ Avtomatik backup o\'chirildi');
        showNotification('Avtomatik backup o\'chirildi');
    }
}

/**
 * Clipboard API orqali ma'lumotlarni ko'chirish
 * @returns {Promise<void>}
 */
async function copyLocalStorageToClipboard() {
    try {
        const data = {};
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key) {
                data[key] = localStorage.getItem(key);
            }
        }
        
        const jsonString = JSON.stringify(data, null, 2);
        
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(jsonString);
            showNotification('Ma\'lumotlar buferga ko\'chirildi! Endi boshqa brauzerga yopishtirishingiz mumkin.');
            console.log('✅ Ma\'lumotlar buferga ko\'chirildi');
            return true;
        } else {
            // Fallback - textarea yordamida
            const textarea = document.createElement('textarea');
            textarea.value = jsonString;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
            showNotification('Ma\'lumotlar buferga ko\'chirildi!');
            return true;
        }
    } catch (error) {
        console.error('Buferga ko\'chirishda xatolik:', error);
        alert('Buferga ko\'chirishda xatolik: ' + error.message);
        return false;
    }
}

/**
 * Clipboard dan ma'lumotlarni import qilish
 * @returns {Promise<void>}
 */
async function pasteLocalStorageFromClipboard() {
    try {
        let jsonString;
        
        if (navigator.clipboard && navigator.clipboard.readText) {
            jsonString = await navigator.clipboard.readText();
        } else {
            // Fallback - prompt orqali
            jsonString = prompt('Buferdagi ma\'lumotlarni kiriting (JSON formatida):');
            if (!jsonString) {
                return;
            }
        }
        
        const data = JSON.parse(jsonString);
        
        if (!confirm(`Buferdagi ma'lumotlar yuklanadi. Hozirgi ma'lumotlar o'chiriladi. Davom etasizmi?`)) {
            return;
        }
        
        localStorage.clear();
        let importedCount = 0;
        for (const key in data) {
            try {
                localStorage.setItem(key, data[key]);
                importedCount++;
            } catch (e) {
                console.warn(`Kalit "${key}" ni import qilishda xatolik:`, e);
            }
        }
        
        showNotification(`Ma'lumotlar muvaffaqiyatli yuklandi! ${importedCount} ta kalit.`);
        console.log('✅ Ma\'lumotlar buferdan yuklandi');
        
        setTimeout(() => {
            window.location.reload();
        }, 1500);
    } catch (error) {
        console.error('Buferdan yuklashda xatolik:', error);
        alert('Buferdan yuklashda xatolik. Iltimos, ma\'lumotlar JSON formatida ekanligini tekshiring.\n\nXatolik: ' + error.message);
    }
}

/**
 * Ma'lumotlar o'zgarganda avtomatik export qilish (debounced)
 */
let changeDetectionTimeout = null;
function setupAutoExportOnChange() {
    // localStorage o'zgarishlarini kuzatish
    const originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
        originalSetItem.apply(this, arguments);
        
        if (autoBackupEnabled) {
            // Debounce - 5 soniyadan keyin export qilish
            if (changeDetectionTimeout) {
                clearTimeout(changeDetectionTimeout);
            }
            
            changeDetectionTimeout = setTimeout(() => {
                const currentHash = calculateLocalStorageHash();
                if (currentHash !== lastBackupHash) {
                    console.log('📝 Ma\'lumotlar o\'zgardi, avtomatik export...');
                    exportLocalStorageData();
                    lastBackupHash = currentHash;
                }
            }, 5000); // 5 soniya kuting
        }
    };
}

/**
 * Bir xil device/brauzerlar o'rtasida sinxronlashtirish (via clipboard)
 * Bu funksiya bir brauzerdan boshqasiga ma'lumotlarni ko'chirish uchun
 */
async function quickSyncBetweenBrowsers() {
    try {
        const synced = await copyLocalStorageToClipboard();
        if (synced) {
            alert('✅ Ma\'lumotlar buferga ko\'chirildi!\n\n' +
                  'Endi boshqa brauzerga o\'tib, quyidagi buyruqni bajarishingiz kerak:\n\n' +
                  'pasteLocalStorageFromClipboard()\n\n' +
                  'Yoki F12 > Console da bu funksiyani chaqiring.');
        }
    } catch (error) {
        console.error('Sinxronlashtirishda xatolik:', error);
    }
}

/**
 * Auto-sync ni yoqish (ma'lumotlar o'zgarganda avtomatik export)
 */
function enableAutoSync() {
    autoBackupEnabled = true;
    lastBackupHash = calculateLocalStorageHash();
    setupAutoExportOnChange();
    console.log('✅ Avtomatik sinxronlashtirish yoqildi (ma\'lumotlar o\'zgarganda export)');
    showNotification('Avtomatik sinxronlashtirish yoqildi');
}

/**
 * Auto-sync ni o'chirish
 */
function disableAutoSync() {
    autoBackupEnabled = false;
    if (changeDetectionTimeout) {
        clearTimeout(changeDetectionTimeout);
    }
    console.log('⏸️ Avtomatik sinxronlashtirish o\'chirildi');
    showNotification('Avtomatik sinxronlashtirish o\'chirildi');
}

// Global funksiyalar sifatida export qilish
window.setAutoBackup = setAutoBackup;
window.copyLocalStorageToClipboard = copyLocalStorageToClipboard;
window.pasteLocalStorageFromClipboard = pasteLocalStorageFromClipboard;
window.quickSyncBetweenBrowsers = quickSyncBetweenBrowsers;
window.enableAutoSync = enableAutoSync;
window.disableAutoSync = disableAutoSync;

console.log('%c✅ AVTOMATIK SINXRONLASHTIRISH funksiyalari yuklandi!', 'color: green; font-weight: bold;');
console.log('%cYangi funksiyalar:', 'color: blue; font-weight: bold;');
console.log('  - setAutoBackup(true, 30) - Avtomatik backup (har 30 daqiqada)');
console.log('  - enableAutoSync() - Ma\'lumotlar o\'zgarganda avtomatik export');
console.log('  - quickSyncBetweenBrowsers() - Bir brauzerdan boshqasiga tezkor ko\'chirish (clipboard)');
console.log('  - copyLocalStorageToClipboard() - Buferga ko\'chirish');
console.log('  - pasteLocalStorageFromClipboard() - Buferdan yuklash');

// Avtomatik console ma'lumotlari - sahifa yuklanganda va refresh berilganda
(function() {
    function showStorageInfo() {
        console.log('%c' + '='.repeat(60), 'color: cyan; font-weight: bold;');
        console.log('%c📊 LOCALSTORAGE MA\'LUMOTLARI', 'color: yellow; font-weight: bold; font-size: 14px;');
        console.log('%c' + '='.repeat(60), 'color: cyan; font-weight: bold;');
        
        // Barcha localStorage kalitlarini ko'rsatish
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
            keys.push(localStorage.key(i));
        }
        
        console.log('%cKalitlar soni: ' + keys.length, 'color: white; font-weight: bold;');
        console.log('Kalitlar:', keys);
        
        // Ma'lumotlarni tekshirish
        const data = {};
        keys.forEach(key => {
            try {
                const value = localStorage.getItem(key);
                if (value) {
                    try {
                        const parsed = JSON.parse(value);
                        if (Array.isArray(parsed)) {
                            data[key] = { type: 'array', length: parsed.length };
                        } else if (typeof parsed === 'object') {
                            data[key] = { type: 'object', keys: Object.keys(parsed).length };
                        } else {
                            data[key] = { type: typeof parsed, value: String(parsed).substring(0, 50) };
                        }
                    } catch (e) {
                        data[key] = { type: 'string', length: value.length };
                    }
                }
            } catch (e) {
                data[key] = { type: 'error', error: e.message };
            }
        });
        
        console.table(data);
        
        console.log('%c' + '='.repeat(60), 'color: cyan; font-weight: bold;');
        console.log('%c🔄 EXPORT/IMPORT FUNKSIYALARI:', 'color: green; font-weight: bold; font-size: 14px;');
        console.log('%c' + '='.repeat(60), 'color: cyan; font-weight: bold;');
        console.log('%cBir brauzerdan boshqasiga ma\'lumotlarni ko\'chirish:', 'color: white; font-weight: bold;');
        console.log('%c1. Export (ma\'lumotlarni saqlash):', 'color: yellow;');
        console.log('   exportLocalStorageData()');
        console.log('%c2. Import (ma\'lumotlarni yuklash):', 'color: yellow;');
        console.log('   importLocalStorageDataWithFilePicker()');
        console.log('%c3. Tezkor ko\'chirish (Clipboard):', 'color: yellow;');
        console.log('   copyLocalStorageToClipboard() - Buferga ko\'chirish');
        console.log('   pasteLocalStorageFromClipboard() - Buferdan yuklash');
        console.log('%c4. Ma\'lumotlarni ko\'rish:', 'color: yellow;');
        console.log('   showLocalStorageData()');
        console.log('%c' + '='.repeat(60), 'color: cyan; font-weight: bold;');
    }
    
    // Sahifa yuklanganda ko'rsatish
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', showStorageInfo);
    } else {
        showStorageInfo();
    }
    
    // Refresh berilganda ham ko'rsatish
    window.addEventListener('load', function() {
        setTimeout(showStorageInfo, 500);
    });
})();

