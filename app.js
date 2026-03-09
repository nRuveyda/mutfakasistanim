// app.js
let products = JSON.parse(localStorage.getItem('kitchenStocks')) || [];
let shoppingList = JSON.parse(localStorage.getItem('kitchenShoppingList')) || [];
let stats = JSON.parse(localStorage.getItem('kitchenStats')) || { consumed: 0, wasted: 0, month: new Date().getMonth() };

// Handle month change for stats
const currentMonth = new Date().getMonth();
if (stats.month !== currentMonth) {
    stats = { consumed: 0, wasted: 0, month: currentMonth };
    localStorage.setItem('kitchenStats', JSON.stringify(stats));
}

// DOM Elements
const form = document.getElementById('add-product-form');
const productList = document.getElementById('product-list');
const searchInput = document.getElementById('search-input');
const filterCategory = document.getElementById('filter-category');
const summaryPanel = document.getElementById('summary-panel');
const emptyState = document.getElementById('empty-state');
const toastContainer = document.getElementById('toast-container');
const shoppingListContainer = document.getElementById('shopping-list-container');
const statsPanel = document.getElementById('stats-panel');
const addShoppingForm = document.getElementById('add-shopping-form');

// Modal Elements
const deleteModal = document.getElementById('delete-modal');
const deleteModalBox = document.getElementById('delete-modal-box');
const btnConsumed = document.getElementById('btn-consumed');
const btnWasted = document.getElementById('btn-wasted');
const btnCancelDelete = document.getElementById('btn-cancel-delete');
const deleteModalDesc = document.getElementById('delete-modal-desc');

// Resolve Modal Elements
const resolveModal = document.getElementById('resolve-modal');
const resolveModalBox = document.getElementById('resolve-modal-box');
const resolveModalTitle = document.getElementById('resolve-modal-title');
const resolveProductDate = document.getElementById('resolve-product-date');
const resolveProductQty = document.getElementById('resolve-product-qty');
const btnResolveAdd = document.getElementById('btn-resolve-add');
const btnResolveSkip = document.getElementById('btn-resolve-skip');
const btnCancelResolve = document.getElementById('btn-cancel-resolve');

let itemPendingDelete = null;
let itemPendingResolve = null;

// Generate unique ID
const generateId = () => '_' + Math.random().toString(36).substr(2, 9);

// Calculators
const calculateDaysRemaining = (dateString) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expDate = new Date(dateString);
    expDate.setHours(0, 0, 0, 0);
    const diffTime = expDate - today;
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

const getStatus = (days) => {
    if (days < 0) return 'expired';
    if (days <= 2) return 'urgent';
    if (days <= 7) return 'warning';
    return 'safe';
};

const saveToLocalStorage = () => {
    localStorage.setItem('kitchenStocks', JSON.stringify(products));
    localStorage.setItem('kitchenShoppingList', JSON.stringify(shoppingList));
    localStorage.setItem('kitchenStats', JSON.stringify(stats));
};

const formatDate = (dateString) => {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('tr-TR', options);
};

const getCategoryIcon = (category) => {
    const icons = {
        'Süt Ürünleri': 'fa-cheese text-yellow-500',
        'Bakliyat': 'fa-seedling text-amber-600',
        'Sebze & Meyve': 'fa-apple-whole text-red-500',
        'Et & Balık': 'fa-drumstick-bite text-orange-800',
        'Atıştırmalık': 'fa-cookie text-yellow-600',
        'İçecek': 'fa-bottle-water text-blue-400',
        'Dondurucu': 'fa-snowflake text-cyan-400',
        'Diğer': 'fa-box-open text-gray-500'
    };
    return icons[category] || 'fa-box text-gray-500';
};

