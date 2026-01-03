// Browser extension xatoliklarini yashirish
(function() {
    const errorKeywords = [
        'message channel closed',
        'runtime.lastError',
        'asynchronous response',
        'Unchecked runtime.lastError',
        'Uncaught (in promise)',
        'A listener indicated'
    ];
    
    // Error event listener
    const originalErrorHandler = window.onerror;
    window.onerror = function(message, source, lineno, colno, error) {
        const errorStr = String(message || '') + ' ' + (error ? String(error.message || '') : '');
        if (errorKeywords.some(keyword => errorStr.includes(keyword))) {
            return true; // Xatolikni yashirish
        }
        if (originalErrorHandler) {
            return originalErrorHandler.call(this, message, source, lineno, colno, error);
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
            } else if (reason.message) {
                reasonStr = String(reason.message);
            } else if (reason.toString) {
                reasonStr = String(reason);
            } else {
                reasonStr = JSON.stringify(reason);
            }
        }
        
        if (errorKeywords.some(keyword => reasonStr.includes(keyword))) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            return false;
        }
    }, true);
    
    // Console error filter
    const originalError = console.error;
    console.error = function(...args) {
        const errorMessage = args.map(arg => {
            if (typeof arg === 'string') return arg;
            if (arg && arg.message) return String(arg.message);
            if (arg && arg.toString) return String(arg);
            return JSON.stringify(arg);
        }).join(' ');
        
        if (errorKeywords.some(keyword => errorMessage.includes(keyword))) {
            return; // Bu xatoliklarni ko'rsatma
        }
        originalError.apply(console, args);
    };
})();

// Admin Credentials (Fixed, cannot be changed)
const ADMIN_LOGIN = '+998908970229';
const ADMIN_PASSWORD = 'umid1122';

// Orders Data (from localStorage or API)
let orders = JSON.parse(localStorage.getItem('adminOrders')) || [];
let categories = JSON.parse(localStorage.getItem('restaurantCategories')) || [];
let discountedProducts = JSON.parse(localStorage.getItem('discountedProducts')) || [];
let ads = JSON.parse(localStorage.getItem('restaurantAds')) || [];

// Load products - prioritize storeProducts, sync with restaurantMenu
let storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
let storedMenu = JSON.parse(localStorage.getItem('restaurantMenu')) || [];

// Use storeProducts if available, otherwise use restaurantMenu
let menuItems;
if (storedProducts.length > 0) {
    menuItems = storedProducts;
    // Sync restaurantMenu to match storeProducts
    if (JSON.stringify(storedProducts) !== JSON.stringify(storedMenu)) {
        localStorage.setItem('restaurantMenu', JSON.stringify(storedProducts));
    }
} else if (storedMenu.length > 0) {
    menuItems = storedMenu;
    // Sync storeProducts to match restaurantMenu
    localStorage.setItem('storeProducts', JSON.stringify(storedMenu));
} else {
    // Agar hech qanday mahsulot yo'q bo'lsa, bo'sh ro'yxat
    menuItems = [];
}
let isAdminLoggedIn = localStorage.getItem('adminLoggedIn') === 'true';

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    console.log('Admin panel yuklandi');
    
    // Check login status from localStorage
    const storedLoginStatus = localStorage.getItem('adminLoggedIn');
    isAdminLoggedIn = storedLoginStatus === 'true';
    
    console.log('Admin login holati:', isAdminLoggedIn);
    
    // Always setup event listeners first
    setupEventListeners();
    
    // Test discount modal elements
    setTimeout(() => {
        const discountModal = document.getElementById('discountModal');
        const discountForm = document.getElementById('discountForm');
        const addDiscountBtn = document.getElementById('addDiscountFromListBtn');
        
        console.log('Discount modal test:', {
            modal: !!discountModal,
            form: !!discountForm,
            button: !!addDiscountBtn,
            modalDisplay: discountModal ? window.getComputedStyle(discountModal).display : 'N/A'
        });
    }, 500);
    
    // Check authentication and show/hide modal accordingly
    if (isAdminLoggedIn) {
        hideAdminLoginModal();
        initializeDashboard();
        loadOrders();
        loadProducts();
        loadUsers();
        loadCategories();
        loadAds();
        updateStats();
        
        // Delete old products from image first (only once)
        const imageProductsDeleted = localStorage.getItem('imageProductsDeleted');
        if (imageProductsDeleted !== 'true') {
            deleteProductsFromImage();
            localStorage.setItem('imageProductsDeleted', 'true');
        }
        
        // Sync products from Boshombor
        syncProductsFromBoshombor();
        
        // Set up periodic sync from Boshombor (every 5 seconds)
        setInterval(() => {
            syncProductsFromBoshombor();
            // Chegirmalarni ham avtomatik yangilash
            syncDiscountsFromBoshombor();
            // Agar chegirmalar bo'limi ochiq bo'lsa, UI ni yangilash
            const discountsSection = document.getElementById('discounts');
            if (discountsSection && discountsSection.classList.contains('active')) {
                loadDiscounts();
            }
        }, 5000);
        
        // Ostatkani avtomatik yangilash - har 3 sekundda
        setInterval(() => {
            const productsSection = document.getElementById('products');
            if (productsSection && productsSection.classList.contains('active')) {
                loadProducts();
            }
        }, 3000);
        
        // Kategoriyalarni avtomatik sinxronlashtirish - har 3 sekundda
        // Avtomatik sinxronlashtirish - har 3 sekundda kategoriyalarni sinxronlashtirish
        setInterval(() => {
            const categoriesSection = document.getElementById('categories');
            if (categoriesSection && categoriesSection.classList.contains('active')) {
                // Boshombor dan kategoriyalarni import qilish (faqat yangi o'zgarishlar)
                try {
                    const STORAGE_KEY = 'account-book-records-v1';
                    const raw = localStorage.getItem(STORAGE_KEY);
                    if (raw) {
                        const boshomborState = JSON.parse(raw);
                        const goodsCategories = Array.isArray(boshomborState.goodsCategories) ? boshomborState.goodsCategories : [];
                        
                        // Faqat yangi kategoriyalarni tekshirish
                        const existingAdminIds = new Set(categories.map(c => c.boshomborId).filter(Boolean));
                        const hasNewCategories = goodsCategories.some(cat => 
                            cat.adminCategoryId && !existingAdminIds.has(cat.id)
                        );
                        
                        if (hasNewCategories) {
                            importCategoriesFromBoshombor(false); // showMessage = false - xabar ko'rsatmaslik
                            loadCategories();
                        }
                    }
                } catch (error) {
                    console.error('Kategoriyalarni sinxronlashtirishda xatolik:', error);
                }
            }
        }, 3000);
    } else {
        showAdminLoginModal();
    }
});

// Check Admin Authentication
function checkAdminAuth() {
    const storedLoginStatus = localStorage.getItem('adminLoggedIn');
    isAdminLoggedIn = storedLoginStatus === 'true';
    
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
    } else {
        hideAdminLoginModal();
    }
}

// Show Admin Login Modal
function showAdminLoginModal() {
    const modal = document.getElementById('adminLoginModal');
    if (modal) {
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
    }
}

// Hide Admin Login Modal
function hideAdminLoginModal() {
    const modal = document.getElementById('adminLoginModal');
    if (modal) {
        modal.classList.add('hidden');
        modal.style.display = 'none';
    }
}

// Handle Admin Login
function handleAdminLogin(e) {
    e.preventDefault();
    const loginInput = document.getElementById('adminLogin');
    const passwordInput = document.getElementById('adminPassword');
    const errorDiv = document.getElementById('adminLoginError');
    
    if (!loginInput || !passwordInput) {
        console.error('Login yoki parol input topilmadi!');
        return;
    }
    
    const login = loginInput.value.trim();
    const password = passwordInput.value;
    
    console.log('Login kiritildi:', login);
    console.log('Parol kiritildi:', password);
    console.log('Kutilayotgan login:', ADMIN_LOGIN);
    console.log('Kutilayotgan parol:', ADMIN_PASSWORD);
    
    const trimmedLogin = login.trim();
    const trimmedPassword = password.trim();
    
    if (trimmedLogin === ADMIN_LOGIN && trimmedPassword === ADMIN_PASSWORD) {
        console.log('Login muvaffaqiyatli!');
        isAdminLoggedIn = true;
        localStorage.setItem('adminLoggedIn', 'true');
        
        // Save admin login history
        let adminLogins = JSON.parse(localStorage.getItem('adminLogins')) || [];
        adminLogins.push({
            login: trimmedLogin,
            timestamp: new Date().toISOString()
        });
        localStorage.setItem('adminLogins', JSON.stringify(adminLogins));
        
        // Clear form
        loginInput.value = '';
        passwordInput.value = '';
        if (errorDiv) {
            errorDiv.textContent = '';
            errorDiv.classList.remove('show');
        }
        
        hideAdminLoginModal();
        
        // Initialize dashboard
        initializeDashboard();
        loadOrders();
        loadProducts();
        loadUsers();
        loadCategories();
        loadAds();
        updateStats();
        showNotification('Muvaffaqiyatli kirildi!');
        
        // Reload page after 1 second to ensure everything loads
        setTimeout(() => {
            window.location.reload();
        }, 1000);
    } else {
        console.error('Login yoki parol noto\'g\'ri!');
        if (errorDiv) {
            errorDiv.textContent = 'Login yoki parol noto\'g\'ri! Iltimos, qayta urinib ko\'ring.';
            errorDiv.classList.add('show');
            setTimeout(() => {
                errorDiv.classList.remove('show');
            }, 5000);
        }
        // Clear password field
        passwordInput.value = '';
    }
}

// Setup Event Listeners
function setupEventListeners() {
    // Mobile Menu Toggle
    const menuToggle = document.getElementById('menuToggle');
    const sidebar = document.querySelector('.sidebar');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    
    if (menuToggle && sidebar) {
        menuToggle.addEventListener('click', () => {
            sidebar.classList.toggle('active');
            if (sidebarOverlay) {
                sidebarOverlay.classList.toggle('active');
            }
        });
    }
    
    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', () => {
            sidebar.classList.remove('active');
            sidebarOverlay.classList.remove('active');
        });
    }
    
    // Close sidebar when clicking nav items on mobile
    document.querySelectorAll('.nav-item[data-section]').forEach(item => {
        item.addEventListener('click', () => {
            if (window.innerWidth <= 768) {
                sidebar.classList.remove('active');
                if (sidebarOverlay) {
                    sidebarOverlay.classList.remove('active');
                }
            }
        });
    });
    
    // Admin Login Form
    document.getElementById('adminLoginForm')?.addEventListener('submit', handleAdminLogin);
    
    // Navigation
    document.querySelectorAll('.nav-item[data-section]').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const section = item.dataset.section;
            switchSection(section);
        });
    });
    
    // Order filters
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const filter = btn.dataset.filter;
            filterOrders(filter);
        });
    });

    // Modal
    document.getElementById('addMenuItemBtn')?.addEventListener('click', () => openMenuItemModal());
    document.getElementById('addMenuItemBtn2')?.addEventListener('click', () => openMenuItemModal());
    document.getElementById('addProductBtn')?.addEventListener('click', () => openMenuItemModal());
    document.getElementById('closeModal')?.addEventListener('click', () => closeMenuItemModal());
    document.getElementById('cancelBtn')?.addEventListener('click', () => closeMenuItemModal());
    document.getElementById('menuItemForm')?.addEventListener('submit', handleMenuItemSubmit);
    
    // Delete All Products Button - DISABLED (only single item deletion allowed)
    // document.getElementById('deleteAllProductsBtn')?.addEventListener('click', () => deleteAllProducts());
    
    // Delete All Data Button - DISABLED (only single item deletion allowed)
    // document.getElementById('deleteAllDataBtn')?.addEventListener('click', () => deleteAllData());
    
    // Sync Discounts from Boshombor Button
    document.getElementById('syncDiscountsFromBoshombor')?.addEventListener('click', () => {
        syncDiscountsFromBoshombor();
        loadDiscounts();
        showNotification('Boshombor dan chegirmalar sinxronlashtirildi!', 'success');
    });
    
    // Rasmni avtomatik resize qilish funksiyasi olib tashlandi - rasm qo'shish olib tashlandi

    // Rasm yuklash funksiyalari olib tashlandi - rasm faqat boshombor.html'dan qo'shiladi
    // Rasm ko'rsatish va saqlash funksiyalari qoladi
    
    // Category Modal
    document.getElementById('addCategoryBtn')?.addEventListener('click', () => openCategoryModal());
    document.getElementById('closeCategoryModal')?.addEventListener('click', () => closeCategoryModal());
    document.getElementById('cancelCategoryBtn')?.addEventListener('click', () => closeCategoryModal());
    document.getElementById('categoryForm')?.addEventListener('submit', handleCategorySubmit);
    
    // Import/Export tugmalari olib tashlandi - avtomatik sinxronlashtirish yoqildi
    
    // Ad Modal
    document.getElementById('addAdBtn')?.addEventListener('click', () => openAdModal());
    document.getElementById('closeAdModal')?.addEventListener('click', () => closeAdModal());
    document.getElementById('cancelAdBtn')?.addEventListener('click', () => closeAdModal());
    document.getElementById('adForm')?.addEventListener('submit', handleAdSubmit);
    
    // Ad Image File Input
    const adImageFile = document.getElementById('adImageFile');
    const adImagePreview = document.getElementById('adImagePreview');
    const adImagePreviewImg = document.getElementById('adImagePreviewImg');
    const adImageInput = document.getElementById('adImage');
    
    if (adImageFile && adImagePreview && adImagePreviewImg) {
        adImageFile.addEventListener('change', async (e) => {
            const file = e.target.files[0];
            if (file) {
                // Fayl turini tekshirish
                if (!file.type.startsWith('image/')) {
                    alert('Iltimos, faqat rasm faylini tanlang!');
                    e.target.value = '';
                    return;
                }
                
                try {
                    // Rasmni avtomatik resize qilish (maksimal 1200x1200px, sifat 85%)
                    const resizedImage = await resizeImage(file, 1200, 1200, 0.85);
                    
                    // Preview ko'rsatish
                    adImagePreviewImg.src = resizedImage;
                    adImagePreview.style.display = 'block';
                    
                    // Rasm URL input'ga ham qo'shish
                    if (adImageInput) {
                        adImageInput.value = resizedImage;
                    }
                    
                    console.log('Reklama rasmi muvaffaqiyatli yuklandi');
                } catch (error) {
                    alert('Rasmni yuklashda xatolik yuz berdi: ' + error.message);
                    e.target.value = '';
                    adImagePreview.style.display = 'none';
                }
            }
        });
    }
    
    // Ad Image URL input change handler
    if (adImageInput && adImagePreview && adImagePreviewImg) {
        adImageInput.addEventListener('input', (e) => {
            const value = e.target.value.trim();
            // Agar URL yoki emoji bo'lsa, preview ni yashirish
            if (value && (value.startsWith('http') || value.startsWith('data:image') || /[\u{1F300}-\u{1F9FF}]/u.test(value))) {
                if (value.startsWith('data:image') || value.startsWith('http')) {
                    adImagePreviewImg.src = value;
                    adImagePreview.style.display = 'block';
                } else {
                    // Emoji yoki boshqa matn bo'lsa, preview ni yashirish
                    adImagePreview.style.display = 'none';
                }
            } else if (!value) {
                adImagePreview.style.display = 'none';
            }
        });
    }
    
    document.getElementById('closeDiscountModal')?.addEventListener('click', () => closeDiscountModal());
    document.getElementById('cancelDiscountBtn')?.addEventListener('click', () => closeDiscountModal());
    document.getElementById('discountForm')?.addEventListener('submit', handleDiscountSubmit);
    document.getElementById('discountPercent')?.addEventListener('input', calculateDiscountPrice);
    
    // Close modal on outside click
    document.getElementById('menuItemModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'menuItemModal') {
            closeMenuItemModal();
        }
    });
    
    document.getElementById('categoryModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'categoryModal') {
            closeCategoryModal();
        }
    });
    
    document.getElementById('adModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'adModal') {
            closeAdModal();
        }
    });
    
    document.getElementById('discountModal')?.addEventListener('click', (e) => {
        if (e.target.id === 'discountModal') {
            closeDiscountModal();
        }
    });
}

