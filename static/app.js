/* ============================================
   TURBOBID.MD — Main Application JavaScript
   Connected to Backend API
   ============================================ */

const API = window.location.origin + '/api';

// ============ STATE ============
let currentUser = null;
let authToken = localStorage.getItem('turbobid_token');
let auctions = [];
let currentFilter = 'all';
let currentAuctionId = null;
let userBids = [];

// ============ API HELPERS ============
async function apiFetch(url, options = {}) {
    if (authToken) {
        options.headers = { ...options.headers, 'Authorization': 'Bearer ' + authToken };
    }
    if (options.body && typeof options.body === 'object') {
        options.headers = { ...options.headers, 'Content-Type': 'application/json' };
        options.body = JSON.stringify(options.body);
    }
    const res = await fetch(API + url, options);
    return res;
}

async function loadCurrentUser() {
    if (!authToken) return;
    try {
        const res = await apiFetch('/auth/me');
        if (res.ok) {
            const user = await res.json();
            currentUser = {
                id: user.id,
                firstName: user.first_name,
                lastName: user.last_name,
                email: user.email,
                phone: user.phone,
                tickets: user.tickets,
                role: user.role,
                bids: 0,
                wins: 0,
                joinDate: new Date(user.created_at).toLocaleDateString('ro-RO')
            };
            updateAuthUI();
        } else {
            authToken = null;
            localStorage.removeItem('turbobid_token');
        }
    } catch { /* silent */ }
}

async function loadAuctions() {
    try {
        const res = await apiFetch('/auctions?status=active');
        if (res.ok) {
            const data = await res.json();
            auctions = data.map(a => {
                const endDate = new Date(a.end_date);
                const now = new Date();
                const diff = endDate - now;
                const days = Math.max(0, Math.floor(diff / 86400000));
                const hours = Math.max(0, Math.floor((diff % 86400000) / 3600000));
                let imgs = [];
                try { imgs = a.images ? JSON.parse(a.images) : []; } catch { imgs = []; }
                if (imgs.length === 0 && a.image_url) imgs = [a.image_url];
                return {
                    id: a.id, category: a.category, badge: a.badge || 'new',
                    title: a.title,
                    image: a.image_url || '',
                    images: imgs,
                    year: a.year, fuel: a.fuel, km: a.km, engine: a.engine,
                    transmission: a.transmission, color: a.color, power: a.power,
                    currentPrice: a.current_price, startPrice: a.start_price, bids: a.bid_count,
                    timeLeft: `${days}z ${hours}h`, endDate: a.end_date,
                    description: a.description || '',
                    location: a.location, seller: a.seller
                };
            });
        }
    } catch { /* silent */ }
}

// ============ PRELOADER ============
window.addEventListener('load', async () => {
    await Promise.all([loadAuctions(), loadCurrentUser()]);
    renderFeatured();
    renderAuctions();
    setTimeout(() => {
        document.getElementById('preloader').classList.add('hidden');
        animateCounters();
    }, 1200);
});