// --- Toast Notification System ---
const showToast = (message, type = 'warning', iconOverride = null) => {
    const toast = document.createElement('div');
    
    let colors, icon;
    if (type === 'success') {
        colors = 'bg-green-50 text-green-700 border-green-200';
        icon = 'fa-check-circle';
    } else if (type === 'danger') {
        colors = 'bg-red-50 text-red-700 border-red-200';
        icon = 'fa-times-circle';
    } else {
        colors = 'bg-orange-50 text-orange-700 border-orange-200';
        icon = 'fa-exclamation-circle';
    }
    
    if (iconOverride) icon = iconOverride;
    
    toast.className = `flex items-center p-4 rounded-2xl border shadow-lg transform transition-all duration-300 translate-x-10 opacity-0 ${colors}`;
    toast.innerHTML = `<i class="fas ${icon} text-xl mr-3"></i><p class="font-semibold text-sm">${message}</p>`;
    
    toastContainer.appendChild(toast);
    
    // Animate in
    requestAnimationFrame(() => {
        toast.classList.remove('translate-x-10', 'opacity-0');
        toast.classList.add('translate-x-0', 'opacity-100');
    });
    
    // Animate out and remove
    setTimeout(() => {
        toast.classList.remove('translate-x-0', 'opacity-100');
        toast.classList.add('translate-x-10', 'opacity-0');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
};

const triggerStartupToasts = () => {
    if (sessionStorage.getItem('kitchenToastsShown')) return;
    
    const expiredCount = products.filter(p => calculateDaysRemaining(p.date) < 0).length;
    const urgentCount = products.filter(p => {
        const d = calculateDaysRemaining(p.date);
        return d >= 0 && d <= 2;
    }).length;

    let delay = 300;
    
    if (expiredCount > 0) {
        setTimeout(() => showToast(`${expiredCount} ürünün tüketim tarihi geçmiş!`, 'danger'), delay);
        delay += 1000;
    }
    if (urgentCount > 0) {
        setTimeout(() => showToast(`${urgentCount} ürünün SKT'si çok yaklaştı.`, 'warning'), delay);
    }
    
    sessionStorage.setItem('kitchenToastsShown', 'true');
};

// --- Modal & Delete Logic ---
const showDeleteModal = (productId) => {
    itemPendingDelete = products.find(p => p.id === productId);
    if (!itemPendingDelete) return;
    
    deleteModalDesc.innerText = `${itemPendingDelete.name} stoklarınızda bitti. Ne yapıldı?`;
    deleteModal.classList.remove('hidden');
    deleteModal.classList.add('flex');
    
    // animate in
    requestAnimationFrame(() => {
        deleteModal.classList.remove('opacity-0');
        deleteModalBox.classList.remove('scale-95');
        deleteModalBox.classList.add('scale-100');
    });
};

const hideDeleteModal = () => {
    deleteModal.classList.add('opacity-0');
    deleteModalBox.classList.remove('scale-100');
    deleteModalBox.classList.add('scale-95');
    setTimeout(() => {
        deleteModal.classList.remove('flex');
        deleteModal.classList.add('hidden');
        itemPendingDelete = null;
    }, 300);
};

const processItemDeletion = (actionType) => {
    if(!itemPendingDelete) return;
    
    // Add to stats
    if (actionType === 'consumed') {
        stats.consumed += 1;
        showToast(`${itemPendingDelete.name} tüketildi. Tebrikler! 🎉`, 'success');
    } else if (actionType === 'wasted') {
        stats.wasted += 1;
        showToast(`${itemPendingDelete.name} çöpe gitti. 😔`, 'danger', 'fa-trash-alt');
    }
    
    // Add to shopping list if not exists
    const exists = shoppingList.find(s => s.name.toLowerCase() === itemPendingDelete.name.toLowerCase());
    if(!exists) {
        shoppingList.push({ id: generateId(), name: itemPendingDelete.name, category: itemPendingDelete.category, isManual: false });
    }
    
    // Remove from array
    products = products.filter(p => p.id !== itemPendingDelete.id);
    
    saveToLocalStorage();
    hideDeleteModal();
    renderApp();
};

btnConsumed.addEventListener('click', () => processItemDeletion('consumed'));
btnWasted.addEventListener('click', () => processItemDeletion('wasted'));
btnCancelDelete.addEventListener('click', hideDeleteModal);

// --- Normal & Fast Add Logic ---
const handleAddProduct = (name, category, date, qty, isFastAdd = false) => {
    products.push({ id: generateId(), name, category, date, qty });
    saveToLocalStorage();
    renderApp();
    if(isFastAdd) {
        showToast(`${name} listeye eklendi!`, 'success');
    }
};

form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('product-name').value.trim();
    const category = document.getElementById('product-category').value;
    const date = document.getElementById('product-date').value;
    const qty = parseInt(document.getElementById('product-qty').value);

    if(!name || !category || !date || isNaN(qty) || qty < 1) return;

    handleAddProduct(name, category, date, qty, false);
    
    form.reset();
    document.getElementById('product-qty').value = 1;
    document.getElementById('product-date').valueAsDate = new Date();
    
    showToast('Yeni ürün eklendi.', 'success');
});

