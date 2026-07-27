const API_URL = "https://zeehood-backend.onrender.com/api";

if (!localStorage.getItem('adminToken')) {
    window.location.href = '/';
}

const sidebar = document.getElementById('sidebar');
const mobileOverlay = document.getElementById('mobileOverlay');
const openSidebarBtn = document.getElementById('openSidebarBtn');
const closeSidebarBtn = document.getElementById('closeSidebarBtn');

function toggleMobileSidebar() {
    sidebar.classList.toggle('-translate-x-full');
    mobileOverlay.classList.toggle('hidden');
}

openSidebarBtn.addEventListener('click', toggleMobileSidebar);
closeSidebarBtn.addEventListener('click', toggleMobileSidebar);
mobileOverlay.addEventListener('click', toggleMobileSidebar);

function showSection(sectionName) {
    document.querySelectorAll('.section').forEach(section => {
        section.classList.add('hidden');
    });
    
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    
    document.getElementById(`${sectionName}-section`).classList.remove('hidden');
    event.currentTarget.classList.add('active');
    
    if (window.innerWidth < 768 && !sidebar.classList.contains('-translate-x-full')) {
        toggleMobileSidebar();
    }
    
    if (sectionName === 'banned-users') {
        fetchBannedUsers();
    }
    if (sectionName === 'active-players') {
        fetchActivePlayers();
    }
}

function renderPlayersList(containerId, players) {
    const el = document.getElementById(containerId);
    if (!el) return;

    if (!players || players.length === 0) {
        el.innerHTML = `
            <div class="p-8 text-center flex flex-col items-center justify-center">
                <div class="w-12 h-12 bg-gray-800/50 rounded-full flex items-center justify-center mb-3">
                    <svg class="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                </div>
                <p class="text-sm text-gray-400 font-medium">No players online</p>
            </div>
        `;
        return;
    }

    el.innerHTML = players.map(p => `
        <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 hover:bg-gray-800/30 transition-colors gap-3">
            <div class="flex flex-col min-w-0">
                <span class="text-sm font-semibold text-gray-200 truncate">${p.display_name || p.username || 'Unknown'}</span>
                <span class="text-xs text-gray-500 mt-1">@${p.username || 'unknown'} · ID ${p.userId || '—'}</span>
            </div>
            <div class="flex flex-col sm:items-end gap-1 w-full sm:w-auto">
                <span class="text-sm font-semibold text-indigo-400">${p.playtime || '0s'}</span>
                <span class="text-xs text-gray-500">Session ${p.session_formatted || '0s'}</span>
            </div>
        </div>
    `).join('');
}

async function fetchActivePlayers() {
    try {
        const response = await fetch(`${API_URL}/active-players`);
        const data = await response.json();
        const players = data.players || [];
        const badge = document.getElementById('livePlayerBadge');
        if (badge) badge.textContent = `${players.length} online`;
        renderPlayersList('dashboardPlayersList', players);
        renderPlayersList('activePlayersList', players);
        const current = document.getElementById('currentPlayers');
        if (current) current.textContent = players.length;
    } catch (error) {
        console.error(error);
    }
}

async function fetchPlayerCount() {
    try {
        const response = await fetch(`${API_URL}/player-count`);
        const data = await response.json();
        
        document.getElementById('currentPlayers').textContent = data.current_players || 0;
        document.getElementById('maxPlayers').textContent = data.max_players || 0;
        document.getElementById('serverStatus').textContent = data.status || 'Unknown';
    } catch (error) {
        console.error(error);
    }
}

async function fetchGameInfo() {
    try {
        const response = await fetch(`${API_URL}/game-info`);
        const data = await response.json();
        
        document.getElementById('gameName').textContent = data.name || 'Unknown';
        document.getElementById('universeId').textContent = data.universeId || 'Unknown';
        document.getElementById('placeId').textContent = data.placeId || 'Unknown';
        document.getElementById('totalVisits').textContent = data.visits || 0;
        document.getElementById('totalFavorites').textContent = data.favorites || 0;
        document.getElementById('activeServers').textContent = data.playing || 0;
    } catch (error) {
        console.error(error);
    }
}