// ============ PARTICLES ============
(function initParticles() {
    const canvas = document.getElementById('particles-canvas');
    const ctx = canvas.getContext('2d');
    let particles = [];
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener('resize', resize);
    for (let i = 0; i < 50; i++) {
        particles.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            vx: (Math.random() - 0.5) * 0.5,
            vy: (Math.random() - 0.5) * 0.5,
            size: Math.random() * 2 + 0.5,
            opacity: Math.random() * 0.5 + 0.1
        });
    }
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach(p => {
            p.x += p.vx; p.y += p.vy;
            if (p.x < 0) p.x = canvas.width;
            if (p.x > canvas.width) p.x = 0;
            if (p.y < 0) p.y = canvas.height;
            if (p.y > canvas.height) p.y = 0;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 107, 0, ${p.opacity})`;
            ctx.fill();
        });
        for (let i = 0; i < particles.length; i++) {
            for (let j = i + 1; j < particles.length; j++) {
                const dx = particles[i].x - particles[j].x;
                const dy = particles[i].y - particles[j].y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 150) {
                    ctx.beginPath();
                    ctx.moveTo(particles[i].x, particles[i].y);
                    ctx.lineTo(particles[j].x, particles[j].y);
                    ctx.strokeStyle = `rgba(255, 107, 0, ${0.05 * (1 - dist / 150)})`;
                    ctx.stroke();
                }
            }
        }
        requestAnimationFrame(animate);
    }
    animate();
})();

// ============ NAVBAR SCROLL ============
window.addEventListener('scroll', () => {
    const navbar = document.getElementById('navbar');
    navbar.classList.toggle('scrolled', window.scrollY > 50);
});

// ============ COUNTER ANIMATION ============
function animateCounters() {
    document.querySelectorAll('[data-count]').forEach(el => {
        const target = parseInt(el.dataset.count);
        let current = 0;
        const step = Math.ceil(target / 60);
        const timer = setInterval(() => {
            current += step;
            if (current >= target) { current = target; clearInterval(timer); }
            el.textContent = current.toLocaleString();
        }, 30);
    });
}

// ============ PAGE NAVIGATION ============
function showPage(pageName) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const page = document.getElementById('page-' + pageName);
    if (page) page.classList.add('active');
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    const activeLink = document.querySelector(`[data-page="${pageName}"]`);
    if (activeLink) activeLink.classList.add('active');
    document.getElementById('navLinks').classList.remove('show');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (pageName === 'auctions') renderAuctions();
    if (pageName === 'profile') updateProfile();
    if (pageName === 'my-bids') renderMyBids();
    document.getElementById('userDropdown').classList.remove('show');
}

// ============ MOBILE MENU ============
function toggleMobileMenu() {
    document.getElementById('navLinks').classList.toggle('show');
}

// ============ USER DROPDOWN ============
function toggleUserMenu() {
    document.getElementById('userDropdown').classList.toggle('show');
}
document.addEventListener('click', e => {
    if (!e.target.closest('.nav-user-area')) {
        document.getElementById('userDropdown').classList.remove('show');
    }
});

// ============ RENDER AUCTION CARDS ============
function createAuctionCard(auction) {
    const badgeLabels = { hot: '🔥 Fierbinte', new: '✨ Nou', ending: '⏰ Se termină!' };
    const badgeClass = { hot: 'badge-hot', new: 'badge-new', ending: 'badge-ending' };
    const categoryLabels = { auto: 'Automobil', moto: 'Motocicletă', tech: 'Tehnică', commercial: 'Comercial' };

    return `
        <div class="auction-card" onclick="openAuction(${auction.id})" data-category="${auction.category}">
            <div class="auction-card-image">
                <img src="${auction.image}" alt="${auction.title}" loading="lazy">
                <div class="auction-card-badge">
                    <span class="badge ${badgeClass[auction.badge] || 'badge-new'}">${badgeLabels[auction.badge] || '✨ Nou'}</span>
                </div>
                <button class="auction-card-favorite" onclick="event.stopPropagation(); toggleFavorite(this)">
                    <i class="far fa-heart"></i>
                </button>
                <div class="auction-card-timer">
                    <i class="fas fa-clock"></i> ${auction.timeLeft}
                </div>
            </div>
            <div class="auction-card-body">
                <div class="auction-card-category">${categoryLabels[auction.category] || auction.category}</div>
                <h3 class="auction-card-title">${auction.title}</h3>
                <div class="auction-card-specs">
                    <span class="spec-tag"><i class="fas fa-calendar"></i> ${auction.year || ''}</span>
                    <span class="spec-tag"><i class="fas fa-gas-pump"></i> ${auction.fuel || ''}</span>
                    <span class="spec-tag"><i class="fas fa-road"></i> ${auction.km || ''}</span>
                    <span class="spec-tag"><i class="fas fa-bolt"></i> ${auction.power || ''}</span>
                </div>
                <div class="auction-card-footer">
                    <div>
                        <div class="auction-price-label">Preț curent</div>
                        <div class="auction-price">€${auction.currentPrice.toLocaleString()}</div>
                    </div>
                    <div class="auction-bids">
                        <div class="auction-bids-count"><i class="fas fa-gavel"></i> ${auction.bids} oferte</div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function renderFeatured() {
    const grid = document.getElementById('featuredGrid');
    const featured = auctions.filter(a => a.badge === 'hot' || a.bids > 20).slice(0, 6);
    grid.innerHTML = featured.map(createAuctionCard).join('');
}

function renderAuctions(filter = currentFilter) {
    const grid = document.getElementById('auctionsGrid');
    let filtered = filter === 'all' ? auctions : auctions.filter(a => a.category === filter);
    const searchTerm = document.getElementById('searchInput')?.value?.toLowerCase() || '';
    if (searchTerm) {
        filtered = filtered.filter(a => a.title.toLowerCase().includes(searchTerm));
    }
    grid.innerHTML = filtered.length
        ? filtered.map(createAuctionCard).join('')
        : '<div class="empty-state"><i class="fas fa-search"></i><h3>Nu s-au găsit rezultate</h3><p>Încearcă alte filtre sau cuvinte cheie</p></div>';
}

// ============ FILTER & SEARCH ============
function filterAuctions(category, btn) {
    currentFilter = category;
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    if (btn) btn.classList.add('active');
    renderAuctions(category);
}

function filterByCategory(category) {
    currentFilter = category;
    showPage('auctions');
    setTimeout(() => {
        document.querySelectorAll('.filter-tab').forEach(t => {
            t.classList.remove('active');
            if (t.textContent.toLowerCase().includes(
                category === 'auto' ? 'auto' : category === 'moto' ? 'moto' : category === 'tech' ? 'tehn' : 'comer'
            )) t.classList.add('active');
        });
        renderAuctions(category);
    }, 100);
}

function searchAuctions() { renderAuctions(); }

function sortAuctions() { renderAuctions(); }

// ============ FAVORITES ============
function toggleFavorite(btn) {
    btn.classList.toggle('active');
    const icon = btn.querySelector('i');
    icon.classList.toggle('far');
    icon.classList.toggle('fas');
    showToast(btn.classList.contains('active') ? 'Adăugat la favorite!' : 'Eliminat din favorite', 'info');
}

// ============ AUCTION DETAIL ============
async function openAuction(id) {
    // Refresh auction data from API
    try {
        const res = await apiFetch('/auctions/' + id);
        if (res.ok) {
            const a = await res.json();
            const endDate = new Date(a.end_date);
            const now = new Date();
            const diff = endDate - now;
            const days = Math.max(0, Math.floor(diff / 86400000));
            const hours = Math.max(0, Math.floor((diff % 86400000) / 3600000));
            let imgs = [];
            try { imgs = a.images ? JSON.parse(a.images) : []; } catch { imgs = []; }
            if (imgs.length === 0 && a.image_url) imgs = [a.image_url];
            // Update local auction
            const idx = auctions.findIndex(x => x.id === id);
            const updated = {
                id: a.id, category: a.category, badge: a.badge || 'new',
                title: a.title, image: a.image_url || '', images: imgs,
                year: a.year, fuel: a.fuel, km: a.km, engine: a.engine,
                transmission: a.transmission, color: a.color, power: a.power,
                currentPrice: a.current_price, startPrice: a.start_price, bids: a.bid_count,
                timeLeft: `${days}z ${hours}h`, endDate: a.end_date,
                description: a.description || '', location: a.location, seller: a.seller
            };
            if (idx >= 0) auctions[idx] = updated;
        }
    } catch { /* use cached */ }

    const auction = auctions.find(a => a.id === id);
    if (!auction) return;
    currentAuctionId = id;
    const categoryLabels = { auto: 'Automobil', moto: 'Motocicletă', tech: 'Tehnică Specială', commercial: 'Transport Comercial' };

    const detail = document.getElementById('auctionDetail');
    detail.innerHTML = `
        <div class="detail-gallery">
            <img class="detail-main-image" src="${auction.images[0] || auction.image}" alt="${auction.title}" id="mainImage">
            <div class="detail-thumbnails">
                ${auction.images.map((img, i) => `
                    <img src="${img}" alt="" class="${i === 0 ? 'active' : ''}" onclick="changeImage('${img}', this)">
                `).join('')}
            </div>
        </div>
        <div class="detail-info">
            <div class="detail-category">${categoryLabels[auction.category] || auction.category}</div>
            <h1 class="detail-title">${auction.title}</h1>
            <div class="detail-specs">
                <div class="detail-spec"><i class="fas fa-calendar"></i> <span>An: ${auction.year}</span></div>
                <div class="detail-spec"><i class="fas fa-gas-pump"></i> <span>Combustibil: ${auction.fuel}</span></div>
                <div class="detail-spec"><i class="fas fa-road"></i> <span>Kilometraj: ${auction.km}</span></div>
                <div class="detail-spec"><i class="fas fa-cog"></i> <span>Motor: ${auction.engine}</span></div>
                <div class="detail-spec"><i class="fas fa-exchange-alt"></i> <span>Transmisie: ${auction.transmission}</span></div>
                <div class="detail-spec"><i class="fas fa-bolt"></i> <span>Putere: ${auction.power}</span></div>
                <div class="detail-spec"><i class="fas fa-palette"></i> <span>Culoare: ${auction.color}</span></div>
                <div class="detail-spec"><i class="fas fa-map-marker-alt"></i> <span>Locație: ${auction.location}</span></div>
            </div>
            <div class="detail-price-section">
                <div class="detail-current-price-label">Preț curent</div>
                <div class="detail-current-price">€${auction.currentPrice.toLocaleString()}</div>
                <div class="detail-bid-info">
                    <span><i class="fas fa-gavel"></i> ${auction.bids} oferte</span>
                    <span><i class="fas fa-clock"></i> Se termină în ${auction.timeLeft}</span>
                    <span><i class="fas fa-store"></i> ${auction.seller}</span>
                </div>
                <button class="btn btn-primary btn-lg detail-bid-btn pulse-btn" onclick="openBidModal(${auction.id})">
                    <i class="fas fa-gavel"></i> Plasează Oferta
                </button>
            </div>
            <div class="detail-description">
                <h3><i class="fas fa-info-circle"></i> Descriere</h3>
                <p>${auction.description}</p>
            </div>
        </div>
    `;
    showPage('auction-detail');
}

function changeImage(src, thumb) {
    document.getElementById('mainImage').src = src;
    document.querySelectorAll('.detail-thumbnails img').forEach(t => t.classList.remove('active'));
    thumb.classList.add('active');
}

// ============ AUTH ============
async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    if (!email || !password) return showToast('Completează toate câmpurile!', 'error');

    try {
        const res = await fetch(API + '/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        const data = await res.json();
        if (!res.ok) {
            showToast(data.detail || 'Email sau parolă incorectă', 'error');
            return;
        }
        authToken = data.access_token;
        localStorage.setItem('turbobid_token', authToken);
        await loadCurrentUser();
        showPage('home');
        showSuccess('Autentificare reușită!', `Bine ai revenit, ${currentUser.firstName}!`);
        showToast('Bine ai revenit pe TURBOBID! ⚡', 'success');
    } catch {
        showToast('Eroare de conexiune', 'error');
    }
}

async function handleRegister(e) {
    e.preventDefault();
    const firstName = document.getElementById('regFirstName').value;
    const lastName = document.getElementById('regLastName').value;
    const email = document.getElementById('regEmail').value;
    const phone = document.getElementById('regPhone').value;
    const password = document.getElementById('regPassword').value;
    const confirm = document.getElementById('regPasswordConfirm').value;

    if (password !== confirm) return showToast('Parolele nu coincid!', 'error');
    if (password.length < 8) return showToast('Parola trebuie să aibă minim 8 caractere!', 'error');

    try {
        const res = await fetch(API + '/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, first_name: firstName, last_name: lastName, phone })
        });
        const data = await res.json();
        if (!res.ok) {
            showToast(data.detail || 'Eroare la înregistrare', 'error');
            return;
        }
        authToken = data.access_token;
        localStorage.setItem('turbobid_token', authToken);
        await loadCurrentUser();
        showPage('home');
        showSuccess('Cont creat cu succes! 🎉', `Bine ai venit, ${firstName}! Ai primit 1 bilet GRATUIT!`);
        showToast('Cont creat! Ai primit 1 bilet gratuit! 🎁', 'success');
    } catch {
        showToast('Eroare de conexiune', 'error');
    }
}