const quickAdd = (name, category, daysToAdd) => {
    const d = new Date();
    d.setDate(d.getDate() + daysToAdd);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    
    handleAddProduct(name, category, `${year}-${month}-${day}`, 1, true);
};

// --- Product Listing & Interaction ---
const updateQty = (id, delta) => {
    const p = products.find(p => p.id === id);
    if (!p) return;

    if (p.qty + delta <= 0) {
        showDeleteModal(id);
    } else {
        p.qty += delta;
        saveToLocalStorage();
        renderApp();
    }
};

const renderProducts = () => {
    const searchTerm = searchInput.value.toLowerCase();
    const filterTerm = filterCategory.value;

    let filtered = products.filter(p => 
        p.name.toLowerCase().includes(searchTerm) && 
        (filterTerm === 'Tümü' || p.category === filterTerm)
    );

    filtered.sort((a, b) => new Date(a.date) - new Date(b.date));

    productList.innerHTML = '';
    
    if (filtered.length === 0) {
        emptyState.classList.remove('hidden');
    } else {
        emptyState.classList.add('hidden');
    }

    filtered.forEach(product => {
        const daysRemaining = calculateDaysRemaining(product.date);
        const status = getStatus(daysRemaining);
        
        let statusBadge = '';
        if (status === 'expired') {
            statusBadge = '<span class="text-xs font-semibold bg-gray-100 text-gray-500 border border-gray-200 px-2.5 py-1 rounded-lg"><i class="fas fa-times-circle mr-1.5 opacity-70"></i>Tarihi Geçmiş</span>';
        } else if (status === 'urgent') {
            statusBadge = `<span class="text-xs font-semibold bg-red-50 text-red-600 border border-red-100 px-2.5 py-1 rounded-lg shadow-sm"><i class="fas fa-exclamation-triangle mr-1.5 opacity-80"></i>${daysRemaining === 0 ? 'Bugün Bitiyor!' : daysRemaining + ' Gün Kaldı'}</span>`;
        } else if (status === 'warning') {
            statusBadge = `<span class="text-xs font-semibold bg-orange-50 text-orange-600 border border-orange-100 px-2.5 py-1 rounded-lg shadow-sm"><i class="fas fa-clock mr-1.5 opacity-80"></i>${daysRemaining} Gün Kaldı</span>`;
        } else {
            statusBadge = `<span class="text-xs font-semibold bg-green-50 text-green-600 border border-green-100 px-2.5 py-1 rounded-lg"><i class="fas fa-shield-alt mr-1.5 opacity-80"></i>${daysRemaining} Gün Kaldı</span>`;
        }

        const card = document.createElement('div');
        card.className = `product-card bg-white rounded-2xl shadow-sm border border-gray-100/80 status-${status} flex flex-col justify-between p-5`;
        card.innerHTML = `
            <div class="mb-4">
                <div class="flex justify-between items-start mb-3 gap-2">
                    <span class="text-[11px] font-bold uppercase tracking-wider text-gray-500 bg-gray-50 px-2.5 py-1 rounded border border-gray-100 flex items-center">
                        <i class="fas ${getCategoryIcon(product.category)} mr-2 text-[10px]"></i>${product.category}
                    </span>
                    ${statusBadge}
                </div>
                <h3 class="product-title text-xl font-bold text-gray-800 mb-1.5 leading-tight">${product.name}</h3>
                <div class="text-sm text-gray-500 flex items-center font-medium">
                    <i class="far fa-calendar text-gray-400 mr-2"></i> 
                    SKT: <span class="ml-1 ${status === 'expired' ? 'line-through' : 'text-gray-700'}">${formatDate(product.date)}</span>
                </div>
            </div>
            <div class="flex items-center justify-between mt-auto pt-4 border-t border-gray-50">
                <div class="text-sm font-medium text-gray-500 flex items-center">
                    Miktar: <span class="text-base text-gray-800 bg-gray-50 border border-gray-100 px-3 py-1 rounded-lg ml-2 font-bold shadow-sm">${product.qty}</span>
                </div>
                <div class="flex items-center space-x-1.5 bg-gray-50 p-1 rounded-xl border border-gray-100">
                    <button onclick="updateQty('${product.id}', -1)" class="w-8 h-8 rounded-lg bg-white text-gray-600 shadow-sm hover:text-red-500 hover:bg-red-50 flex items-center justify-center transition-all focus:outline-none border border-gray-100" title="Azalt">
                        <i class="fas fa-minus text-xs"></i>
                    </button>
                    <button onclick="updateQty('${product.id}', 1)" class="w-8 h-8 rounded-lg bg-white text-gray-600 shadow-sm hover:text-green-500 hover:bg-green-50 flex items-center justify-center transition-all focus:outline-none border border-gray-100" title="Artır">
                        <i class="fas fa-plus text-xs"></i>
                    </button>
                    <!-- Tamamen silmek/bitirmek istersen -> Modal açar -->
                    <button onclick="updateQty('${product.id}', -${product.qty})" class="w-8 h-8 ml-1 rounded-lg bg-white text-gray-400 shadow-sm hover:text-red-500 hover:bg-red-50 flex items-center justify-center transition-all focus:outline-none border border-gray-100" title="Tamamını Tüket/Sil">
                        <i class="fas fa-trash-alt text-xs"></i>
                    </button>
                </div>
            </div>
        `;
        productList.appendChild(card);
    });
};