// Switch Section
function switchSection(section) {
    // Update nav
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    document.querySelector(`[data-section="${section}"]`)?.classList.add('active');

    // Update content
    document.querySelectorAll('.content-section').forEach(sec => sec.classList.remove('active'));
    document.getElementById(section)?.classList.add('active');

    // Update title
    const titles = {
        dashboard: 'Dashboard',
        orders: 'Buyurtmalar',
        products: 'Mahsulotlar',
        menu: 'Mahsulotlar',
        categories: 'Kategoriyalar',
        discounts: 'Chegirmalar',
        ads: 'Reklamalar',
        statistics: 'Statistika',
        users: 'Foydalanuvchilar'
    };
    document.getElementById('pageTitle').textContent = titles[section] || 'Dashboard';
    
    // Load data if section is selected
    if (section === 'users') {
        loadUsers();
    } else if (section === 'orders') {
        loadOrders();
    } else if (section === 'products' || section === 'menu') {
        loadProducts();
    } else if (section === 'categories') {
        loadCategories();
    } else if (section === 'discounts') {
        loadDiscounts();
    } else if (section === 'ads') {
        loadAds();
    } else if (section === 'statistics') {
        loadStatistics();
    }
}

// Initialize Dashboard
function initializeDashboard() {
    if (!isAdminLoggedIn) return;
    
    // Simulate receiving orders from main site
    checkForNewOrders();
    setInterval(checkForNewOrders, 5000); // Check every 5 seconds
}

// Check for New Orders (from main site localStorage)
function checkForNewOrders() {
    if (!isAdminLoggedIn) return;
    
    const completedOrders = JSON.parse(localStorage.getItem('completedOrders')) || [];
    let hasNewOrders = false;
    
    // Check for new orders
    if (completedOrders.length > 0) {
        completedOrders.forEach(order => {
            if (!orders.find(o => o.id === order.id)) {
                orders.push({
                    ...order,
                    status: order.status || 'pending',
                    createdAt: order.createdAt || new Date().toISOString()
                });
                hasNewOrders = true;
            }
        });
        
        if (hasNewOrders) {
            saveOrders();
            loadOrders();
            updateStats();
        }
    }
    
    // Also load orders from adminOrders (in case they were saved there)
    const adminOrders = JSON.parse(localStorage.getItem('adminOrders')) || [];
    if (adminOrders.length > 0 && adminOrders.length !== orders.length) {
        orders = adminOrders;
        saveOrders();
        loadOrders();
        updateStats();
    }
}

// Load Orders
function loadOrders() {
    if (!isAdminLoggedIn) return;
    
    // Reload orders from localStorage to ensure we have latest data
    const adminOrders = JSON.parse(localStorage.getItem('adminOrders')) || [];
    const completedOrders = JSON.parse(localStorage.getItem('completedOrders')) || [];
    
    // Merge both sources
    const allOrders = [...adminOrders];
    completedOrders.forEach(order => {
        if (!allOrders.find(o => o.id === order.id)) {
            allOrders.push({
                ...order,
                status: order.status || 'pending',
                createdAt: order.createdAt || new Date().toISOString()
            });
        }
    });
    
    // Update orders array
    orders = allOrders;
    saveOrders();
    
    const tbody = document.getElementById('ordersTableBody');
    const recentList = document.getElementById('recentOrdersList');
    
    if (!tbody) return;

    if (orders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="empty-message">Hozircha zakazlar yo\'q</td></tr>';
        if (recentList) recentList.innerHTML = '<p class="empty-message">Hozircha zakazlar yo\'q</p>';
        return;
    }

    // Sort by date (newest first)
    const sortedOrders = [...orders].sort((a, b) => {
        const dateA = new Date(a.createdAt || 0);
        const dateB = new Date(b.createdAt || 0);
        return dateB - dateA;
    });

    // Recent orders (last 5)
    if (recentList) {
        recentList.innerHTML = sortedOrders.slice(0, 5).map(order => {
            const items = order.items || [];
            const totalItems = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
            const status = order.status || 'pending';
            return `
            <div class="order-card">
                <div class="order-info">
                    <h4>Zakaz #${order.id}</h4>
                    <p><strong>${order.customerName || 'Noma\'lum'}</strong> • ${order.customerPhone || ''}</p>
                    <p>${totalItems} ta taom • ${formatPrice(order.total || 0)} so'm</p>
                </div>
                <span class="order-status ${status}">${getStatusText(status)}</span>
            </div>
        `;
        }).join('');
    }

    tbody.innerHTML = sortedOrders.map(order => {
        const items = order.items || [];
        const totalItems = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
        const itemsText = items.length > 0 
            ? items.map(item => `${item.name || 'Noma\'lum'} (${item.quantity || 0})`).join(', ')
            : 'N/A';
        const status = order.status || 'pending';
        
        return `
        <tr>
            <td>${order.id}</td>
            <td>${order.customerName || 'Noma\'lum'}</td>
            <td>${order.customerPhone || 'N/A'}</td>
            <td>${itemsText}</td>
            <td>${totalItems}</td>
            <td>${formatPrice(order.total || 0)} so'm</td>
            <td><span class="status-badge ${status}">${getStatusText(status)}</span></td>
            <td>${formatDate(order.createdAt || new Date().toISOString())}</td>
            <td>
                <div class="action-buttons">
                    ${status === 'pending' ? `
                        <button class="btn btn-success btn-sm" onclick="updateOrderStatus(${order.id}, 'preparing')">
                            <i class="fas fa-play"></i> Boshlash
                        </button>
                    ` : ''}
                    ${status === 'preparing' ? `
                        <button class="btn btn-primary btn-sm" onclick="updateOrderStatus(${order.id}, 'ready')">
                            <i class="fas fa-check"></i> Tayyor
                        </button>
                    ` : ''}
                    ${status === 'ready' ? `
                        <button class="btn btn-success btn-sm" onclick="updateOrderStatus(${order.id}, 'completed')">
                            <i class="fas fa-check-circle"></i> Bajarildi
                        </button>
                    ` : ''}
                    <button class="btn btn-danger btn-sm" onclick="deleteOrder(${order.id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `;
    }).join('');
}

// Update Order Status
function updateOrderStatus(orderId, newStatus) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    const order = orders.find(o => o.id === orderId);
    if (order) {
        order.status = newStatus;
        saveOrders();
        
        // Update in completedOrders (for main site)
        let completedOrders = JSON.parse(localStorage.getItem('completedOrders')) || [];
        const completedOrder = completedOrders.find(o => o.id === orderId);
        if (completedOrder) {
            completedOrder.status = newStatus;
            localStorage.setItem('completedOrders', JSON.stringify(completedOrders));
        }
        
        loadOrders();
        updateStats();
        showNotification(`Zakaz #${orderId} holati yangilandi: ${getStatusText(newStatus)}`);
    }
}

// Delete Order
function deleteOrder(orderId) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    if (confirm(`Zakaz #${orderId} ni o'chirishni tasdiqlaysizmi?`)) {
        orders = orders.filter(o => o.id !== orderId);
        saveOrders();
        loadOrders();
        updateStats();
        showNotification('Zakaz o\'chirildi');
    }
}

// Update Stats
function updateStats() {
    const total = orders.length;
    const completed = orders.filter(o => o.status === 'completed').length;
    const pending = orders.filter(o => o.status === 'pending' || o.status === 'preparing' || o.status === 'ready').length;
    const revenue = orders.filter(o => o.status === 'completed').reduce((sum, o) => sum + o.total, 0);

    document.getElementById('totalOrders').textContent = total;
    document.getElementById('completedOrders').textContent = completed;
    document.getElementById('pendingOrders').textContent = pending;
    document.getElementById('totalRevenue').textContent = formatPrice(revenue);
    document.getElementById('ordersBadge').textContent = pending;
    
    // Statistics section stats
    const statsTotalOrders = document.getElementById('statsTotalOrders');
    const statsCompletedOrders = document.getElementById('statsCompletedOrders');
    const statsPendingOrders = document.getElementById('statsPendingOrders');
    const statsTotalRevenue = document.getElementById('statsTotalRevenue');
    
    if (statsTotalOrders) statsTotalOrders.textContent = total;
    if (statsCompletedOrders) statsCompletedOrders.textContent = completed;
    if (statsPendingOrders) statsPendingOrders.textContent = pending;
    if (statsTotalRevenue) statsTotalRevenue.textContent = formatPrice(revenue);
}

// Load Statistics and Render Charts
let ordersStatusChart = null;
let dailyRevenueChart = null;
let monthlyRevenueChart = null;
let popularProductsChart = null;

function loadStatistics() {
    if (!isAdminLoggedIn) return;
    
    // Update stats cards
    updateStats();
    
    // Render charts
    setTimeout(() => {
        renderOrdersStatusChart();
        renderDailyRevenueChart();
        renderMonthlyRevenueChart();
        renderPopularProductsChart();
    }, 100);
}