function logout() {
    currentUser = null;
    authToken = null;
    userBids = [];
    localStorage.removeItem('turbobid_token');
    updateAuthUI();
    showPage('home');
    showToast('Te-ai deconectat cu succes', 'info');
}

function updateAuthUI() {
    const authBtns = document.getElementById('navAuthButtons');
    const userArea = document.getElementById('navUserArea');
    if (currentUser) {
        authBtns.style.display = 'none';
        userArea.style.display = 'flex';
        document.getElementById('ticketCount').textContent = currentUser.tickets;
        document.getElementById('avatarLetter').textContent = currentUser.firstName[0].toUpperCase();
        document.getElementById('dropdownName').textContent = `${currentUser.firstName} ${currentUser.lastName}`;
        document.getElementById('dropdownEmail').textContent = currentUser.email;
    } else {
        authBtns.style.display = 'flex';
        userArea.style.display = 'none';
    }
}

function togglePassword(inputId) {
    const input = document.getElementById(inputId);
    const btn = input.parentElement.querySelector('.toggle-password i');
    if (input.type === 'password') {
        input.type = 'text';
        btn.classList.replace('fa-eye', 'fa-eye-slash');
    } else {
        input.type = 'password';
        btn.classList.replace('fa-eye-slash', 'fa-eye');
    }
}