// --- Summary Panel ---
const renderSummaryPanel = () => {
    const approaching = products.filter(p => {
        const d = calculateDaysRemaining(p.date);
        return d >= 0 && d <= 7;
    }).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, 3);

    if (approaching.length === 0) {
        summaryPanel.classList.add('hidden');
        return;
    }

    summaryPanel.classList.remove('hidden');
    let itemsHtml = approaching.map(p => {
        const d = calculateDaysRemaining(p.date);
        return `<span class="inline-flex items-center font-medium bg-white/25 px-2.5 py-1 rounded text-sm shadow-sm backdrop-blur-sm"><i class="fas fa-caret-right mr-1.5 text-xs opacity-70"></i>${p.name} <span class="opacity-90 ml-1 text-xs">(${d === 0 ? 'Bugün!' : d + ' gün'})</span></span>`;
    }).join('');

    summaryPanel.innerHTML = `
        <div class="bg-gradient-to-r from-[#e6a8a8] to-[#f0c987] text-white rounded-2xl shadow-lg border border-white/20 p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-[fadeIn_0.5s_ease-out]">
            <div class="flex items-center space-x-4">
                <div class="bg-white/30 backdrop-blur-md rounded-full w-12 h-12 flex items-center justify-center shrink-0 shadow-inner">
                    <i class="fas fa-bell text-2xl animate-pulse"></i>
                </div>
                <div>
                    <h3 class="font-bold text-lg text-shadow-sm mb-0.5">SKT'si Yaklaşan Ürünler!</h3>
                    <p class="text-sm opacity-90 font-medium text-shadow-sm">İsrafı önlemek için öncelikli tüketin.</p>
                </div>
            </div>
            <div class="flex flex-wrap gap-2 md:justify-end w-full md:w-auto">
                ${itemsHtml}
            </div>
        </div>
    `;
};

// --- Shopping List Logic ---
addShoppingForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameInput = document.getElementById('manual-shopping-name');
    const catInput = document.getElementById('manual-shopping-category');
    
    const name = nameInput.value.trim();
    const category = catInput.value;
    
    if(!name || !category) return;
    
    // Check if already in list
    const exists = shoppingList.find(s => s.name.toLowerCase() === name.toLowerCase());
    if(exists) {
        showToast('Bu ürün zaten listenizde var!', 'warning');
        return;
    }
    
    shoppingList.push({
        id: generateId(),
        name,
        category,
        isManual: true
    });
    
    saveToLocalStorage();
    renderShoppingList();
    
    nameInput.value = '';
    catInput.value = '';
    showToast('Alışveriş listesine eklendi.', 'success', 'fa-cart-plus');
});

// Reslove Modal Logic
const showResolveModal = (id) => {
    const item = shoppingList.find(s => s.id === id);
    if(!item) return;
    
    itemPendingResolve = item;
    resolveModalTitle.innerText = `${item.name} Alındı!`;
    
    // Default date to +7 days for convenience
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 7);
    resolveProductDate.valueAsDate = defaultDate;
    resolveProductQty.value = 1;
    
    resolveModal.classList.remove('hidden');
    resolveModal.classList.add('flex');
    
    requestAnimationFrame(() => {
        resolveModal.classList.remove('opacity-0');
        resolveModalBox.classList.remove('scale-95');
        resolveModalBox.classList.add('scale-100');
    });
};