async function fetchBannedUsers() {
    const bannedUsersList = document.getElementById('bannedUsersList');
    bannedUsersList.innerHTML = `
        <div class="p-8 text-center">
            <div class="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p class="text-sm text-gray-500">Refreshing...</p>
        </div>
    `;

    try {
        const response = await fetch(`${API_URL}/recent-bans`);
        const data = await response.json();
        
        if (data.bans && data.bans.length > 0) {
            bannedUsersList.innerHTML = data.bans.map(ban => `
                <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 hover:bg-gray-800/30 transition-colors gap-4">
                    <div class="flex flex-col">
                        <span class="text-sm font-semibold text-gray-200">ID: ${ban.userId}</span>
                        <span class="text-xs text-gray-500 mt-1">Reason: ${ban.reason || 'No reason specified'}</span>
                    </div>
                    <button onclick="unbanSpecificUser('${ban.userId}')" class="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-green-400 border border-gray-700 hover:border-green-500/50 rounded-lg text-sm font-medium transition-all w-full sm:w-auto">
                        Revoke Ban
                    </button>
                </div>
            `).join('');
        } else {
            bannedUsersList.innerHTML = `
                <div class="p-8 text-center flex flex-col items-center justify-center">
                    <div class="w-12 h-12 bg-gray-800/50 rounded-full flex items-center justify-center mb-3">
                        <svg class="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    </div>
                    <p class="text-sm text-gray-400 font-medium">No banned users found</p>
                </div>
            `;
        }
    } catch (error) {
        console.error(error);
        bannedUsersList.innerHTML = `
            <div class="p-8 text-center">
                <p class="text-sm text-red-400 bg-red-500/10 border border-red-500/20 py-2 px-4 rounded-lg inline-block">Failed to load data. Check console.</p>
            </div>
        `;
    }
}

async function banUser() {
    const userIdInput = document.getElementById('banUserId');
    const userId = userIdInput.value.trim();
    if (!userId) return;

    try {
        const response = await fetch(`${API_URL}/ban`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roblox_user: userId })
        });
        
        if (response.ok) {
            userIdInput.value = '';
            alert('User successfully banned.');
        } else {
            alert('Failed to ban user.');
        }
    } catch (error) {
        console.error(error);
        alert('Network error while banning user.');
    }
}

async function unbanUser() {
    const userIdInput = document.getElementById('unbanUserId');
    const userId = userIdInput.value.trim();
    if (!userId) return;

    try {
        const response = await fetch(`${API_URL}/unban`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roblox_user: userId })
        });
        
        if (response.ok) {
            userIdInput.value = '';
            alert('User successfully unbanned.');
        } else {
            alert('Failed to unban user.');
        }
    } catch (error) {
        console.error(error);
        alert('Network error while unbanning user.');
    }
}

async function unbanSpecificUser(userId) {
    if (!confirm(`Revoke ban for user ID ${userId}?`)) return;

    try {
        const response = await fetch(`${API_URL}/unban`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roblox_user: userId })
        });
        
        if (response.ok) {
            fetchBannedUsers();
        } else {
            alert('Failed to unban user.');
        }
    } catch (error) {
        console.error(error);
        alert('Network error while unbanning user.');
    }
}

async function unbanAll() {
    if (!confirm('WARNING: This will unban all users. Proceed?')) return;

    try {
        const response = await fetch(`${API_URL}/unban-all`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        
        if (response.ok) {
            fetchBannedUsers();
            alert('All users have been unbanned.');
        } else {
            alert('Failed to unban all users.');
        }
    } catch (error) {
        console.error(error);
        alert('Network error while unbanning all users.');
    }
}

function logout() {
    localStorage.removeItem('adminToken');
    window.location.href = '/';
}

document.addEventListener('DOMContentLoaded', () => {
    fetchPlayerCount();
    fetchGameInfo();
    fetchActivePlayers();

    setInterval(fetchPlayerCount, 10000);
    setInterval(fetchGameInfo, 30000);
    setInterval(fetchActivePlayers, 5000);
});