// ============ TICKETS ============
async function buyTicket(type, price, count) {
    if (!currentUser) {
        showToast('Trebuie să fii autentificat pentru a cumpăra bilete!', 'warning');
        showPage('login');
        return;
    }

    // Get packages from API and find matching one
    try {
        const res = await apiFetch('/tickets/packages');
        const packages = await res.json();
        const pkg = packages.find(p => p.ticket_count === count);
        if (!pkg) { showToast('Pachetul nu a fost găsit', 'error'); return; }

        const names = { starter: 'Starter (1 bilet)', turbo: 'Turbo Pack (5 bilete)', mega: 'Mega Pack (15 bilete)' };
        document.getElementById('paymentSummary').innerHTML = `
            <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
                <span>Pachet</span><strong>${names[type]}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
                <span>Preț per bilet</span><strong>${Math.round(price/count)} MDL</strong>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:1.2rem;padding-top:10px;border-top:1px solid rgba(255,255,255,0.1);">
                <span><strong>Total</strong></span><strong style="color:var(--primary);">${price} MDL</strong>
            </div>
        `;
        document.getElementById('payAmount').textContent = price;
        window._pendingTickets = { type, price, count, packageId: pkg.id };
        openModal('paymentModal');
    } catch {
        showToast('Eroare la încărcarea pachetelor', 'error');
    }
}