const hideResolveModal = () => {
    resolveModal.classList.add('opacity-0');
    resolveModalBox.classList.remove('scale-100');
    resolveModalBox.classList.add('scale-95');
    setTimeout(() => {
        resolveModal.classList.remove('flex');
        resolveModal.classList.add('hidden');
        itemPendingResolve = null;
    }, 300);
};

// Insert back to stock
btnResolveAdd.addEventListener('click', () => {
    if(!itemPendingResolve) return;
    
    const date = resolveProductDate.value;
    const qty = parseInt(resolveProductQty.value);
    
    if(!date || isNaN(qty) || qty < 1) return;
    
    // Add to products array
    products.push({
        id: generateId(),
        name: itemPendingResolve.name,
        category: itemPendingResolve.category,
        date: date,
        qty: qty
    });
    
    // Remove from shopping list
    shoppingList = shoppingList.filter(s => s.id !== itemPendingResolve.id);
    
    saveToLocalStorage();
    hideResolveModal();
    renderApp();
    showToast(`${itemPendingResolve.name} stoğa geri eklendi!`, 'success');
});

// Skip inserting, just remove from list
btnResolveSkip.addEventListener('click', () => {
    if(!itemPendingResolve) return;
    
    shoppingList = shoppingList.filter(s => s.id !== itemPendingResolve.id);
    
    saveToLocalStorage();
    hideResolveModal();
    renderShoppingList();
    showToast(`${itemPendingResolve.name} listeden silindi.`, 'success', 'fa-shopping-basket');
});

btnCancelResolve.addEventListener('click', hideResolveModal);


const renderShoppingList = () => {
    shoppingListContainer.innerHTML = '';
    
    if(shoppingList.length === 0) {
        shoppingListContainer.innerHTML = `
            <div class="text-center py-12 px-4 rounded-2xl border border-dashed border-gray-200 bg-gray-50/50">
                <div class="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-3 shadow-sm text-gray-300">
                    <i class="fas fa-shopping-basket text-2xl"></i>
                </div>
                <h3 class="text-gray-600 font-semibold mb-1">Listeniz Tertemiz</h3>
                <p class="text-gray-400 text-sm">Biten veya manuel eklediğiniz ürünler buraya eklenecektir.</p>
            </div>`;
        return;
    }

    shoppingList.forEach(item => {
        const isManualHtml = item.isManual 
            ? `<span class="ml-2 text-[10px] font-bold uppercase tracking-wider text-blue-500 bg-blue-50 border border-blue-100 px-2.5 py-0.5 rounded-full"><i class="fas fa-hand-pointer mr-1"></i> Manuel eklendi</span>` 
            : `<span class="ml-2 text-[10px] font-bold uppercase tracking-wider text-red-500 bg-red-50 border border-red-100 px-2.5 py-0.5 rounded-full"><i class="fas fa-exclamation-circle mr-1"></i> Stok bitti</span>`;
            
        const isChecked = item.isChecked || false;
        const bgClass = isChecked ? "opacity-60 bg-gray-50/50" : "bg-gray-50/80 hover:bg-white";
        const nameClass = isChecked ? "text-gray-400 line-through" : "text-gray-800";
        const iconContainerClass = isChecked ? "opacity-50" : "";
            
        const div = document.createElement('div');
        div.className = `flex flex-col sm:flex-row justify-between items-start sm:items-center ${bgClass} p-4 rounded-2xl border border-gray-100 shadow-sm transition-all group gap-4`;
        div.innerHTML = `
            <div class="flex items-center flex-1 w-full">
                <div class="mr-3 flex-shrink-0 flex items-center">
                    <input type="checkbox" class="shopping-checkbox" ${isChecked ? 'checked' : ''} onchange="toggleShopItem('${item.id}')">
                </div>
                <div class="w-12 h-12 rounded-full bg-blue-100/50 flex items-center justify-center mr-4 text-blue-500 border border-blue-100 shrink-0 transition-opacity ${iconContainerClass}">
                    <i class="fas ${getCategoryIcon(item.category)} text-xl"></i>
                </div>
                <div class="flex-1">
                    <h4 class="font-bold ${nameClass} text-base sm:text-lg flex items-center flex-wrap gap-y-1 transition-all">
                        ${item.name} 
                        ${isManualHtml}
                    </h4>
                    <span class="text-xs font-semibold text-gray-500 uppercase tracking-wide mt-1 inline-block">${item.category}</span>
                </div>
            </div>
            <div class="flex items-center space-x-2 w-full sm:w-auto">
                <button onclick="showResolveModal('${item.id}')" class="flex-1 sm:flex-none text-blue-500 bg-blue-50 hover:bg-blue-500 hover:text-white border border-blue-100 font-semibold text-sm transition-all px-4 py-2.5 rounded-xl shadow-sm flex items-center justify-center" title="Satın Alındı">
                    <i class="fas fa-check-circle sm:mr-2 text-lg"></i> <span class="hidden sm:inline">Satın Alındı</span>
                </button>
                <button onclick="deleteShopItem('${item.id}')" class="text-red-500 bg-red-50 hover:bg-red-500 hover:text-white border border-red-100 font-semibold text-sm transition-all px-4 py-2.5 rounded-xl shadow-sm flex items-center justify-center" title="Listeden Sil">
                    <i class="fas fa-trash-alt text-lg"></i>
                </button>
            </div>
        `;
        shoppingListContainer.appendChild(div);
    });

    const clearBtnDiv = document.createElement('div');
    clearBtnDiv.className = "flex justify-center mt-6 pt-4 border-t border-gray-100";
    clearBtnDiv.innerHTML = `
        <button onclick="clearShoppingList()" class="text-red-500 hover:text-white bg-white hover:bg-red-500 border border-red-200 font-bold py-2.5 px-6 rounded-xl transition-all shadow-md flex items-center group">
            <i class="fas fa-trash-alt mr-2 group-hover:scale-110 transition-transform"></i> Listeyi Temizle
        </button>
    `;
    shoppingListContainer.appendChild(clearBtnDiv);
};