// Render Orders Status Chart (Doughnut)
function renderOrdersStatusChart() {
    const ctx = document.getElementById('ordersStatusChart');
    if (!ctx) return;
    
    const completed = orders.filter(o => o.status === 'completed').length;
    const pending = orders.filter(o => o.status === 'pending').length;
    const preparing = orders.filter(o => o.status === 'preparing').length;
    const ready = orders.filter(o => o.status === 'ready').length;
    
    // Destroy existing chart if exists
    if (ordersStatusChart) {
        ordersStatusChart.destroy();
    }
    
    ordersStatusChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Bajarilgan', 'Kutilmoqda', 'Tayyorlanmoqda', 'Tayyor'],
            datasets: [{
                data: [completed, pending, preparing, ready],
                backgroundColor: [
                    '#4CAF50',
                    '#2196F3',
                    '#FF9800',
                    '#9C27B0'
                ],
                borderWidth: 2,
                borderColor: '#ffffff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 15,
                        font: {
                            size: 12,
                            family: 'Poppins'
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed || 0;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

// Render Daily Revenue Chart (Line)
function renderDailyRevenueChart() {
    const ctx = document.getElementById('dailyRevenueChart');
    if (!ctx) return;
    
    // Get last 7 days revenue
    const last7Days = [];
    const revenueData = [];
    
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        last7Days.push(date.toLocaleDateString('uz-UZ', { weekday: 'short', day: 'numeric', month: 'short' }));
        
        const dayRevenue = orders
            .filter(o => o.status === 'completed' && o.createdAt && o.createdAt.startsWith(dateStr))
            .reduce((sum, o) => sum + (o.total || 0), 0);
        
        revenueData.push(dayRevenue);
    }
    
    // Destroy existing chart if exists
    if (dailyRevenueChart) {
        dailyRevenueChart.destroy();
    }
    
    dailyRevenueChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: last7Days,
            datasets: [{
                label: 'Daromad (so\'m)',
                data: revenueData,
                borderColor: '#7000FF',
                backgroundColor: 'rgba(112, 0, 255, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#7000FF',
                pointBorderColor: '#ffffff',
                pointBorderWidth: 2,
                pointRadius: 5,
                pointHoverRadius: 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        font: {
                            size: 12,
                            family: 'Poppins'
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Daromad: ${formatPrice(context.parsed.y)} so'm`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return formatPrice(value) + ' so\'m';
                        },
                        font: {
                            size: 10,
                            family: 'Poppins'
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    }
                },
                x: {
                    ticks: {
                        font: {
                            size: 10,
                            family: 'Poppins'
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// Render Monthly Revenue Chart (Bar)
function renderMonthlyRevenueChart() {
    const ctx = document.getElementById('monthlyRevenueChart');
    if (!ctx) return;
    
    // Get last 12 months revenue
    const last12Months = [];
    const revenueData = [];
    
    for (let i = 11; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthStr = date.toLocaleDateString('uz-UZ', { month: 'short' });
        last12Months.push(monthStr);
        
        const monthRevenue = orders
            .filter(o => {
                if (o.status !== 'completed' || !o.createdAt) return false;
                const orderDate = new Date(o.createdAt);
                return orderDate.getMonth() === date.getMonth() && orderDate.getFullYear() === date.getFullYear();
            })
            .reduce((sum, o) => sum + (o.total || 0), 0);
        
        revenueData.push(monthRevenue);
    }
    
    // Destroy existing chart if exists
    if (monthlyRevenueChart) {
        monthlyRevenueChart.destroy();
    }
    
    monthlyRevenueChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: last12Months,
            datasets: [{
                label: 'Daromad (so\'m)',
                data: revenueData,
                backgroundColor: 'rgba(112, 0, 255, 0.8)',
                borderColor: '#7000FF',
                borderWidth: 2,
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        font: {
                            size: 12,
                            family: 'Poppins'
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Daromad: ${formatPrice(context.parsed.y)} so'm`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return formatPrice(value) + ' so\'m';
                        },
                        font: {
                            size: 10,
                            family: 'Poppins'
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    }
                },
                x: {
                    ticks: {
                        font: {
                            size: 10,
                            family: 'Poppins'
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// Render Popular Products Chart (Bar)
function renderPopularProductsChart() {
    const ctx = document.getElementById('popularProductsChart');
    if (!ctx) return;
    
    // Calculate product sales
    const productSales = {};
    
    orders.forEach(order => {
        if (order.status === 'completed' && order.items) {
            order.items.forEach(item => {
                const productName = item.name || 'Noma\'lum';
                if (!productSales[productName]) {
                    productSales[productName] = 0;
                }
                productSales[productName] += item.quantity || 0;
            });
        }
    });
    
    // Sort by sales and get top 10
    const sortedProducts = Object.entries(productSales)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10);
    
    const productNames = sortedProducts.map(p => p[0]);
    const salesData = sortedProducts.map(p => p[1]);
    
    // Destroy existing chart if exists
    if (popularProductsChart) {
        popularProductsChart.destroy();
    }
    
    popularProductsChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: productNames,
            datasets: [{
                label: 'Sotilgan miqdor',
                data: salesData,
                backgroundColor: 'rgba(255, 107, 0, 0.8)',
                borderColor: '#FF6B00',
                borderWidth: 2,
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            indexAxis: 'y',
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        font: {
                            size: 12,
                            family: 'Poppins'
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `Sotilgan: ${context.parsed.x} ta`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        stepSize: 1,
                        font: {
                            size: 10,
                            family: 'Poppins'
                        }
                    },
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    }
                },
                y: {
                    ticks: {
                        font: {
                            size: 10,
                            family: 'Poppins'
                        }
                    },
                    grid: {
                        display: false
                    }
                }
            }
        }
    });
}

// Load Menu
// Boshombor dan ostatkani olish funksiyasi
function getProductStock(productName) {
    try {
        // Boshombor state'ni olish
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

// Boshombor dan rasmni olish funksiyasi
function getProductImageFromBoshombor(productName, boshomborId) {
    try {
        // Boshombor state'ni olish
        const STORAGE_KEY = 'account-book-records-v1';
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return '';
        
        const boshomborState = JSON.parse(raw);
        const goodsList = Array.isArray(boshomborState.goodsList) ? boshomborState.goodsList : [];
        
        // Tovar nomi yoki boshomborId bo'yicha rasmni topish
        let productImage = '';
        
        // Avval boshomborId bo'yicha qidirish
        if (boshomborId) {
            const productById = goodsList.find(item => item.id === boshomborId);
            if (productById && productById.image && productById.image.trim() !== '') {
                productImage = productById.image;
                return productImage;
            }
        }
        
        // Agar boshomborId bo'yicha topilmasa, tovar nomi bo'yicha qidirish
        if (productName) {
            const productByName = goodsList.find(item => 
                item.name && item.name.toLowerCase() === productName.toLowerCase()
            );
            if (productByName && productByName.image && productByName.image.trim() !== '') {
                productImage = productByName.image;
                return productImage;
            }
        }
        
        return '';
    } catch (error) {
        console.error('Boshombor dan rasmni olishda xatolik:', error);
        return '';
    }
}

// Load Products (renamed from loadMenu)
function loadProducts() {
    // Check which section is active
    const productsSection = document.getElementById('products');
    const menuSection = document.getElementById('menu');
    const isProductsSection = productsSection && productsSection.classList.contains('active');
    
    const grid = isProductsSection 
        ? document.getElementById('productsGridAdmin') 
        : (document.getElementById('menuGridAdmin') || document.getElementById('productsGridAdmin'));
    if (!grid) return;

    // Reload products from localStorage - prioritize storeProducts
    const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
    const storedMenu = JSON.parse(localStorage.getItem('restaurantMenu')) || [];
    
    // Use storeProducts if available, otherwise use restaurantMenu
    // Barcha ma'lumotlar saqlanib qolishi uchun hech narsani o'chirmaymiz
    if (storedProducts.length > 0) {
        menuItems = storedProducts;
        // Sync restaurantMenu to match storeProducts (faqat sinxronlashtirish, o'chirish emas)
        if (JSON.stringify(storedProducts) !== JSON.stringify(storedMenu)) {
            localStorage.setItem('restaurantMenu', JSON.stringify(storedProducts));
        }
    } else if (storedMenu.length > 0) {
        // If storeProducts is empty but restaurantMenu exists, sync to storeProducts
        menuItems = storedMenu;
        localStorage.setItem('storeProducts', JSON.stringify(storedMenu));
    } else {
        // Agar ikkalasi ham bo'sh bo'lsa, menuItems ni bo'sh qoldiramiz
        menuItems = [];
    }
    
    // Barcha ma'lumotlar saqlanib qolishi uchun localStorage ni yangilash
    // (hech qanday filtrlash yoki o'chirish yo'q)
    if (menuItems.length > 0) {
        localStorage.setItem('storeProducts', JSON.stringify(menuItems));
        localStorage.setItem('restaurantMenu', JSON.stringify(menuItems));
    }

    if (menuItems.length === 0) {
        grid.innerHTML = '<p class="empty-message">Hozircha mahsulotlar yo\'q. Yangi mahsulot qo\'shing.</p>';
        return;
    }
    
    // Kategoriyalarni yuklash (agar hali yuklanmagan bo'lsa)
    if (!categories || categories.length === 0) {
        loadCategories();
    }

    // Group menu items by category
    const itemsByCategory = {};
    const uncategorizedItems = [];
    
    menuItems.forEach(item => {
        const categoryId = item.category || item.categoryId;
        const categoryName = item.categoryName || null;
        
        let category = null;
        
        if (categoryId) {
            // Avval ID bo'yicha qidirish
            category = categories.find(c => {
                const cId = typeof c.id === 'string' ? parseInt(c.id) : c.id;
                const itemCategoryId = typeof categoryId === 'string' ? parseInt(categoryId) : categoryId;
                return cId === itemCategoryId;
            });
            
            // Agar ID bo'yicha topilmasa, kategoriya nomi bo'yicha qidirish
            if (!category && categoryName) {
                category = categories.find(c => 
                    (c.name || '').toLowerCase() === categoryName.toLowerCase()
                );
            }
        } else if (categoryName) {
            // Faqat kategoriya nomi bo'lsa, nom bo'yicha qidirish
            category = categories.find(c => 
                (c.name || '').toLowerCase() === categoryName.toLowerCase()
            );
        }
        
        // Agar hali ham kategoriya topilmasa va categoryId string bo'lsa, uni kategoriya nomi sifatida qidirish
        if (!category && categoryId && typeof categoryId === 'string' && isNaN(parseInt(categoryId))) {
            category = categories.find(c => 
                (c.name || '').toLowerCase() === categoryId.toLowerCase()
            );
        }
        
        if (category) {
            const finalCategoryName = category.name;
            if (!itemsByCategory[finalCategoryName]) {
                itemsByCategory[finalCategoryName] = {
                    category: category,
                    items: []
                };
            }
            itemsByCategory[finalCategoryName].items.push(item);
        } else {
            uncategorizedItems.push(item);
        }
    });

    // Sort categories by order (root categories first, then subcategories)
    const sortedCategoryNames = Object.keys(itemsByCategory).sort((a, b) => {
        const catA = itemsByCategory[a].category;
        const catB = itemsByCategory[b].category;
        
        // Root categories first
        if (!catA.parentId && catB.parentId) return -1;
        if (catA.parentId && !catB.parentId) return 1;
        
        // If both are root or both are subcategories, sort by name
        return a.localeCompare(b);
    });

    let html = '';

    // Render categorized items
    sortedCategoryNames.forEach(categoryName => {
        const categoryData = itemsByCategory[categoryName];
        const category = categoryData.category;
        const items = categoryData.items;
        
        // Ona kategoriya olib tashlandi
        const categoryDisplayName = `${category.emoji} ${category.name}`;
        
        html += `
            <div class="category-section">
                <div class="category-section-header">
                    <h3 class="category-title">${categoryDisplayName}</h3>
                    <span class="category-item-count">${items.length} ta mahsulot</span>
                </div>
                <div class="menu-grid-admin-category">
                    ${items.map(item => {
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
                        
                        const discountPrice = discount ? discount.newPrice : null;
                        const originalPrice = item.price;
                        
                        // Boshombor dan ostatkani olish
                        const stock = getProductStock(item.name);
                        const stockDisplay = stock > 0 ? stock : 0;
                        const stockClass = stock <= 0 ? 'style="color: #ef4444; font-weight: 600;"' : 'style="color: #10b981; font-weight: 600;"';
                        return `
                        <div class="menu-item-admin">
                            <div class="menu-item-header">
                                <div class="menu-item-emoji">${item.emoji}</div>
                            </div>
                            <h3>${item.name}</h3>
                            <p style="color: #666; margin: 0.5rem 0;">${item.description}</p>
                            ${discountPrice ? `
                            <div style="margin: 0.5rem 0;">
                                <p style="font-size: 1.3rem; font-weight: 700; color: var(--primary-color); margin: 0;">
                                    ${formatPrice(discountPrice)} so'm
                                </p>
                                <p style="font-size: 1rem; color: #999; text-decoration: line-through; margin: 0.25rem 0 0 0;">
                                    ${formatPrice(originalPrice)} so'm
                                </p>
                                <span style="background: #ef4444; color: white; padding: 2px 8px; border-radius: 4px; font-size: 0.85rem; font-weight: 600;">
                                    -${discount.discountPercent}%
                                </span>
                            </div>
                            ` : `
                            <p style="font-size: 1.3rem; font-weight: 700; color: var(--primary-color);">
                                ${formatPrice(originalPrice)} so'm
                            </p>
                            `}
                            <p ${stockClass} style="margin-top: 0.5rem; font-size: 0.9rem;">
                                📦 Ostatka: ${stockDisplay} ta
                            </p>
                        </div>
                    `;
                    }).join('')}
                </div>
            </div>
        `;
    });

    // Render uncategorized items if any
    if (uncategorizedItems.length > 0) {
        html += `
            <div class="category-section">
                <div class="category-section-header">
                    <h3 class="category-title">📦 Kategoriyasi yo'q mahsulotlar</h3>
                    <span class="category-item-count">${uncategorizedItems.length} ta mahsulot</span>
                </div>
                <div class="menu-grid-admin-category">
                    ${uncategorizedItems.map(item => {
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
                        
                        const discountPrice = discount ? discount.newPrice : null;
                        const originalPrice = item.price;
                        
                        // Boshombor dan ostatkani olish
                        const stock = getProductStock(item.name);
                        const stockDisplay = stock > 0 ? stock : 0;
                        const stockClass = stock <= 0 ? 'style="color: #ef4444; font-weight: 600;"' : 'style="color: #10b981; font-weight: 600;"';
                        
                        // Rasmni olish - avval item.image dan, agar bo'sh bo'lsa boshombor.html'dan
                        let productImage = item.image && item.image.trim() !== '' ? item.image : '';
                        
                        // Agar rasm bo'sh bo'lsa, boshombor.html'dan olish
                        if (!productImage || productImage.trim() === '') {
                            productImage = getProductImageFromBoshombor(item.name, item.boshomborId);
                            
                            // Agar boshombor.html'dan rasm topilsa, uni item.image ga saqlash (keyingi safar tezroq bo'lishi uchun)
                            if (productImage && productImage.trim() !== '') {
                                item.image = productImage;
                                // localStorage ga yangilash
                                const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
                                const productIndex = storedProducts.findIndex(p => p.id === item.id);
                                if (productIndex !== -1) {
                                    storedProducts[productIndex].image = productImage;
                                    localStorage.setItem('storeProducts', JSON.stringify(storedProducts));
                                    localStorage.setItem('restaurantMenu', JSON.stringify(storedProducts));
                                    localStorage.setItem('adminMenu', JSON.stringify(storedProducts));
                                }
                            }
                        }
                        
                        // Rasmni ko'rsatish - agar rasm bo'lsa, rasmni ko'rsatish, aks holda emoji
                        const imageDisplay = productImage && productImage.trim() !== '' 
                            ? `<div style="position: relative; width: 100%; margin-bottom: 0.5rem;">
                                <img src="${productImage}" alt="${item.name}" style="width: 100%; height: 200px; object-fit: cover; border-radius: 8px; display: block;" 
                                     onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
                                <div class="menu-item-emoji" style="display: none; font-size: 3rem; text-align: center; padding: 1rem 0; background: #f5f5f5; border-radius: 8px;">${item.emoji}</div>
                               </div>`
                            : `<div class="menu-item-emoji" style="font-size: 3rem; text-align: center; padding: 1rem 0; background: #f5f5f5; border-radius: 8px; margin-bottom: 0.5rem;">${item.emoji}</div>`;
                        
                        return `
                        <div class="menu-item-admin">
                            <div class="menu-item-header" style="position: relative;">
                                ${imageDisplay}
                            </div>
                            <h3>${item.name}</h3>
                            <p style="color: #666; margin: 0.5rem 0;">${item.description}</p>
                            ${discountPrice ? `
                            <div style="margin: 0.5rem 0;">
                                <p style="font-size: 1.3rem; font-weight: 700; color: var(--primary-color); margin: 0;">
                                    ${formatPrice(discountPrice)} so'm
                                </p>
                                <p style="font-size: 1rem; color: #999; text-decoration: line-through; margin: 0.25rem 0 0 0;">
                                    ${formatPrice(originalPrice)} so'm
                                </p>
                                <span style="background: #ef4444; color: white; padding: 2px 8px; border-radius: 4px; font-size: 0.85rem; font-weight: 600;">
                                    -${discount.discountPercent}%
                                </span>
                            </div>
                            ` : `
                            <p style="font-size: 1.3rem; font-weight: 700; color: var(--primary-color);">
                                ${formatPrice(originalPrice)} so'm
                            </p>
                            `}
                            <p ${stockClass} style="margin-top: 0.5rem; font-size: 0.9rem;">
                                📦 Ostatka: ${stockDisplay} ta
                            </p>
                        </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    grid.innerHTML = html;
}

// Open Menu Item Modal
function openMenuItemModal(item = null) {
    const modal = document.getElementById('menuItemModal');
    const form = document.getElementById('menuItemForm');
    const title = document.getElementById('modalTitle');
    const itemImagePreview = document.getElementById('itemImagePreview');
    const itemImagePreviewImg = document.getElementById('itemImagePreviewImg');
    const itemImageFile = document.getElementById('itemImageFile');
    
    // Kategoriya tanlash olib tashlandi - kategoriya faqat boshombor'dan keladi

    if (item) {
        title.textContent = 'Mahsulotni Tahrirlash';
        document.getElementById('itemName').value = item.name;
        document.getElementById('itemDescription').value = item.description || '';
        document.getElementById('itemPrice').value = item.price;
        
        // Kategoriya tanlash olib tashlandi
        if (document.getElementById('itemStock')) {
            document.getElementById('itemStock').value = item.stock || 0;
        }
        
        // Rasmni ko'rsatish - faqat ko'rsatish, qo'shish emas (rasm qo'shish olib tashlandi)
        const imageValue = item.image || '';
        
        // Rasmni ko'rsatish (faqat mavjud rasmni ko'rsatish)
        if (imageValue && imageValue.trim() !== '' && itemImagePreview && itemImagePreviewImg) {
            // Oldingi error handler'larni olib tashlash
            itemImagePreviewImg.onerror = null;
            itemImagePreviewImg.onload = null;
            
            if (imageValue.startsWith('data:image') || imageValue.startsWith('http://') || imageValue.startsWith('https://')) {
                itemImagePreviewImg.src = imageValue;
                
                // Base64 rasm uchun darhol ko'rsatish
                if (imageValue.startsWith('data:image')) {
                    itemImagePreview.style.display = 'block';
                } else {
                    // URL rasm uchun onload va onerror handler'lar
                    itemImagePreviewImg.onload = () => {
                        itemImagePreview.style.display = 'block';
                        console.log('Mavjud rasm preview dan ko\'rsatildi');
                    };
                    itemImagePreviewImg.onerror = (e) => {
                        console.warn('Mavjud rasmni ko\'rsatishda xatolik, lekin rasm saqlanadi:', e);
                        // Alert chiqarmasdan, faqat console'da log qoldirish
                        // Preview ni ko'rsatishga harakat qilish
                        itemImagePreview.style.display = 'block';
                    };
                }
            } else {
                itemImagePreview.style.display = 'none';
            }
        } else if (itemImagePreview) {
            itemImagePreview.style.display = 'none';
        }
        form.dataset.editId = item.id;
    } else {
        title.textContent = 'Yangi Mahsulot Qo\'shish';
        form.reset();
        // Preview ni yashirish va barcha input'larni tozalash
        if (itemImagePreview) {
            itemImagePreview.style.display = 'none';
        }
        if (itemImageFile) {
            itemImageFile.value = '';
        }
        const itemImageUrl = document.getElementById('itemImageUrl');
        const itemImageInput = document.getElementById('itemImage');
        const loadImageFromUrl = document.getElementById('loadImageFromUrl');
        if (itemImageUrl) {
            itemImageUrl.value = '';
        }
        if (itemImageInput) {
            itemImageInput.value = '';
        }
        if (loadImageFromUrl) {
            loadImageFromUrl.disabled = false;
            loadImageFromUrl.textContent = 'Rasmni Yuklash';
        }
        delete form.dataset.editId;
    }

    modal.classList.add('active');
}

// Close Menu Item Modal
function closeMenuItemModal() {
    document.getElementById('menuItemModal').classList.remove('active');
    document.getElementById('menuItemForm').reset();
    // Preview ni yashirish va file input ni tozalash
    const itemImagePreview = document.getElementById('itemImagePreview');
    const itemImageFile = document.getElementById('itemImageFile');
    const itemImagePreviewImg = document.getElementById('itemImagePreviewImg');
    const itemImageUrl = document.getElementById('itemImageUrl');
    const itemImageInput = document.getElementById('itemImage');
    const loadImageFromUrl = document.getElementById('loadImageFromUrl');
    
    if (itemImagePreview) {
        itemImagePreview.style.display = 'none';
    }
    if (itemImageFile) {
        itemImageFile.value = '';
    }
    if (itemImagePreviewImg) {
        itemImagePreviewImg.src = '';
    }
    if (itemImageUrl) {
        itemImageUrl.value = '';
    }
    if (itemImageInput) {
        itemImageInput.value = '';
    }
    if (loadImageFromUrl) {
        loadImageFromUrl.disabled = false;
        loadImageFromUrl.textContent = 'Rasmni Yuklash';
    }
}

// Boshombor ga mahsulotlarni sinxronlashtirish (avtomatik)
function syncProductsToBoshombor() {
    try {
        const STORAGE_KEY = 'account-book-records-v1';
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        
        const boshomborState = JSON.parse(raw);
        const existingGoodsList = Array.isArray(boshomborState.goodsList) ? boshomborState.goodsList : [];
        const existingAdminIds = new Map(existingGoodsList.map(g => [g.adminPanelId, g]));
        
        menuItems.forEach(product => {
            const productName = (product.name || '').trim();
            if (!productName) return;
            
            // Kategoriyani topish
            let categoryName = '';
            if (product.categoryName) {
                categoryName = product.categoryName;
            } else if (product.categoryId) {
                const category = categories.find(c => c.id === product.categoryId);
                if (category) {
                    categoryName = category.name;
                }
            } else if (product.category && typeof product.category === 'string' && isNaN(parseInt(product.category))) {
                categoryName = product.category;
            }
            
            const productId = product.id;
            
            if (productId && existingAdminIds.has(productId)) {
                // Yangilash
                const index = existingGoodsList.findIndex(g => g.adminPanelId === productId);
                if (index !== -1) {
                    existingGoodsList[index] = {
                        ...existingGoodsList[index],
                        name: productName,
                        category: categoryName,
                        unit: Number(product.unitPrice || product.price || 0),
                        sale: Number(product.salePrice || product.price || 0),
                        notes: product.description || product.notes || productName,
                        updatedAt: Date.now(),
                        adminPanelId: productId
                    };
                }
            } else {
                // Yangi tovar qo'shish
                const nameLower = productName.toLowerCase();
                const existingNames = new Set(existingGoodsList.map(g => (g.name || '').toLowerCase()));
                if (!existingNames.has(nameLower)) {
                    existingGoodsList.push({
                        id: product.boshomborId || Date.now() + Math.random() * 1000,
                        name: productName,
                        category: categoryName,
                        unit: Number(product.unitPrice || product.price || 0),
                        sale: Number(product.salePrice || product.price || 0),
                        notes: product.description || product.notes || productName,
                        createdAt: product.createdAt || Date.now(),
                        updatedAt: Date.now(),
                        adminPanelId: productId
                    });
                }
            }
        });
        
        boshomborState.goodsList = existingGoodsList;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(boshomborState));
    } catch (error) {
        console.error('Boshombor ga mahsulotlarni sinxronlashtirishda xatolik:', error);
    }
}

// Save Menu to localStorage - sync all keys
function saveMenu() {
    // storeProducts is the primary key - save to it first
    localStorage.setItem('storeProducts', JSON.stringify(menuItems));
    // Also save to restaurantMenu and adminMenu for compatibility
    localStorage.setItem('restaurantMenu', JSON.stringify(menuItems));
    localStorage.setItem('adminMenu', JSON.stringify(menuItems));
    console.log('Mahsulotlar saqlandi (storeProducts, restaurantMenu, adminMenu):', menuItems);
    
    // Boshombor ga avtomatik sinxronlashtirish
    syncProductsToBoshombor();
    
    // Trigger custom event to notify all pages (home.html, products.html, categories.html)
    window.dispatchEvent(new CustomEvent('productsUpdated'));
}

// Handle Menu Item Submit
function handleMenuItemSubmit(e) {
    e.preventDefault();
    
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    const form = e.target;
    const name = document.getElementById('itemName').value.trim();
    const description = document.getElementById('itemDescription').value.trim();
    const price = parseInt(document.getElementById('itemPrice').value);
    
    if (!name || !description || !price) {
        showNotification('Iltimos, barcha maydonlarni to\'ldiring!', 'error');
        return;
    }
    
    const stock = document.getElementById('itemStock') ? parseInt(document.getElementById('itemStock').value) || 0 : 0;
    
    // Rasmni olish - faqat mavjud rasmni saqlash (rasm qo'shish olib tashlandi, faqat boshombor.html'dan qo'shiladi)
    let image = '';
    
    // Tahrirlashda mavjud rasmni saqlash
    if (form.dataset.editId) {
        const existingItem = menuItems.find(m => m.id === parseInt(form.dataset.editId));
        if (existingItem && existingItem.image && existingItem.image.trim() !== '') {
            image = existingItem.image;
            console.log('Rasm mavjud mahsulotdan olindi:', image.substring(0, 50) + '...');
        }
    }
    
    console.log('Yakuniy rasm:', image ? (image.substring(0, 50) + '...') : 'BO\'SH');
    
    // Kategoriya tanlash olib tashlandi - kategoriya faqat boshombor'dan keladi
    // Mavjud mahsulotdan kategoriyani olish yoki null qoldirish
    const existingItem = form.dataset.editId ? menuItems.find(m => m.id === parseInt(form.dataset.editId)) : null;
    const categoryId = existingItem ? (existingItem.categoryId || existingItem.category || null) : null;
    
    // Emoji ni avtomatik belgilash - agar rasm bo'lsa emoji bo'lmaydi, aks holda default emoji
    const emoji = image ? '📦' : '📦'; // Default emoji, rasm bo'lsa ham saqlanadi
    
    const item = {
        id: form.dataset.editId ? parseInt(form.dataset.editId) : Date.now(),
        name: name,
        description: description,
        price: price,
        categoryId: categoryId,
        category: categoryId ? categoryId.toString() : '', // Kategoriya ID ni string sifatida saqlash, null bo'lsa bo'sh string
        emoji: emoji, // Default emoji
        stock: stock,
        image: image,
        isNew: !form.dataset.editId, // New items are marked as new
        isFeatured: false
    };
    
    // Agar tahrirlash bo'lsa, mavjud ma'lumotlarni saqlash
    if (form.dataset.editId) {
        const index = menuItems.findIndex(m => m.id === parseInt(form.dataset.editId));
        if (index !== -1) {
            // Preserve existing properties
            const existing = menuItems[index];
            // Barcha mavjud ma'lumotlarni saqlash
            Object.keys(existing).forEach(key => {
                if (!item.hasOwnProperty(key) || key === 'categoryId' || key === 'category') {
                    // categoryId va category ni yangilash, qolganlarini saqlash
                    if (key !== 'categoryId' && key !== 'category') {
                        item[key] = existing[key];
                    }
                }
            });
            
            // Rasmni saqlash - MUHIM! Rasmni majburiy saqlash
            // Agar yangi rasm qo'shilgan bo'lsa, uni saqlash
            if (image && image.trim() !== '') {
                item.image = image;
                console.log('Rasm yangilandi:', image.substring(0, 50) + '...');
            } else {
                // Agar rasm input bo'sh bo'lsa, preview dan olish
                const itemImagePreviewImg = document.getElementById('itemImagePreviewImg');
                if (itemImagePreviewImg && itemImagePreviewImg.src && itemImagePreviewImg.src.trim() !== '') {
                    const previewSrc = itemImagePreviewImg.src;
                    if (previewSrc.startsWith('data:image') || previewSrc.startsWith('http://') || previewSrc.startsWith('https://')) {
                        item.image = previewSrc;
                        console.log('Rasm preview dan olindi va saqlandi:', previewSrc.substring(0, 50) + '...');
                    } else if (existing.image) {
                        // Agar preview ham yo'q bo'lsa, mavjud rasmni saqlash
                        item.image = existing.image;
                        console.log('Mavjud rasm saqlandi:', existing.image.substring(0, 50) + '...');
                    } else {
                        item.image = '';
                        console.log('Rasm bo\'sh qoldirildi');
                    }
                } else if (existing.image) {
                    // Agar preview ham yo'q bo'lsa, mavjud rasmni saqlash
                    item.image = existing.image;
                    console.log('Mavjud rasm saqlandi (preview yo\'q):', existing.image.substring(0, 50) + '...');
                } else {
                    item.image = '';
                    console.log('Rasm bo\'sh qoldirildi (mavjud rasm ham yo\'q)');
                }
            }
            
            // Rasmni tekshirish va saqlash
            console.log('Saqlanayotgan mahsulot:', {
                id: item.id,
                name: item.name,
                image: item.image ? (item.image.substring(0, 50) + '...') : 'BO\'SH'
            });
            
            menuItems[index] = item;
            
            // Rasmni tekshirish - saqlangandan keyin
            const savedItem = menuItems[index];
            if (savedItem) {
                console.log('Tahrirlashdan keyin saqlangan mahsulot:', {
                    id: savedItem.id,
                    name: savedItem.name,
                    image: savedItem.image ? (savedItem.image.substring(0, 50) + '...') : 'BO\'SH'
                });
                
                if (!savedItem.image || savedItem.image.trim() === '') {
                    console.warn('DIQQAT: Rasm saqlanmadi! Mahsulot:', savedItem.name);
                }
            }
            
            showNotification('Mahsulot yangilandi!');
        }
    } else {
        // Rasmni tekshirish - yangi mahsulot
        console.log('Yangi mahsulot qo\'shilmoqda:', {
            id: item.id,
            name: item.name,
            image: item.image ? (item.image.substring(0, 50) + '...') : 'BO\'SH'
        });
        
        menuItems.push(item);
        showNotification('Yangi mahsulot qo\'shildi!');
    }

    // Rasmni tekshirish va saqlash
    console.log('Saqlanayotgan mahsulotlar soni:', menuItems.length);
    const itemWithImage = menuItems.find(m => m.id === item.id);
    if (itemWithImage) {
        console.log('Saqlanayotgan mahsulot:', {
            id: itemWithImage.id,
            name: itemWithImage.name,
            image: itemWithImage.image ? (itemWithImage.image.substring(0, 50) + '...') : 'BO\'SH'
        });
    }

    saveMenu();
    
    // Rasmni tekshirish - saqlangandan keyin localStorage dan
    setTimeout(() => {
        const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
        const savedProduct = storedProducts.find(p => p.id === item.id);
        if (savedProduct) {
            console.log('localStorage dan olingan mahsulot:', {
                id: savedProduct.id,
                name: savedProduct.name,
                image: savedProduct.image ? (savedProduct.image.substring(0, 50) + '...') : 'BO\'SH'
            });
            
            if (!savedProduct.image || savedProduct.image.trim() === '') {
                console.error('XATOLIK: Rasm localStorage ga saqlanmadi!');
            } else {
                console.log('Muvaffaqiyat: Rasm localStorage ga saqlandi!');
            }
        }
    }, 100);
    
    loadProducts();
    closeMenuItemModal();
    
    // Trigger custom event to notify products.html if it's open
    window.dispatchEvent(new CustomEvent('productsUpdated'));
}

// Edit Menu Item
function editMenuItem(id) {
    const item = menuItems.find(m => m.id === id);
    if (item) {
        openMenuItemModal(item);
    }
}

// Delete Menu Item
function deleteMenuItem(id) {
    if (confirm('Bu mahsulotni o\'chirishni tasdiqlaysizmi?')) {
        menuItems = menuItems.filter(m => m.id !== id);
        saveMenu();
        loadProducts();
        showNotification('Mahsulot o\'chirildi');
        
        // Trigger custom event to notify products.html if it's open
        window.dispatchEvent(new CustomEvent('productsUpdated'));
    }
}

// Delete All Products - DISABLED (only single item deletion allowed)
function deleteAllProducts() {
    showNotification('Bu funksiya o\'chirilgan. Faqat bitta-bitta o\'chirish mumkin.', 'error');
    return;
    
    // DISABLED CODE - Only single item deletion is allowed
    /*
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    if (confirm('Barcha mahsulotlarni o\'chirishni tasdiqlaysizmi? Bu amalni qaytarib bo\'lmaydi!')) {
        if (confirm('Bu juda xavfli amal! Barcha mahsulotlar o\'chiriladi. Yana bir bor tasdiqlaysizmi?')) {
            // Barcha mahsulotlarni o'chirish
            menuItems = [];
            
            // localStorage'dan ham o'chirish
            localStorage.setItem('storeProducts', JSON.stringify([]));
            localStorage.setItem('restaurantMenu', JSON.stringify([]));
            localStorage.setItem('adminMenu', JSON.stringify([]));
            
            // Chegirmadagi mahsulotlarni ham o'chirish
            discountedProducts = [];
            localStorage.setItem('discountedProducts', JSON.stringify([]));
            
            // UI ni yangilash
            loadProducts();
            loadDiscounts();
            
            showNotification('Barcha mahsulotlar o\'chirildi', 'success');
            
            // Trigger custom event to notify products.html if it's open
            window.dispatchEvent(new CustomEvent('productsUpdated'));
        }
    }
    */
}

// Delete All Data - DISABLED (only single item deletion allowed)
function deleteAllData() {
    showNotification('Bu funksiya o\'chirilgan. Faqat bitta-bitta o\'chirish mumkin.', 'error');
    return;
    
    // DISABLED CODE - Only single item deletion is allowed
    /*
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    // Birinchi tasdiqlash
    const firstConfirm = prompt('BU JUDDA XAVFLI AMAL!\n\nBarcha ma\'lumotlar o\'chiriladi:\n- Barcha mahsulotlar\n- Barcha kategoriyalar\n- Barcha zakazlar\n- Barcha chegirmalar\n- Barcha reklamalar\n\nDavom etish uchun "O\'CHIRISH" so\'zini kiriting:');
    
    if (firstConfirm !== 'O\'CHIRISH') {
        showNotification('Amal bekor qilindi', 'error');
        return;
    }
    
    // Ikkinchi tasdiqlash
    if (!confirm('Yana bir bor tasdiqlaysizmi? Bu amalni qaytarib bo\'lmaydi va BARCHA ma\'lumotlar yo\'qoladi!')) {
        showNotification('Amal bekor qilindi', 'error');
        return;
    }
    
    // Uchinchi tasdiqlash - eng oxirgi
    if (!confirm('OXIRGI CHANCE! Barcha ma\'lumotlar o\'chiriladi. Haqiqatan ham davom etasizmi?')) {
        showNotification('Amal bekor qilindi', 'error');
        return;
    }
    
    try {
        // Barcha mahsulotlarni o'chirish
        menuItems = [];
        localStorage.setItem('storeProducts', JSON.stringify([]));
        localStorage.setItem('restaurantMenu', JSON.stringify([]));
        localStorage.setItem('adminMenu', JSON.stringify([]));
        
        // Barcha kategoriyalarni o'chirish
        categories = [];
        localStorage.setItem('restaurantCategories', JSON.stringify([]));
        
        // Barcha zakazlarni o'chirish
        orders = [];
        localStorage.setItem('adminOrders', JSON.stringify([]));
        localStorage.setItem('completedOrders', JSON.stringify([]));
        
        // Barcha chegirmalarni o'chirish
        discountedProducts = [];
        localStorage.setItem('discountedProducts', JSON.stringify([]));
        
        // Barcha reklamalarni o'chirish
        ads = [];
        localStorage.setItem('restaurantAds', JSON.stringify([]));
        
        // UI ni yangilash
        loadProducts();
        loadCategories();
        loadOrders();
        loadAds();
        updateStats();
        
        showNotification('Barcha ma\'lumotlar muvaffaqiyatli o\'chirildi!', 'success');
        
        // Trigger custom events
        window.dispatchEvent(new CustomEvent('productsUpdated'));
        window.dispatchEvent(new CustomEvent('categoriesUpdated'));
        
        console.log('Barcha ma\'lumotlar o\'chirildi');
    } catch (error) {
        console.error('Ma\'lumotlarni o\'chirishda xatolik:', error);
        showNotification('Xatolik yuz berdi!', 'error');
    }
    */
}

// Save Functions
function saveOrders() {
    localStorage.setItem('adminOrders', JSON.stringify(orders));
}

// Load Users
function loadUsers() {
    const tbody = document.getElementById('usersTableBody');
    if (!tbody) return;
    
    // Load users from localStorage
    const users = JSON.parse(localStorage.getItem('users')) || [];
    const adminUsers = JSON.parse(localStorage.getItem('adminUsers')) || [];
    
    // Combine both sources and remove duplicates
    const allUsers = [...users];
    adminUsers.forEach(adminUser => {
        if (!allUsers.find(u => u.id === adminUser.id || u.phone === adminUser.phone)) {
            allUsers.push(adminUser);
        }
    });
    
    // Sort by registration date (newest first)
    allUsers.sort((a, b) => {
        const dateA = new Date(a.registeredAt || 0);
        const dateB = new Date(b.registeredAt || 0);
        return dateB - dateA;
    });
    
    if (allUsers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="empty-message">Hozircha foydalanuvchilar yo\'q</td></tr>';
        return;
    }
    
    tbody.innerHTML = allUsers.map((user, index) => `
        <tr>
            <td>${index + 1}</td>
            <td><strong>${user.name || 'Noma\'lum'}</strong></td>
            <td>${user.phone || 'N/A'}</td>
            <td>${user.phone || 'N/A'}</td>
            <td>${user.password || 'N/A'}</td>
            <td>${user.registeredAt ? formatDate(user.registeredAt) : 'N/A'}</td>
        </tr>
    `).join('');
}

// Utility Functions
function formatPrice(price) {
    return price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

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

function getStatusText(status) {
    const statusMap = {
        'pending': 'Kutilmoqda',
        'preparing': 'Tayyorlanmoqda',
        'ready': 'Tayyor',
        'completed': 'Bajarilgan'
    };
    return statusMap[status] || status;
}

// Load Categories
function loadCategories() {
    // Kategoriyalarni localStorage dan yuklash
    categories = JSON.parse(localStorage.getItem('restaurantCategories')) || [];
    
    const categoriesList = document.getElementById('categoriesList');
    if (!categoriesList) return;
    
    // Ona kategoriya olib tashlandi - barcha kategoriyalar teng darajada
    const allCategories = categories.filter(c => true); // Barcha kategoriyalar
    
    let html = '';
    
    if (allCategories.length === 0) {
        html = '<p class="empty-message">Hozircha kategoriyalar yo\'q. "Yangi Kategoriya Qo\'shish" tugmasini bosing.</p>';
    } else {
        allCategories.forEach(category => {
            html += `
                <div class="category-card" data-id="${category.id}">
                    <div class="category-header">
                        <div class="category-info">
                            <span class="category-emoji">${category.emoji}</span>
                            <div>
                                <h3>${category.name}</h3>
                                ${category.description ? `<p>${category.description}</p>` : ''}
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });
    }
    
    categoriesList.innerHTML = html;
}

// Add Child Category
// addChildCategory funksiyasi olib tashlandi - ona kategoriya funksiyasi yo'q

// Open Category Modal
function openCategoryModal(category = null) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    const modal = document.getElementById('categoryModal');
    const form = document.getElementById('categoryForm');
    const title = document.getElementById('categoryModalTitle');
    
    // Ona kategoriya olib tashlandi
    
    if (category) {
        title.textContent = 'Kategoriyani Tahrirlash';
        document.getElementById('categoryName').value = category.name;
        document.getElementById('categoryDescription').value = category.description || '';
        document.getElementById('categoryEmoji').value = category.emoji;
        form.dataset.editId = category.id;
    } else {
        title.textContent = 'Yangi Kategoriya Qo\'shish';
        form.reset();
        delete form.dataset.editId;
    }
    
    modal.classList.add('active');
}

// Close Category Modal
function closeCategoryModal() {
    document.getElementById('categoryModal').classList.remove('active');
    document.getElementById('categoryForm').reset();
}

// Handle Category Submit
function handleCategorySubmit(e) {
    e.preventDefault();
    
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    const form = e.target;
    const name = document.getElementById('categoryName').value.trim();
    const description = document.getElementById('categoryDescription').value.trim();
    const emoji = document.getElementById('categoryEmoji').value.trim();
    
    if (!name || !emoji) {
        showNotification('Iltimos, barcha maydonlarni to\'ldiring!', 'error');
        return;
    }
    
    const category = {
        id: form.dataset.editId ? parseInt(form.dataset.editId) : Date.now(),
        name: name,
        description: description,
        parentId: null, // Ona kategoriya olib tashlandi
        emoji: emoji
    };
    
    if (form.dataset.editId) {
        const index = categories.findIndex(c => c.id === parseInt(form.dataset.editId));
        if (index !== -1) {
            // Mavjud kategoriyaning boshomborId ni saqlash
            const existingCategory = categories[index];
            if (existingCategory.boshomborId) {
                category.boshomborId = existingCategory.boshomborId;
            }
            categories[index] = category;
            showNotification('Kategoriya yangilandi!');
        }
    } else {
        categories.push(category);
        showNotification('Yangi kategoriya qo\'shildi!');
    }
    
    saveCategories();
    loadCategories();
    closeCategoryModal();
    
    // Boshombor ga avtomatik sinxronlashtirish
    syncCategoriesToBoshombor();
    
    // Trigger custom event to notify categories.html if it's open
    window.dispatchEvent(new CustomEvent('categoriesUpdated'));
}

// Edit Category
function editCategory(id) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    const category = categories.find(c => c.id === id);
    if (category) {
        openCategoryModal(category);
    } else {
        showNotification('Kategoriya topilmadi!', 'error');
    }
}

// Delete Category
function deleteCategory(id) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    if (confirm('Bu kategoriyani o\'chirishni tasdiqlaysizmi? Kategoriya ichidagi barcha ichki kategoriyalar ham o\'chiriladi.')) {
        // O'chirilayotgan kategoriyaning boshomborId sini olish
        const categoryToDelete = categories.find(c => c.id === id);
        const boshomborId = categoryToDelete ? categoryToDelete.boshomborId : null;
        
        // Delete category and all its children
        const deleteCategoryAndChildren = (catId) => {
            categories = categories.filter(c => c.id !== catId);
            const children = categories.filter(c => c.parentId === catId);
            children.forEach(child => deleteCategoryAndChildren(child.id));
        };
        
        deleteCategoryAndChildren(id);
        saveCategories();
        loadCategories();
        showNotification('Kategoriya o\'chirildi!');
        
        // Boshombor ga avtomatik sinxronlashtirish
        syncCategoriesToBoshombor();
        
        // Boshombor dan ham o'chirish
        if (boshomborId) {
            try {
                const STORAGE_KEY = 'account-book-records-v1';
                const raw = localStorage.getItem(STORAGE_KEY);
                if (raw) {
                    const boshomborState = JSON.parse(raw);
                    if (boshomborState.goodsCategories) {
                        boshomborState.goodsCategories = boshomborState.goodsCategories.filter(c => c.id !== boshomborId);
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(boshomborState));
                    }
                }
            } catch (error) {
                console.error('Boshombor dan kategoriyani o\'chirishda xatolik:', error);
            }
        }
        
        // Trigger custom event to notify categories.html if it's open
        window.dispatchEvent(new CustomEvent('categoriesUpdated'));
    }
}

// Save Categories
function saveCategories() {
    localStorage.setItem('restaurantCategories', JSON.stringify(categories));
    console.log('Kategoriyalar saqlandi:', categories);
    
    // Boshombor ga ham sinxronlashtirish
    syncCategoriesToBoshombor();
}

// Boshombor dan kategoriyalarni import qilish
function importCategoriesFromBoshombor(showMessage = true) {
    try {
        const STORAGE_KEY = 'account-book-records-v1';
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            if (showMessage) {
                showNotification('Boshombor da kategoriyalar topilmadi!', 'error');
            }
            return;
        }
        
        const boshomborState = JSON.parse(raw);
        const goodsCategories = Array.isArray(boshomborState.goodsCategories) ? boshomborState.goodsCategories : [];
        
        if (goodsCategories.length === 0) {
            if (showMessage) {
                showNotification('Boshombor da kategoriyalar yo\'q!', 'error');
            }
            return;
        }
        
        let addedCount = 0;
        let updatedCount = 0;
        const existingNames = new Set(categories.map(c => (c.name || '').toLowerCase()));
        const existingBoshomborIds = new Map(categories.map(c => [c.boshomborId, c]));
        
        goodsCategories.forEach(boshomborCat => {
            const categoryName = (boshomborCat.name || '').trim();
            if (!categoryName) return;
            
            // Agar kategoriya allaqachon mavjud bo'lsa (boshomborId bo'yicha), yangilash
            if (boshomborCat.id && existingBoshomborIds.has(boshomborCat.id)) {
                const existing = existingBoshomborIds.get(boshomborCat.id);
                const index = categories.findIndex(c => c.boshomborId === boshomborCat.id);
                if (index !== -1) {
                    categories[index] = {
                        ...categories[index],
                        name: categoryName,
                        description: boshomborCat.notes || '',
                        boshomborId: boshomborCat.id
                    };
                    updatedCount++;
                }
            } else {
                // Yangi kategoriya qo'shish
                const nameLower = categoryName.toLowerCase();
                if (existingNames.has(nameLower)) {
                    return; // Duplikat
                }
                
                const newCategory = {
                    id: Date.now() + Math.random(),
                    name: categoryName,
                    description: boshomborCat.notes || '',
                    emoji: '📦',
                    parentId: null,
                    boshomborId: boshomborCat.id
                };
                
                categories.push(newCategory);
                existingNames.add(nameLower);
                existingBoshomborIds.set(boshomborCat.id, newCategory);
                addedCount++;
            }
        });
        
        if (addedCount > 0 || updatedCount > 0) {
            saveCategories();
            loadCategories();
            // Xabarni faqat qo'lda import qilganda va faqat yangi kategoriyalar qo'shilganda ko'rsatish
            if (showMessage && addedCount > 0) {
                showNotification(`Boshombor dan kategoriyalar import qilindi: ${addedCount} yangi kategoriya qo'shildi`, 'success');
            }
            // Yangilanishlar uchun xabar ko'rsatmaslik
        }
    } catch (error) {
        console.error('Boshombor dan kategoriyalarni import qilishda xatolik:', error);
        if (showMessage) {
            showNotification('Import qilishda xatolik yuz berdi!', 'error');
        }
    }
}

// Boshombor ga kategoriyalarni export qilish
function exportCategoriesToBoshombor() {
    try {
        const STORAGE_KEY = 'account-book-records-v1';
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            showNotification('Boshombor state topilmadi!', 'error');
            return;
        }
        
        const boshomborState = JSON.parse(raw);
        const existingGoodsCategories = Array.isArray(boshomborState.goodsCategories) ? boshomborState.goodsCategories : [];
        const existingNames = new Set(existingGoodsCategories.map(c => (c.name || '').toLowerCase()));
        const existingAdminIds = new Map(existingGoodsCategories.map(c => [c.adminCategoryId, c]));
        
        let addedCount = 0;
        let updatedCount = 0;
        
        categories.forEach(adminCat => {
            const categoryName = (adminCat.name || '').trim();
            if (!categoryName) return;
            
            // Agar kategoriya allaqachon boshombor da bo'lsa (adminCategoryId bo'yicha), yangilash
            if (adminCat.id && existingAdminIds.has(adminCat.id)) {
                const index = existingGoodsCategories.findIndex(c => c.adminCategoryId === adminCat.id);
                if (index !== -1) {
                    existingGoodsCategories[index] = {
                        ...existingGoodsCategories[index],
                        name: categoryName,
                        notes: adminCat.description || '',
                        updatedAt: Date.now(),
                        adminCategoryId: adminCat.id
                    };
                    updatedCount++;
                }
            } else {
                // Yangi kategoriya qo'shish
                const nameLower = categoryName.toLowerCase();
                if (existingNames.has(nameLower)) {
                    return; // Duplikat
                }
                
                const newCategory = {
                    id: adminCat.boshomborId || Date.now() + Math.random(),
                    name: categoryName,
                    notes: adminCat.description || '',
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                    adminCategoryId: adminCat.id
                };
                
                existingGoodsCategories.push(newCategory);
                existingNames.add(nameLower);
                existingAdminIds.set(adminCat.id, newCategory);
                addedCount++;
            }
        });
        
        if (addedCount > 0 || updatedCount > 0) {
            boshomborState.goodsCategories = existingGoodsCategories;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(boshomborState));
            showNotification(`Kategoriyalar boshombor ga export qilindi: ${addedCount} yangi, ${updatedCount} yangilandi`);
        } else {
            showNotification('Yangi kategoriyalar topilmadi', 'error');
        }
    } catch (error) {
        console.error('Boshombor ga kategoriyalarni export qilishda xatolik:', error);
        showNotification('Export qilishda xatolik yuz berdi!', 'error');
    }
}

// Boshombor ga kategoriyalarni sinxronlashtirish (avtomatik)
function syncCategoriesToBoshombor() {
    try {
        const STORAGE_KEY = 'account-book-records-v1';
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        
        const boshomborState = JSON.parse(raw);
        const existingGoodsCategories = Array.isArray(boshomborState.goodsCategories) ? boshomborState.goodsCategories : [];
        const existingAdminIds = new Map(existingGoodsCategories.map(c => [c.adminCategoryId, c]));
        
        categories.forEach(adminCat => {
            const categoryName = (adminCat.name || '').trim();
            if (!categoryName) return;
            
            if (adminCat.id && existingAdminIds.has(adminCat.id)) {
                const index = existingGoodsCategories.findIndex(c => c.adminCategoryId === adminCat.id);
                if (index !== -1) {
                    existingGoodsCategories[index] = {
                        ...existingGoodsCategories[index],
                        name: categoryName,
                        notes: adminCat.description || '',
                        updatedAt: Date.now(),
                        adminCategoryId: adminCat.id
                    };
                }
            } else {
                const nameLower = categoryName.toLowerCase();
                const existingNames = new Set(existingGoodsCategories.map(c => (c.name || '').toLowerCase()));
                if (!existingNames.has(nameLower)) {
                    existingGoodsCategories.push({
                        id: adminCat.boshomborId || Date.now() + Math.random(),
                        name: categoryName,
                        notes: adminCat.description || '',
                        createdAt: Date.now(),
                        updatedAt: Date.now(),
                        adminCategoryId: adminCat.id
                    });
                }
            }
        });
        
        boshomborState.goodsCategories = existingGoodsCategories;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(boshomborState));
    } catch (error) {
        console.error('Boshombor ga kategoriyalarni sinxronlashtirishda xatolik:', error);
    }
}

// Sync Discounts from Boshombor (Global function for use in other scripts)
window.syncDiscountsFromBoshombor = function syncDiscountsFromBoshombor() {
    try {
        const STORAGE_KEY = 'account-book-records-v1';
        const raw = localStorage.getItem(STORAGE_KEY);
        
        if (!raw) {
            console.log('Boshombor da chegirmalar topilmadi');
            return;
        }
        
        const boshomborState = JSON.parse(raw);
        const boshomborDiscounts = Array.isArray(boshomborState.discounts) ? boshomborState.discounts : [];
        
        console.log(`Boshombor dan ${boshomborDiscounts.length} ta chegirma topildi`);
        
        if (boshomborDiscounts.length === 0) {
            // Agar chegirmalar bo'sh bo'lsa, localStorage ni ham tozalash
            discountedProducts = [];
            localStorage.setItem('discountedProducts', JSON.stringify([]));
            return;
        }
        
        // Mahsulotlarni yuklash (boshomborId ni topish uchun)
        const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
        const storedMenu = JSON.parse(localStorage.getItem('restaurantMenu')) || [];
        const allProducts = storedProducts.length > 0 ? storedProducts : storedMenu;
        
        // Convert Boshombor discounts to admin panel format
        // Boshombor dagi productId (goodsList id) ni admin panel dagi id ga o'girish
        const adminDiscounts = boshomborDiscounts.map(d => {
            const discountPercent = d.type === 'percent' 
                ? d.value 
                : Math.round((1 - d.newPrice / d.originalPrice) * 100);
            
            // Boshombor dagi productId (goodsList id) bo'yicha admin panel dagi tovarni topish
            const boshomborProductId = typeof d.productId === 'string' ? parseInt(d.productId) : d.productId;
            const adminProduct = allProducts.find(p => {
                return p.boshomborId === boshomborProductId || p.boshomborId == boshomborProductId;
            });
            
            // Agar admin panelda topilsa, uning id sini ishlatish
            // Aks holda, boshomborId ni ishlatish (keyinroq qidirishda ishlatiladi)
            const finalProductId = adminProduct ? adminProduct.id : boshomborProductId;
            
            return {
                productId: finalProductId,
                boshomborId: boshomborProductId, // Original ID ni saqlash
                discountPercent: discountPercent,
                newPrice: d.newPrice,
                originalPrice: d.originalPrice,
                startDate: d.startDate || '',
                endDate: d.endDate || '',
                type: d.type || 'percent', // Chegirma turi (percent yoki fixed)
                value: d.value || discountPercent, // Chegirma qiymati
                productName: d.productName || '' // Tovar nomi
            };
        }).filter(d => d.productId); // Faqat productId bo'lganlarini qoldirish
        
        // Update localStorage va global variable
        discountedProducts = adminDiscounts;
        localStorage.setItem('discountedProducts', JSON.stringify(adminDiscounts));
        
        console.log(`Synced ${adminDiscounts.length} discounts from Boshombor to admin panel`);
        return adminDiscounts;
    } catch (error) {
        console.error('Error syncing discounts from Boshombor:', error);
        return [];
    }
};

// Load Discounts
function loadDiscounts() {
    const discountsTableBody = document.getElementById('discountsTableBody');
    
    if (!discountsTableBody) return;
    
    // Sync from Boshombor first - har safar yangilash
    syncDiscountsFromBoshombor();
    
    // Mahsulotlarni yangilash
    const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
    const storedMenu = JSON.parse(localStorage.getItem('restaurantMenu')) || [];
    
    if (storedProducts.length > 0) {
        menuItems = storedProducts;
    } else if (storedMenu.length > 0) {
        menuItems = storedMenu;
    }
    
    // Chegirmalarni yangilash - localStorage dan olish (syncDiscountsFromBoshombor dan keyin)
    discountedProducts = JSON.parse(localStorage.getItem('discountedProducts')) || [];
    
    // Chegirmadagi mahsulotlar jadvali
    // ID mosligini tekshirish - boshomborId va id orqali ham qidirish
    let hasUpdates = false;
    const discounted = discountedProducts.map(d => {
        const dId = typeof d.productId === 'string' ? parseInt(d.productId) : d.productId;
        
        // Avval ID bo'yicha qidirish
        let product = menuItems.find(p => {
            const pId = typeof p.id === 'string' ? parseInt(p.id) : p.id;
            return pId === dId || pId == dId;
        });
        
        // Agar topilmasa, boshomborId bo'yicha qidirish
        if (!product) {
            product = menuItems.find(p => {
                return p.boshomborId === dId || p.boshomborId == dId;
            });
        }
        
        // Agar hali ham topilmasa, saqlangan tovar nomini ishlatish
        if (!product && d.productName) {
            product = {
                id: d.productId,
                name: d.productName,
                emoji: '📦',
                description: '',
                price: d.originalPrice || 0
            };
        }
        
        // Agar product topilsa va boshomborId mavjud bo'lsa, chegirmaga ham qo'shish
        if (product && product.boshomborId && !d.boshomborId) {
            d.boshomborId = product.boshomborId;
            hasUpdates = true;
        }
        
        return { ...d, product };
    }).filter(d => d.product); // Faqat product bo'lganlarini ko'rsatish
    
    // Agar yangilanishlar bo'lsa, chegirmalarni qayta saqlash
    if (hasUpdates) {
        discountedProducts.forEach((d, index) => {
            const updated = discounted.find(disc => disc.productId === d.productId);
            if (updated && updated.boshomborId) {
                discountedProducts[index] = { ...d, boshomborId: updated.boshomborId };
            }
        });
        localStorage.setItem('discountedProducts', JSON.stringify(discountedProducts));
    }
    
    console.log(`Found ${discounted.length} discounted products out of ${discountedProducts.length} discounts`);
    
    if (discounted.length === 0) {
        discountsTableBody.innerHTML = '<tr><td colspan="9" class="empty-message">Hozircha chegirmalar yo\'q</td></tr>';
    } else {
        discountsTableBody.innerHTML = discounted.map((d, index) => {
            // Sanalarni formatlash
            const startDate = d.startDate ? new Date(d.startDate).toLocaleDateString('uz-UZ') : 'Belgilanmagan';
            const endDate = d.endDate ? new Date(d.endDate).toLocaleDateString('uz-UZ') : 'Belgilanmagan';
            
            // Chegirma ko'rinishini aniqlash (foizda yoki narxda)
            const discountType = d.type || 'percent'; // Agar type yo'q bo'lsa, default percent
            const discountDisplay = discountType === 'percent' 
                ? `${d.discountPercent}%` 
                : `${formatPrice(d.value || 0)} so'm`;
            
            return `
            <tr>
                <td style="font-weight: 600; color: var(--text-light);">${index + 1}</td>
                <td>
                    <div style="display: flex; align-items: center; gap: 0.5rem;">
                        <span style="font-size: 1.5rem;">${d.product.emoji || '📦'}</span>
                        <div>
                            <strong>${d.product.name}</strong>
                            ${d.product.description ? `<br><small style="color: var(--text-light);">${d.product.description}</small>` : ''}
                        </div>
                    </div>
                </td>
                <td>
                    <span style="text-decoration: line-through; color: var(--text-light);">
                        ${formatPrice(d.originalPrice || d.product.price)} so'm
                    </span>
                </td>
                <td>
                    <span class="status-badge" style="background: #ef4444; color: white; font-weight: bold;">
                        ${discountType === 'percent' ? 'Foizda' : 'Narxda'}
                    </span>
                </td>
                <td>
                    <span class="status-badge" style="background: #10b981; color: white; font-weight: bold;">
                        ${discountDisplay}
                    </span>
                </td>
                <td>
                    <strong style="color: var(--primary-color); font-size: 1.1rem;">
                        ${formatPrice(d.newPrice)} so'm
                    </strong>
                </td>
                <td>
                    <span style="color: var(--text-light);">${startDate}</span>
                </td>
                <td>
                    <span style="color: var(--text-light);">${endDate}</span>
                </td>
                <td>
                </td>
            </tr>
        `;
        }).join('');
    }
    
    // Trigger update event for home.html
    window.dispatchEvent(new CustomEvent('discountsUpdated'));
}

// Add Discount
function addDiscount(productId) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    // Mahsulotlarni yangilash
    const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
    const storedMenu = JSON.parse(localStorage.getItem('restaurantMenu')) || [];
    
    if (storedProducts.length > 0) {
        menuItems = storedProducts;
    } else if (storedMenu.length > 0) {
        menuItems = storedMenu;
    }
    
    // ID ni number ga o'girish
    const productIdNum = typeof productId === 'string' ? parseInt(productId) : productId;
    
    // Mahsulotni topish
    const product = menuItems.find(p => {
        const pId = typeof p.id === 'string' ? parseInt(p.id) : p.id;
        return pId === productIdNum || pId == productIdNum;
    });
    
    if (!product) {
        showNotification('Mahsulot topilmadi! Iltimos, sahifani yangilang.', 'error');
        loadProducts();
        return;
    }
    
    // Modal elementlarini topish
    const discountProductId = document.getElementById('discountProductId');
    const discountProductName = document.getElementById('discountProductName');
    const discountOriginalPrice = document.getElementById('discountOriginalPrice');
    const discountPercent = document.getElementById('discountPercent');
    const discountNewPrice = document.getElementById('discountNewPrice');
    const discountModal = document.getElementById('discountModal');
    
    if (!discountProductId || !discountProductName || !discountOriginalPrice || !discountPercent || !discountNewPrice || !discountModal) {
        showNotification('Modal elementlari topilmadi!', 'error');
        return;
    }
    
    // Formani to'ldirish
    discountProductId.value = productIdNum;
    discountProductName.value = product.name || '';
    discountOriginalPrice.value = product.price || 0;
    discountPercent.value = '';
    discountNewPrice.value = '';
    
    // Modalni ochish
    discountModal.classList.add('active');
    discountModal.style.display = 'flex';
    
    // Focus qilish
    setTimeout(() => {
        const percentInput = document.getElementById('discountPercent');
        if (percentInput) {
            percentInput.focus();
        }
    }, 100);
}

// Remove Discount
function removeDiscount(productId) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    // Chegirmalarni yangilash
    discountedProducts = JSON.parse(localStorage.getItem('discountedProducts')) || [];
    
    const productIdNum = typeof productId === 'string' ? parseInt(productId) : productId;
    
    if (confirm('Chegirmani olib tashlashni tasdiqlaysizmi?')) {
        discountedProducts = discountedProducts.filter(d => {
            const dId = typeof d.productId === 'string' ? parseInt(d.productId) : d.productId;
            return dId !== productIdNum && dId != productIdNum;
        });
        saveDiscounts();
        loadDiscounts();
        loadProducts(); // Mahsulotlar ro'yxatini yangilash - chegirma narxlarini olib tashlash uchun
        showNotification('Chegirma olib tashlandi!');
    }
}

// Edit Discount
function editDiscount(productId) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    // Mahsulotlarni yangilash
    const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
    const storedMenu = JSON.parse(localStorage.getItem('restaurantMenu')) || [];
    
    if (storedProducts.length > 0) {
        menuItems = storedProducts;
    } else if (storedMenu.length > 0) {
        menuItems = storedMenu;
    }
    
    // Chegirmalarni yangilash
    discountedProducts = JSON.parse(localStorage.getItem('discountedProducts')) || [];
    
    const productIdNum = typeof productId === 'string' ? parseInt(productId) : productId;
    
    const discount = discountedProducts.find(d => {
        const dId = typeof d.productId === 'string' ? parseInt(d.productId) : d.productId;
        return dId === productIdNum || dId == productIdNum;
    });
    
    const product = menuItems.find(p => {
        const pId = typeof p.id === 'string' ? parseInt(p.id) : p.id;
        return pId === productIdNum || pId == productIdNum;
    });
    
    if (!discount || !product) {
        showNotification('Chegirma yoki mahsulot topilmadi!', 'error');
        return;
    }
    
    const discountProductId = document.getElementById('discountProductId');
    const discountProductName = document.getElementById('discountProductName');
    const discountOriginalPrice = document.getElementById('discountOriginalPrice');
    const discountPercent = document.getElementById('discountPercent');
    const discountNewPrice = document.getElementById('discountNewPrice');
    const discountModal = document.getElementById('discountModal');
    
    if (!discountProductId || !discountProductName || !discountOriginalPrice || !discountPercent || !discountNewPrice || !discountModal) {
        showNotification('Modal elementlari topilmadi!', 'error');
        return;
    }
    
    discountProductId.value = productIdNum;
    discountProductName.value = product.name;
    discountOriginalPrice.value = discount.originalPrice || product.price;
    discountPercent.value = discount.discountPercent;
    discountNewPrice.value = discount.newPrice;
    
    // Modalni ochish - bir necha usul bilan
    discountModal.classList.add('active');
    discountModal.style.display = 'flex';
    discountModal.style.visibility = 'visible';
    discountModal.style.opacity = '1';
    discountModal.style.zIndex = '2000';
    
    // Modal content ni ko'rsatish
    const modalContent = discountModal.querySelector('.modal-content');
    if (modalContent) {
        modalContent.style.display = 'block';
    }
}

// Calculate Discount Price
function calculateDiscountPrice() {
    const originalPriceInput = document.getElementById('discountOriginalPrice');
    const discountPercentInput = document.getElementById('discountPercent');
    const discountNewPriceInput = document.getElementById('discountNewPrice');
    
    if (!originalPriceInput || !discountPercentInput || !discountNewPriceInput) {
        return;
    }
    
    const originalPrice = parseInt(originalPriceInput.value);
    const discountPercent = parseInt(discountPercentInput.value);
    
    if (originalPrice && discountPercent && discountPercent >= 1 && discountPercent <= 99) {
        const newPrice = Math.round(originalPrice * (1 - discountPercent / 100));
        discountNewPriceInput.value = newPrice;
    } else {
        discountNewPriceInput.value = '';
    }
}

// Handle Discount Submit
function handleDiscountSubmit(e) {
    e.preventDefault();
    e.stopPropagation();
    
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    const discountProductId = document.getElementById('discountProductId');
    const discountPercentInput = document.getElementById('discountPercent');
    const discountNewPriceInput = document.getElementById('discountNewPrice');
    const discountOriginalPriceInput = document.getElementById('discountOriginalPrice');
    
    if (!discountProductId || !discountPercentInput || !discountNewPriceInput || !discountOriginalPriceInput) {
        showNotification('Form elementlari topilmadi!', 'error');
        return;
    }
    
    const productId = parseInt(discountProductId.value);
    const discountPercent = parseInt(discountPercentInput.value);
    const newPrice = parseInt(discountNewPriceInput.value);
    const originalPrice = parseInt(discountOriginalPriceInput.value);
    
    if (!productId || isNaN(productId)) {
        showNotification('Mahsulot ID topilmadi!', 'error');
        return;
    }
    
    if (!discountPercent || isNaN(discountPercent) || discountPercent < 1 || discountPercent > 99) {
        showNotification('Chegirma foizi 1-99% orasida bo\'lishi kerak!', 'error');
        discountPercentInput.focus();
        return;
    }
    
    // Agar yangi narx kiritilmagan bo'lsa, avtomatik hisoblash
    let finalNewPrice = newPrice;
    if (!finalNewPrice || isNaN(finalNewPrice) || finalNewPrice <= 0) {
        if (originalPrice && discountPercent) {
            finalNewPrice = Math.round(originalPrice * (1 - discountPercent / 100));
            discountNewPriceInput.value = finalNewPrice;
        } else {
            showNotification('Yangi narx to\'g\'ri kiriting!', 'error');
            discountNewPriceInput.focus();
            return;
        }
    }
    
    if (!originalPrice || isNaN(originalPrice) || originalPrice <= 0) {
        showNotification('Asl narx topilmadi!', 'error');
        return;
    }
    
    // Chegirmalarni yangilash
    discountedProducts = JSON.parse(localStorage.getItem('discountedProducts')) || [];
    
    // Mahsulotni topish va boshomborId ni olish
    const storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
    const storedMenu = JSON.parse(localStorage.getItem('restaurantMenu')) || [];
    const allProducts = storedProducts.length > 0 ? storedProducts : storedMenu;
    const product = allProducts.find(p => {
        const pId = typeof p.id === 'string' ? parseInt(p.id) : p.id;
        return pId === productId || pId == productId;
    });
    const boshomborId = product ? (product.boshomborId || null) : null;
    const productName = product ? (product.name || '') : '';
    
    // Mavjud chegirmani topish
    const existingIndex = discountedProducts.findIndex(d => {
        const dId = typeof d.productId === 'string' ? parseInt(d.productId) : d.productId;
        return dId === productId || dId == productId;
    });
    
    const discount = {
        productId: productId,
        boshomborId: boshomborId, // Boshombor ID ni ham saqlash
        productName: productName, // Tovar nomini ham saqlash
        discountPercent: discountPercent,
        newPrice: finalNewPrice,
        originalPrice: originalPrice
    };
    
    // Agar mavjud chegirma bo'lsa, yangilash, aks holda yangi qo'shish
    if (existingIndex !== -1 && existingIndex >= 0) {
        discountedProducts[existingIndex] = discount;
        showNotification('Chegirma yangilandi!', 'success');
    } else {
        discountedProducts.push(discount);
        showNotification('Chegirma qo\'shildi!', 'success');
    }
    
    // Global o'zgaruvchini yangilash
    window.discountedProducts = discountedProducts;
    
    saveDiscounts();
    loadDiscounts();
    loadProducts(); // Mahsulotlar ro'yxatini yangilash - chegirma narxlarini ko'rsatish uchun
    closeDiscountModal();
}

// Close Discount Modal
function closeDiscountModal() {
    const discountModal = document.getElementById('discountModal');
    const discountForm = document.getElementById('discountForm');
    
    if (discountModal) {
        discountModal.classList.remove('active');
        discountModal.style.display = 'none';
        discountModal.style.visibility = 'hidden';
        discountModal.style.opacity = '0';
    }
    
    if (discountForm) {
        discountForm.reset();
    }
}

// Make closeDiscountModal global
window.closeDiscountModal = closeDiscountModal;

// Save Discounts
function saveDiscounts() {
    localStorage.setItem('discountedProducts', JSON.stringify(discountedProducts));
    
    // Trigger custom event to notify home.html and other pages
    window.dispatchEvent(new CustomEvent('discountsUpdated'));
}

// Load Ads
function loadAds() {
    const adsList = document.getElementById('adsList');
    if (!adsList) return;
    
    if (ads.length === 0) {
        adsList.innerHTML = '<p class="empty-message">Hozircha reklamalar yo\'q. Yangi reklama qo\'shing.</p>';
        return;
    }
    
    adsList.innerHTML = `
        <div class="ads-grid">
            ${ads.map(ad => `
                <div class="ad-card">
                    <div class="ad-image">
                        ${ad.image.startsWith('http') ? `<img src="${ad.image}" alt="${ad.title}">` : `<div class="ad-emoji">${ad.image}</div>`}
                    </div>
                    <div class="ad-content">
                        <h3>${ad.title}</h3>
                        ${ad.description ? `<p>${ad.description}</p>` : ''}
                        ${ad.link ? `<a href="${ad.link}" target="_blank">Havola</a>` : ''}
                    </div>
                    <div class="ad-actions">
                        <button class="btn btn-primary btn-sm" onclick="editAd(${ad.id})">
                            <i class="fas fa-edit"></i> Tahrirlash
                        </button>
                        <button class="btn btn-danger btn-sm" onclick="deleteAd(${ad.id})">
                            <i class="fas fa-trash"></i> O'chirish
                        </button>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

// Open Ad Modal
function openAdModal(ad = null) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    const modal = document.getElementById('adModal');
    const form = document.getElementById('adForm');
    const title = document.getElementById('adModalTitle');
    const adImagePreview = document.getElementById('adImagePreview');
    const adImagePreviewImg = document.getElementById('adImagePreviewImg');
    const adImageFile = document.getElementById('adImageFile');
    const adImageInput = document.getElementById('adImage');
    
    if (ad) {
        title.textContent = 'Reklamani Tahrirlash';
        document.getElementById('adTitle').value = ad.title;
        document.getElementById('adDescription').value = ad.description || '';
        if (adImageInput) {
            adImageInput.value = ad.image;
        }
        document.getElementById('adLink').value = ad.link || '';
        form.dataset.editId = ad.id;
        
        // Preview ko'rsatish
        if (ad.image && (ad.image.startsWith('data:image') || ad.image.startsWith('http'))) {
            if (adImagePreview && adImagePreviewImg) {
                adImagePreviewImg.src = ad.image;
                adImagePreview.style.display = 'block';
            }
        } else {
            if (adImagePreview) {
                adImagePreview.style.display = 'none';
            }
        }
        
        // File input ni tozalash
        if (adImageFile) {
            adImageFile.value = '';
        }
    } else {
        title.textContent = 'Yangi Reklama Qo\'shish';
        form.reset();
        delete form.dataset.editId;
        
        // Preview ni yashirish
        if (adImagePreview) {
            adImagePreview.style.display = 'none';
        }
        if (adImagePreviewImg) {
            adImagePreviewImg.src = '';
        }
        if (adImageFile) {
            adImageFile.value = '';
        }
        if (adImageInput) {
            adImageInput.value = '';
        }
    }
    
    modal.classList.add('active');
}

// Close Ad Modal
function closeAdModal() {
    document.getElementById('adModal').classList.remove('active');
    document.getElementById('adForm').reset();
    
    // Preview ni yashirish va file input ni tozalash
    const adImagePreview = document.getElementById('adImagePreview');
    const adImagePreviewImg = document.getElementById('adImagePreviewImg');
    const adImageFile = document.getElementById('adImageFile');
    
    if (adImagePreview) {
        adImagePreview.style.display = 'none';
    }
    if (adImagePreviewImg) {
        adImagePreviewImg.src = '';
    }
    if (adImageFile) {
        adImageFile.value = '';
    }
}

// Handle Ad Submit
function handleAdSubmit(e) {
    e.preventDefault();
    
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    const form = e.target;
    const title = document.getElementById('adTitle').value.trim();
    const description = document.getElementById('adDescription').value.trim();
    const imageInput = document.getElementById('adImage');
    const imageFile = document.getElementById('adImageFile');
    const link = document.getElementById('adLink').value.trim();
    
    if (!title) {
        showNotification('Iltimos, sarlavhani kiriting!', 'error');
        return;
    }
    
    // Rasmni olish - avval file input dan, keyin text input dan
    let image = '';
    if (imageFile && imageFile.files && imageFile.files.length > 0) {
        // File input dan rasm olingan bo'lsa, uni ishlatish
        // (Bu allaqachon base64 ga o'girilgan va adImage input ga qo'yilgan)
        image = imageInput ? imageInput.value.trim() : '';
    } else {
        // Text input dan rasm olish
        image = imageInput ? imageInput.value.trim() : '';
    }
    
    if (!image) {
        showNotification('Iltimos, rasmni tanlang yoki URL/emoji kiriting!', 'error');
        return;
    }
    
    const ad = {
        id: form.dataset.editId ? parseInt(form.dataset.editId) : Date.now(),
        title: title,
        description: description,
        image: image,
        link: link || null
    };
    
    if (form.dataset.editId) {
        const index = ads.findIndex(a => a.id === parseInt(form.dataset.editId));
        if (index !== -1) {
            ads[index] = ad;
            showNotification('Reklama yangilandi!');
        }
    } else {
        ads.push(ad);
        showNotification('Yangi reklama qo\'shildi!');
    }
    
    saveAds();
    loadAds();
    closeAdModal();
}

// Edit Ad
function editAd(id) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    const ad = ads.find(a => a.id === id);
    if (ad) {
        openAdModal(ad);
    } else {
        showNotification('Reklama topilmadi!', 'error');
    }
}

// Delete Ad
function deleteAd(id) {
    if (!isAdminLoggedIn) {
        showAdminLoginModal();
        return;
    }
    
    if (confirm('Bu reklamani o\'chirishni tasdiqlaysizmi?')) {
        ads = ads.filter(a => a.id !== id);
        saveAds();
        loadAds();
        showNotification('Reklama o\'chirildi!');
    }
}

// Save Ads
function saveAds() {
    localStorage.setItem('restaurantAds', JSON.stringify(ads));
}

// Make functions global for onclick handlers (must be after function definitions)
window.editCategory = editCategory;
window.deleteCategory = deleteCategory;
// window.addChildCategory olib tashlandi - ona kategoriya funksiyasi yo'q
window.addDiscount = addDiscount;
window.removeDiscount = removeDiscount;
window.editDiscount = editDiscount;
window.closeDiscountModal = closeDiscountModal;
window.editAd = editAd;
window.deleteAd = deleteAd;
window.updateOrderStatus = updateOrderStatus;
window.deleteOrder = deleteOrder;
window.editMenuItem = editMenuItem;
window.deleteMenuItem = deleteMenuItem;
window.deleteAllData = deleteAllData;

function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    const bgColor = type === 'error' ? '#f44336' : '#4CAF50';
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

// Function to add products and categories from image data
function addProductsFromImage() {
    // Check if products have already been added
    const productsAddedFlag = localStorage.getItem('productsFromImageAdded');
    if (productsAddedFlag === 'true') {
        console.log('Products from image have already been added. Skipping...');
        return;
    }
    
    // Load existing data
    let currentCategories = JSON.parse(localStorage.getItem('restaurantCategories')) || [];
    let currentProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
    
    // Helper function to find or create category
    function findOrCreateCategory(name, parentId = null, emoji = '📦') {
        const existing = currentCategories.find(c => 
            c.name.toLowerCase() === name.toLowerCase() && 
            c.parentId === parentId
        );
        if (existing) return existing.id;
        
        const newId = Date.now() + Math.random();
        currentCategories.push({
            id: newId,
            name: name,
            description: '',
            emoji: emoji,
            parentId: parentId
        });
        return newId;
    }
    
    // Helper function to add product
    function addProduct(name, categoryId, price = 0) {
        // Check if product already exists
        const existing = currentProducts.find(p => 
            p.name.toLowerCase() === name.toLowerCase() &&
            p.categoryId === categoryId
        );
        if (existing) {
            console.log(`Product already exists: ${name}`);
            return;
        }
        
        currentProducts.push({
            id: Date.now() + Math.random(),
            name: name,
            description: name,
            price: price,
            categoryId: categoryId,
            category: categoryId.toString(),
            emoji: '📦',
            stock: 0,
            image: '',
            isNew: true,
            isFeatured: false
        });
    }
    
    // Define categories structure from image
    // 1. Picco (no parent)
    const piccoCategoryId = findOrCreateCategory('Picco', null, '👶');
    
    // 2. Pampers (parent) -> Hi baby (child)
    const pampersCategoryId = findOrCreateCategory('Pampers', null, '👶');
    const hiBabyCategoryId = findOrCreateCategory('Hi baby', pampersCategoryId, '👶');
    
    // 3. Salfetka (no parent, no child category)
    const salfetkaCategoryId = findOrCreateCategory('Salfetka', null, '🧻');
    
    // 4. Towel (no parent, no child category)
    const towelCategoryId = findOrCreateCategory('Towel', null, '🧼');
    
    // 5. Vlajniy (parent) -> Hi baby and Picco (children)
    const vlajniyCategoryId = findOrCreateCategory('Vlajniy', null, '💧');
    const vlajniyHiBabyCategoryId = findOrCreateCategory('Hi baby', vlajniyCategoryId, '💧');
    const vlajniyPiccoCategoryId = findOrCreateCategory('Picco', vlajniyCategoryId, '💧');
    
    // Add products to Picco category
    const piccoProducts = [
        'PAMPERS PICCO 1',
        'PAMPERS PICCO 2',
        'PAMPERS PICCO 3',
        'PAMPERS PICCO 4',
        'PAMPERS PICCO 5',
        'PAMPERS PICCO 6',
        'PAMPERS PICCO MEGA 1',
        'PAMPERS PICCO MEGA 2',
        'PAMPERS PICCO MEGA 3',
        'PAMPERS PICCO MEGA 4',
        'PAMPERS PICCO MEGA 5',
        'PAMPERS PICCO MEGA 6',
        'PAMPERS PICCO MINI'
    ];
    piccoProducts.forEach(name => addProduct(name, piccoCategoryId));
    
    // Add products to Hi baby (under Pampers)
    const hiBabyProducts = [
        'PAMPERS HI BABY GREEN 1',
        'PAMPERS HI BABY GREEN 2',
        'PAMPERS HI BABY GREEN 3',
        'PAMPERS HI BABY GREEN 4',
        'PAMPERS HI BABY GREEN 5',
        'PAMPERS HI BABY GREEN 6',
        'PAMPERS HI BABY KUKI 1',
        'PAMPERS HI BABY KUKI 2',
        'PAMPERS HI BABY KUKI 3',
        'PAMPERS HI BABY KUKI 4',
        'PAMPERS HI BABY KUKI 5',
        'PAMPERS HI BABY KUKI 6',
        'PAMPERS HI BABY MEGA 1',
        'PAMPERS HI BABY MEGA 2',
        'PAMPERS HI BABY MEGA 3',
        'PAMPERS HI BABY MEGA 4',
        'PAMPERS HI BABY MEGA 5',
        'PAMPERS HI BABY MEGA 6'
    ];
    hiBabyProducts.forEach(name => addProduct(name, hiBabyCategoryId));
    
    // Add products to Salfetka category
    const salfetkaProducts = [
        'SALFETKA UDALEN 4PAYKALIK KIYIM VA OYOQ KIYIM',
        'SALFETKA UDALEN 4PAYKALIK OCHKI',
        'TUFLI SALFETKA 15TALIK 1TA KAROBKA 4PACHKA 144TA "1PACHKA-36TA"',
        'VLAJNIY KUXNYA SALFETKA 70TALIK KITCHEN 1TA KAROBKA 16TA',
        'VLAJNIY SALFETKA 1DONALIK'
    ];
    salfetkaProducts.forEach(name => addProduct(name, salfetkaCategoryId));
    
    // Add products to Towel category
    const towelProducts = [
        'TOWEL SOCHIQ 30',
        'TOWEL SOCHIQ KATTA 6',
        'TOWEL SOCHIQ KICHIK 10',
        'TOWEL SOCHIQ O\'RTA'
    ];
    towelProducts.forEach(name => addProduct(name, towelCategoryId));
    
    // Add products to Vlajniy -> Hi baby category
    const vlajniyHiBabyProducts = [
        'VLAJNIY SALFETKA 100TALIK 1TA KAROBKA 20TA',
        'VLAJNIY SALFETKA 120TALIK 1TA KAROBKA 16TA',
        'VLAJNIY SALFETKA 15+2TALIK 1TA KAROBKA 40TA',
        'VLAJNIY SALFETKA 15TALIK 1TA KAROBKA 4PACHKA 144TA "1PACHKA-36TA"',
        'VLAJNIY SALFETKA 15TALIK SHOES 1TA KAROBKA TA',
        'VLAJNIY SALFETKA 180TALIK 1TA KAROBKA TA',
        'VLAJNIY SALFETKA 20TALIK 1TA KAROBKA 40TA',
        'VLAJNIY SALFETKA 30TALIK 1TA KAROBKA 40TA',
        'VLAJNIY SALFETKA 60TALIK 1TA KAROBKA TA',
        'VLAJNIY SALFETKA 72TALIK 1TA KAROBKA 24TA'
    ];
    vlajniyHiBabyProducts.forEach(name => addProduct(name, vlajniyHiBabyCategoryId));
    
    // Add products to Vlajniy -> Picco category
    const vlajniyPiccoProducts = [
        'PICCO VLAJNIY SALFETKA 100TALIK 1TA KAROBKA 20TA',
        'PICCO VLAJNIY SALFETKA 120TALIK 1TA KAROBKA 16TA',
        'PICCO VLAJNIY SALFETKA 15+2TALIK 1TA KAROBKA 40TA',
        'PICCO VLAJNIY SALFETKA 15TALIK 1TA KAROBKA 4PACHKA 144TA "1PACHKA-36TA"',
        'PICCO VLAJNIY SALFETKA 20TALIK 1TA KAROBKA 40TA',
        'PICCO VLAJNIY SALFETKA 30TALIK 1TA KAROBKA 40TA',
        'PICCO VLAJNIY SALFETKA 72TALIK 1TA KAROBKA 24TA'
    ];
    vlajniyPiccoProducts.forEach(name => addProduct(name, vlajniyPiccoCategoryId));
    
    // Update global variables
    categories = currentCategories;
    menuItems = currentProducts;
    
    // Save to localStorage
    localStorage.setItem('restaurantCategories', JSON.stringify(currentCategories));
    localStorage.setItem('storeProducts', JSON.stringify(currentProducts));
    localStorage.setItem('restaurantMenu', JSON.stringify(currentProducts));
    localStorage.setItem('adminMenu', JSON.stringify(currentProducts));
    localStorage.setItem('productsFromImageAdded', 'true'); // Mark as added
    
    // Reload UI
    loadCategories();
    loadProducts();
    
    // Trigger update event
    window.dispatchEvent(new CustomEvent('productsUpdated'));
    window.dispatchEvent(new CustomEvent('categoriesUpdated'));
    
    showNotification(`Muvaffaqiyatli qo'shildi! Kategoriyalar: ${currentCategories.length}, Tovarlar: ${currentProducts.length}`, 'success');
    
    console.log(`Added ${currentCategories.length} categories and ${currentProducts.length} products`);
}

// Function to delete products and categories added from image
function deleteProductsFromImage() {
    try {
        // Get current products and categories
        let currentProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
        let currentCategories = JSON.parse(localStorage.getItem('restaurantCategories')) || [];
        
        // List of categories to delete (from image)
        const categoriesToDelete = ['Picco', 'Pampers', 'Hi baby', 'Salfetka', 'Towel', 'Vlajniy'];
        
        // List of products to delete (from image)
        const productsToDelete = [
            'PAMPERS PICCO', 'PAMPERS HI BABY', 'SALFETKA', 'TOWEL SOCHIQ', 
            'VLAJNIY SALFETKA', 'PICCO VLAJNIY SALFETKA'
        ];
        
        // Delete products that match the pattern
        const initialProductCount = currentProducts.length;
        currentProducts = currentProducts.filter(product => {
            const productName = (product.name || '').toUpperCase();
            return !productsToDelete.some(pattern => productName.includes(pattern));
        });
        
        // Delete categories
        const initialCategoryCount = currentCategories.length;
        currentCategories = currentCategories.filter(category => {
            const categoryName = (category.name || '').trim();
            return !categoriesToDelete.some(pattern => 
                categoryName.toLowerCase() === pattern.toLowerCase()
            );
        });
        
        // Update global variables
        menuItems = currentProducts;
        categories = currentCategories;
        
        // Save to localStorage
        localStorage.setItem('storeProducts', JSON.stringify(currentProducts));
        localStorage.setItem('restaurantMenu', JSON.stringify(currentProducts));
        localStorage.setItem('adminMenu', JSON.stringify(currentProducts));
        localStorage.setItem('restaurantCategories', JSON.stringify(currentCategories));
        
        // Remove flag
        localStorage.removeItem('productsFromImageAdded');
        
        // Reload UI
        loadCategories();
        loadProducts();
        
        const deletedProducts = initialProductCount - currentProducts.length;
        const deletedCategories = initialCategoryCount - currentCategories.length;
        
        showNotification(`O'chirildi: ${deletedProducts} tovar, ${deletedCategories} kategoriya`, 'success');
        console.log(`Deleted ${deletedProducts} products and ${deletedCategories} categories from image`);
    } catch (error) {
        console.error('Error deleting products from image:', error);
        showNotification('O\'chirishda xatolik yuz berdi!', 'error');
    }
}

// Function to sync products from Boshombor
function syncProductsFromBoshombor() {
    try {
        const STORAGE_KEY = 'account-book-records-v1';
        const raw = localStorage.getItem(STORAGE_KEY);
        
        if (!raw) {
            console.log('Boshombor da ma\'lumotlar topilmadi');
            return;
        }
        
        const boshomborState = JSON.parse(raw);
        const goodsList = Array.isArray(boshomborState.goodsList) ? boshomborState.goodsList : [];
        const goodsCategories = Array.isArray(boshomborState.goodsCategories) ? boshomborState.goodsCategories : [];
        
        // If Boshombor is empty, don't sync - keep existing products
        if (goodsList.length === 0) {
            console.log('Boshombor da tovarlar yo\'q - mavjud tovarlar saqlanadi');
            return;
        }
        
        // Get current admin panel data
        let storedProducts = JSON.parse(localStorage.getItem('storeProducts')) || [];
        let storedCategories = JSON.parse(localStorage.getItem('restaurantCategories')) || [];
        
        const existingNames = new Set(storedProducts.map(p => (p.name || '').toLowerCase()));
        const existingBoshomborIds = new Map(storedProducts.map(p => [p.boshomborId, p]));
        const boshomborProductIds = new Set(goodsList.map(g => g.id).filter(id => id));
        
        let addedCount = 0;
        let updatedCount = 0;
        
        // Sync categories first
        goodsCategories.forEach(boshomborCat => {
            const categoryName = (boshomborCat.name || '').trim();
            if (!categoryName) return;
            
            const existing = storedCategories.find(c => 
                c.name.toLowerCase() === categoryName.toLowerCase()
            );
            
            if (!existing) {
                const newCategoryId = storedCategories.length > 0 
                    ? Math.max(...storedCategories.map(c => c.id)) + 1 
                    : Date.now();
                storedCategories.push({
                    id: newCategoryId,
                    name: categoryName,
                    description: boshomborCat.notes || '',
                    emoji: '📦',
                    parentId: null,
                    boshomborId: boshomborCat.id
                });
            }
        });
        
        // Sync products
        goodsList.forEach(product => {
            const productName = (product.name || '').trim();
            if (!productName) return;
            
            // Find or create category
            let categoryId = 1;
            if (product.category) {
                const category = storedCategories.find(c => 
                    c.name.toLowerCase() === product.category.toLowerCase()
                );
                if (category) {
                    categoryId = category.id;
                } else {
                    // Create new category
                    const newCategoryId = storedCategories.length > 0 
                        ? Math.max(...storedCategories.map(c => c.id)) + 1 
                        : Date.now();
                    storedCategories.push({
                        id: newCategoryId,
                        name: product.category,
                        description: '',
                        emoji: '📦',
                        parentId: null
                    });
                    categoryId = newCategoryId;
                }
            }
            
            // Check if product exists by boshomborId
            if (product.id && existingBoshomborIds.has(product.id)) {
                // Update existing product
                const index = storedProducts.findIndex(p => p.boshomborId === product.id);
                if (index !== -1) {
                    storedProducts[index] = {
                        ...storedProducts[index],
                        name: productName,
                        description: product.notes || productName,
                        price: Number(product.sale || product.unit || 0),
                        categoryId: categoryId,
                        category: categoryId.toString(),
                        unitPrice: Number(product.unit || 0),
                        salePrice: Number(product.sale || 0),
                        boshomborId: product.id
                    };
                    updatedCount++;
                }
            } else {
                // Add new product
                const nameLower = productName.toLowerCase();
                if (!existingNames.has(nameLower)) {
                    storedProducts.push({
                        id: Date.now() + Math.random() * 1000,
                        name: productName,
                        description: product.notes || productName,
                        price: Number(product.sale || product.unit || 0),
                        categoryId: categoryId,
                        category: categoryId.toString(),
                        emoji: '📦',
                        stock: 0,
                        image: '',
                        isNew: true,
                        isFeatured: false,
                        unitPrice: Number(product.unit || 0),
                        salePrice: Number(product.sale || 0),
                        boshomborId: product.id,
                        importedFromBoshombor: true
                    });
                    existingNames.add(nameLower);
                    existingBoshomborIds.set(product.id, storedProducts[storedProducts.length - 1]);
                    addedCount++;
                }
            }
        });
        
        // Only remove products that have boshomborId but are not in Boshombor anymore
        // Keep all products without boshomborId (manually added) and all products that exist in Boshombor
        const productsToKeep = storedProducts.filter(p => {
            // If product has boshomborId, check if it still exists in Boshombor
            if (p.boshomborId) {
                return boshomborProductIds.has(p.boshomborId);
            }
            // Always keep products without boshomborId (manually added in admin panel)
            return true;
        });
        
        // Only update if there are changes
        const hasChanges = addedCount > 0 || updatedCount > 0 || productsToKeep.length !== storedProducts.length;
        
        if (hasChanges) {
            // Update global variables
            menuItems = productsToKeep;
            categories = storedCategories;
            
            // Save to localStorage
            localStorage.setItem('storeProducts', JSON.stringify(productsToKeep));
            localStorage.setItem('restaurantMenu', JSON.stringify(productsToKeep));
            localStorage.setItem('adminMenu', JSON.stringify(productsToKeep));
            localStorage.setItem('restaurantCategories', JSON.stringify(storedCategories));
        }
        
        // Only reload UI if there were changes
        if (hasChanges) {
            // Reload UI
            loadCategories();
            loadProducts();
            
            // Trigger update events
            window.dispatchEvent(new CustomEvent('productsUpdated'));
            window.dispatchEvent(new CustomEvent('categoriesUpdated'));
            
            const deletedCount = storedProducts.length - productsToKeep.length;
            // Bildirishnomani olib tashlash - har safar ko'rsatilmasligi uchun
            // Faqat console.log qoldirish
            if (addedCount > 0 || updatedCount > 0 || deletedCount > 0) {
                console.log(`Synced from Boshombor: ${addedCount} added, ${updatedCount} updated, ${deletedCount} deleted`);
            }
        }
    } catch (error) {
        console.error('Error syncing from Boshombor:', error);
        showNotification('Sinxronlashtirishda xatolik yuz berdi!', 'error');
    }
}

// Make functions globally available
window.addProductsFromImage = addProductsFromImage;
window.deleteProductsFromImage = deleteProductsFromImage;
window.syncProductsFromBoshombor = syncProductsFromBoshombor;