async function processPayment(e) {
    e.preventDefault();
    if (!window._pendingTickets) return;
    const { count, packageId } = window._pendingTickets;

    try {
        const res = await apiFetch('/tickets/purchase', {
            method: 'POST',
            body: { package_id: packageId }
        });
        if (res.ok) {
            await loadCurrentUser(); // Refresh user data
            closeModal('paymentModal');
            showSuccess('Plată procesată! 🎉', `Ai achiziționat ${count} bilet${count > 1 ? 'e' : ''}. Sold curent: ${currentUser.tickets} bilete.`);
            showToast(`+${count} bilete adăugate în contul tău!`, 'success');
        } else {
            const err = await res.json();
            showToast(err.detail || 'Eroare la procesarea plății', 'error');
        }
    } catch {
        showToast('Eroare de conexiune', 'error');
    }
    window._pendingTickets = null;
}

// ============ BIDDING ============
function openBidModal(auctionId) {
    if (!currentUser) {
        showToast('Autentifică-te pentru a licita!', 'warning');
        showPage('login');
        return;
    }
    if (currentUser.tickets <= 0) {
        showToast('Nu ai bilete! Cumpără bilete pentru a participa.', 'warning');
        showPage('tickets');
        return;
    }
    const auction = auctions.find(a => a.id === auctionId);
    if (!auction) return;
    currentAuctionId = auctionId;
    const minBid = auction.currentPrice + 50;

    document.getElementById('bidInfo').innerHTML = `
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
            <span>Vehicul</span><strong>${auction.title}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;">
            <span>Preț curent</span><strong style="color:var(--primary);">€${auction.currentPrice.toLocaleString()}</strong>
        </div>
        <div style="display:flex;justify-content:space-between;">
            <span>Biletele tale</span><strong>${currentUser.tickets} bilete</strong>
        </div>
    `;
    document.getElementById('bidAmount').min = minBid;
    document.getElementById('bidAmount').value = minBid;
    document.getElementById('bidMinText').textContent = `Minim: €${minBid.toLocaleString()}`;

    document.getElementById('bidQuickAmounts').innerHTML = [100, 250, 500, 1000].map(add => `
        <button type="button" onclick="document.getElementById('bidAmount').value=${minBid + add}">+€${add}</button>
    `).join('');

    openModal('bidModal');
}