// --- Shopping List Actions ---
const toggleShopItem = (id) => {
    const item = shoppingList.find(s => s.id === id);
    if(item) {
        item.isChecked = !item.isChecked;
        saveToLocalStorage();
        renderShoppingList();
    }
};

const deleteShopItem = (id) => {
    const item = shoppingList.find(s => s.id === id);
    if(item) {
        shoppingList = shoppingList.filter(s => s.id !== id);
        saveToLocalStorage();
        renderShoppingList();
        showToast(`${item.name} listeden silindi.`, 'danger', 'fa-trash-alt');
    }
};

const clearShoppingList = () => {
    if(confirm('Tüm alışveriş listesini temizlemek istediğinize emin misiniz?')) {
        shoppingList = [];
        saveToLocalStorage();
        renderShoppingList();
        showToast('Alışveriş listesi temizlendi.', 'success', 'fa-broom');
    }
};

// --- Stats Logic ---
const renderStats = () => {
    const months = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
    const monthName = months[stats.month];
    
    // total processed vs wasted for a quick metric
    const total = stats.consumed + stats.wasted;
    const wastePercent = total > 0 ? Math.round((stats.wasted / total) * 100) : 0;
    
    let wasteComment = "Henüz yeterli israf verisi yok.";
    if(total > 0){
        if(wastePercent === 0) wasteComment = "Kusursuz planlama! Hiç israf etmediniz. 🌟";
        else if(wastePercent <= 15) wasteComment = "Harika! İsraf oranınız çok düşük. 👍";
        else if(wastePercent <= 35) wasteComment = "İdare eder. Alışverişi biraz azaltabiliriz. 🧐";
        else wasteComment = "Acil durum! Çok fazla ürün çöpe gitmiş. Yeni planlama şart! ⚠️";
    }

    statsPanel.innerHTML = `
        <div class="bg-gradient-to-br from-green-50 to-green-100/50 rounded-3xl p-6 sm:p-8 border border-green-200/50 shadow-sm relative overflow-hidden">
            <i class="fas fa-utensils absolute -bottom-4 -right-4 text-8xl text-green-500 opacity-5"></i>
            <div class="flex items-center justify-between mb-6 relative z-10">
                <h3 class="text-green-800 font-bold text-lg sm:text-xl">Tüketilen Ürünler</h3>
                <span class="text-green-700 bg-green-200/50 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">${monthName} Ayı</span>
            </div>
            <div class="text-5xl font-extrabold text-green-700 mb-2 relative z-10">${stats.consumed} <span class="text-lg font-medium text-green-600/80">adet</span></div>
            <p class="text-sm font-medium text-green-700/80 mt-1 relative z-10">Zamanında tüketilen sağlıklı gıdalar.</p>
        </div>
        
        <div class="bg-gradient-to-br from-red-50 to-red-100/50 rounded-3xl p-6 sm:p-8 border border-red-200/50 shadow-sm relative overflow-hidden">
            <i class="fas fa-trash-alt absolute -bottom-4 -right-4 text-8xl text-red-500 opacity-5"></i>
            <div class="flex items-center justify-between mb-6 relative z-10">
                <h3 class="text-red-800 font-bold text-lg sm:text-xl">Bozulan / Atılanlar</h3>
                <span class="text-red-700 bg-red-200/50 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">${monthName} Ayı</span>
            </div>
            <div class="text-5xl font-extrabold text-red-600 mb-2 relative z-10">${stats.wasted} <span class="text-lg font-medium text-red-500/80">adet</span></div>
            <p class="text-sm font-medium text-red-700/80 mt-1 relative z-10">İsraf edilen ürün sayısı.</p>
        </div>
        
        <div class="sm:col-span-2 bg-white rounded-3xl p-6 border border-gray-100 shadow-sm">
            <h4 class="font-bold text-gray-700 mb-3">Aylık İsraf Skoru: &nbsp;<span class="${wastePercent > 35 ? 'text-red-500' : (wastePercent > 15 ? 'text-orange-500' : 'text-green-500')}">%${wastePercent}</span></h4>
            <div class="w-full bg-gray-100 rounded-full h-4 mb-4 shadow-inner overflow-hidden">
                <div class="h-full rounded-full ${wastePercent > 35 ? 'bg-red-400' : (wastePercent > 15 ? 'bg-orange-400' : 'bg-green-400')} transition-all duration-1000" style="width: ${wastePercent}%"></div>
            </div>
            <p class="text-sm text-gray-500 font-medium">${wasteComment}</p>
        </div>
    `;
};