async function placeBid(e) {
    e.preventDefault();
    const amount = parseInt(document.getElementById('bidAmount').value);
    const auction = auctions.find(a => a.id === currentAuctionId);
    if (!auction) return;
    if (amount <= auction.currentPrice) {
        showToast('Oferta trebuie să fie mai mare decât prețul curent!', 'error');
        return;
    }

    try {
        const res = await apiFetch('/bids', {
            method: 'POST',
            body: { auction_id: currentAuctionId, amount }
        });
        if (res.ok) {
            const bid = await res.json();
            // Update local state
            auction.currentPrice = amount;
            auction.bids++;
            await loadCurrentUser(); // Refresh ticket count
            userBids.push({
                auctionId: auction.id, title: auction.title,
                amount, date: new Date().toLocaleString('ro-RO'), image: auction.image
            });
            closeModal('bidModal');
            showSuccess('Ofertă plasată! 🎯', `Ai licitat €${amount.toLocaleString()} pentru ${auction.title}`);
            showToast(`Oferta de €${amount.toLocaleString()} a fost plasată!`, 'success');
            if (document.getElementById('page-auction-detail').classList.contains('active')) {
                openAuction(currentAuctionId);
            }
        } else {
            const err = await res.json();
            showToast(err.detail || 'Eroare la plasarea ofertei', 'error');
        }
    } catch {
        showToast('Eroare de conexiune', 'error');
    }
}

// ============ PROFILE ============
function updateProfile() {
    if (!currentUser) { showPage('login'); return; }
    document.getElementById('profileAvatarLarge').textContent = currentUser.firstName[0].toUpperCase();
    document.getElementById('profileName').textContent = `${currentUser.firstName} ${currentUser.lastName}`;
    document.getElementById('profileEmail').textContent = currentUser.email;
    document.getElementById('profileTickets').textContent = currentUser.tickets;
    document.getElementById('profileBids').textContent = userBids.length;
    document.getElementById('profileWins').textContent = currentUser.wins || 0;

    const activityList = document.getElementById('activityList');
    let html = '';
    userBids.slice().reverse().forEach(bid => {
        html += `
            <div class="activity-item">
                <div class="activity-icon orange"><i class="fas fa-gavel"></i></div>
                <div class="activity-info">
                    <strong>Licitație: ${bid.title}</strong>
                    <span>Oferta: €${bid.amount.toLocaleString()}</span>
                </div>
                <span class="activity-time">${bid.date}</span>
            </div>
        `;
    });
    html += `
        <div class="activity-item">
            <div class="activity-icon green"><i class="fas fa-user-plus"></i></div>
            <div class="activity-info">
                <strong>Cont creat</strong>
                <span>Bine ai venit pe TURBOBID!</span>
            </div>
            <span class="activity-time">${currentUser.joinDate}</span>
        </div>
    `;
    activityList.innerHTML = html;
}

function renderMyBids() {
    if (!currentUser) { showPage('login'); return; }
    const content = document.getElementById('myBidsContent');
    if (userBids.length === 0) {
        content.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-gavel"></i>
                <h3>Nu ai participat la nicio licitație încă</h3>
                <p>Cumpără bilete și începe să licitezi!</p>
                <button class="btn btn-primary" onclick="showPage('auctions')">
                    <i class="fas fa-search"></i> Descoperă Licitații
                </button>
            </div>
        `;
    } else {
        content.innerHTML = `
            <div class="auction-grid">
                ${userBids.map(bid => {
                    const auction = auctions.find(a => a.id === bid.auctionId);
                    return `
                        <div class="auction-card" onclick="openAuction(${bid.auctionId})">
                            <div class="auction-card-image">
                                <img src="${bid.image}" alt="${bid.title}">
                                <div class="auction-card-timer">
                                    <i class="fas fa-gavel"></i> Oferta ta: €${bid.amount.toLocaleString()}
                                </div>
                            </div>
                            <div class="auction-card-body">
                                <h3 class="auction-card-title">${bid.title}</h3>
                                <div class="auction-card-footer">
                                    <div>
                                        <div class="auction-price-label">Preț curent</div>
                                        <div class="auction-price">€${auction ? auction.currentPrice.toLocaleString() : bid.amount.toLocaleString()}</div>
                                    </div>
                                    <div class="auction-bids">
                                        <span class="badge ${bid.amount >= (auction?.currentPrice || 0) ? 'badge-new' : 'badge-hot'}">
                                            ${bid.amount >= (auction?.currentPrice || 0) ? '🏆 Lider' : '⚠️ Depășit'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }
}

// ============ MODALS ============
function openModal(id) { document.getElementById(id).classList.add('show'); }
function closeModal(id) { document.getElementById(id).classList.remove('show'); }
function showSuccess(title, message) {
    document.getElementById('successTitle').textContent = title;
    document.getElementById('successMessage').textContent = message;
    openModal('successModal');
}
document.querySelectorAll('.modal-overlay').forEach(modal => {
    modal.addEventListener('click', e => {
        if (e.target === modal) closeModal(modal.id);
    });
});

// ============ TOAST NOTIFICATIONS ============
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', warning: 'fa-exclamation-triangle', info: 'fa-info-circle' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="fas ${icons[type]}"></i> ${message}`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(100px)'; setTimeout(() => toast.remove(), 300); }, 4000);
}

// ============ FAQ ============
function toggleFaq(el) {
    el.classList.toggle('open');
}

// ============ CARD NUMBER FORMAT ============
function formatCardNumber(input) {
    let v = input.value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    let matches = v.match(/\d{4,16}/g);
    let match = (matches && matches[0]) || '';
    let parts = [];
    for (let i = 0, len = match.length; i < len; i += 4) parts.push(match.substring(i, i + 4));
    input.value = parts.length ? parts.join(' ') : v;
}

function formatExpiry(input) {
    let v = input.value.replace(/\D/g, '');
    if (v.length >= 2) v = v.substring(0, 2) + '/' + v.substring(2);
    input.value = v;
}