// --- Tabs Logic ---
const tabStock = document.getElementById('tab-stock');
const tabShopping = document.getElementById('tab-shopping');
const tabStats = document.getElementById('tab-stats');

const secStock = document.getElementById('section-stock');
const secShopping = document.getElementById('section-shopping');
const secStats = document.getElementById('section-stats');

const switchTab = (tabName) => {
    // Reset buttons
    [tabStock, tabShopping, tabStats].forEach(t => {
        t.className = "text-gray-400 hover:text-gray-700 border-b-2 border-transparent hover:border-gray-300 pb-4 px-1 transition-colors flex items-center whitespace-nowrap";
    });
    
    // Reset sections
    [secStock, secShopping, secStats].forEach(s => s.classList.add('hidden'));

    if (tabName === 'stock') {
        tabStock.className = "text-pastel-primary border-b-2 border-pastel-primary pb-4 px-1 transition-colors flex items-center whitespace-nowrap";
        secStock.classList.remove('hidden');
    } else if (tabName === 'shopping') {
        tabShopping.className = "text-pastel-primary border-b-2 border-pastel-primary pb-4 px-1 transition-colors flex items-center whitespace-nowrap";
        secShopping.classList.remove('hidden');
        renderShoppingList();
    } else if (tabName === 'stats') {
        tabStats.className = "text-pastel-primary border-b-2 border-pastel-primary pb-4 px-1 transition-colors flex items-center whitespace-nowrap";
        secStats.classList.remove('hidden');
        renderStats();
    }
};

tabStock.addEventListener('click', () => switchTab('stock'));
tabShopping.addEventListener('click', () => switchTab('shopping'));
tabStats.addEventListener('click', () => switchTab('stats'));

searchInput.addEventListener('input', renderProducts);
filterCategory.addEventListener('change', renderProducts);

// --- Initialization ---
const renderApp = () => {
    renderSummaryPanel();
    renderProducts();
    renderShoppingList();
    renderStats();
};

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('product-date').valueAsDate = new Date();
    renderApp();
    
    setTimeout(triggerStartupToasts, 600); // Trigger toasts slightly after load
});
