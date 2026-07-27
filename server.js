const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 5500;

app.use(cors({
    origin: ['https://zeehoodd.xyz', 'https://zeehood-backend.onrender.com', 'http://127.0.0.1:5500'],
    credentials: true
}));
app.use(express.json());
app.use(express.static(__dirname));
app.use(express.static(path.join(__dirname, 'admin panel')));
app.use(express.static(path.join(__dirname, 'backend api')));
app.use(express.static(path.join(__dirname, 'forgot password')));

const ACCOUNTS_FILE = path.join(__dirname, 'accounts.json');
const BANS_FILE = path.join(__dirname, 'bans.json');
const PLAYTIME_FILE = path.join(__dirname, 'playtime.json');
const STALE_SECONDS = 45;

function loadAccounts() {
    try {
        if (fs.existsSync(ACCOUNTS_FILE)) {
            const data = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
            if (data.trim()) {
                return JSON.parse(data);
            }
        }
    } catch (error) {
        console.error('Error loading accounts:', error);
    }
    return {};
}

function saveAccounts(accounts) {
    try {
        fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(accounts, null, 2));
    } catch (error) {
        console.error('Error saving accounts:', error);
    }
}

function loadBans() {
    try {
        if (fs.existsSync(BANS_FILE)) {
            const data = fs.readFileSync(BANS_FILE, 'utf8');
            if (data.trim()) {
                return JSON.parse(data);
            }
        }
    } catch (error) {
        console.error('Error loading bans:', error);
    }
    return { bans: [] };
}

function saveBans(bans) {
    try {
        fs.writeFileSync(BANS_FILE, JSON.stringify(bans, null, 2));
    } catch (error) {
        console.error('Error saving bans:', error);
    }
}

function loadPlaytime() {
    try {
        if (fs.existsSync(PLAYTIME_FILE)) {
            const data = fs.readFileSync(PLAYTIME_FILE, 'utf8');
            if (data.trim()) {
                return JSON.parse(data);
            }
        }
    } catch (error) {
        console.error('Error loading playtime:', error);
    }
    return {};
}

function savePlaytime(data) {
    try {
        fs.writeFileSync(PLAYTIME_FILE, JSON.stringify(data, null, 2));
    } catch (error) {
        console.error('Error saving playtime:', error);
    }
}

function formatTime(seconds) {
    seconds = Math.max(0, Math.floor(Number(seconds) || 0));
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m ${secs}s`;
    if (minutes > 0) return `${minutes}m ${secs}s`;
    return `${secs}s`;
}

function getActivePlayers(now = Math.floor(Date.now() / 1000)) {
    return Object.entries(playtimeData)
        .filter(([, p]) => p && p.online !== false && (now - (Number(p.last_seen) || 0)) <= STALE_SECONDS)
        .map(([userId, p]) => ({
            userId,
            username: p.username,
            display_name: p.display_name || p.username,
            playtime: p.playtime_formatted || formatTime(p.playtime_seconds),
            playtime_seconds: p.playtime_seconds || 0,
            session_seconds: p.session_seconds || 0,
            session_formatted: formatTime(p.session_seconds || 0),
            last_seen: p.last_seen,
            online: true
        }))
        .sort((a, b) => (b.playtime_seconds || 0) - (a.playtime_seconds || 0));
}

function refreshActivePlayers() {
    activePlayers = getActivePlayers();
    playerCountData = {
        ...playerCountData,
        current_players: activePlayers.length,
        status: activePlayers.length > 0 ? 'Online' : playerCountData.status
    };
    return activePlayers;
}

let playerCountData = {
    current_players: 0,
    max_players: 50,
    status: 'Online'
};

let gameInfoData = {
    name: 'Zee Hood',
    universeId: '123456789',
    placeId: '987654321',
    visits: 0,
    favorites: 0,
    playing: 0
};

let playtimeData = loadPlaytime();
let activePlayers = refreshActivePlayers();
let playtimeSaveTimer = null;

function schedulePlaytimeSave() {
    if (playtimeSaveTimer) return;
    playtimeSaveTimer = setTimeout(() => {
        playtimeSaveTimer = null;
        savePlaytime(playtimeData);
    }, 2000);
}

app.post('/api/create-account', (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    const accounts = loadAccounts();
    
    if (accounts[username]) {
        return res.status(400).json({ error: 'Username already exists' });
    }
    
    accounts[username] = { password };
    saveAccounts(accounts);
    
    res.json({ success: true, message: 'Account created successfully' });
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    
    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password are required' });
    }
    
    const accounts = loadAccounts();
    
    if (!accounts[username] || accounts[username].password !== password) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    res.json({ success: true, message: 'Login successful' });
});

app.post('/api/ban', (req, res) => {
    const { roblox_user } = req.body;
    
    if (!roblox_user) {
        return res.status(400).json({ error: 'Roblox user ID is required' });
    }
    
    const bans = loadBans();
    
    if (bans.bans.find(b => b.userId === roblox_user || String(b.userId) === String(roblox_user))) {
        return res.status(400).json({ error: 'User is already banned' });
    }
    
    bans.bans.push({ userId: String(roblox_user), reason: 'Banned via admin panel', timestamp: Date.now() });
    saveBans(bans);
    
    res.json({ success: true, message: 'User banned successfully' });
});

app.post('/api/unban', (req, res) => {
    const { roblox_user } = req.body;
    
    if (!roblox_user) {
        return res.status(400).json({ error: 'Roblox user ID is required' });
    }
    
    const bans = loadBans();
    const originalLength = bans.bans.length;
    bans.bans = bans.bans.filter(b => String(b.userId) !== String(roblox_user));
    
    if (bans.bans.length === originalLength) {
        return res.status(400).json({ error: 'User is not banned' });
    }
    
    saveBans(bans);
    
    res.json({ success: true, message: 'User unbanned successfully' });
});

app.post('/api/unban-all', (req, res) => {
    const bans = loadBans();
    const count = bans.bans.length;
    bans.bans = [];
    saveBans(bans);
    
    res.json({ success: true, message: `Unbanned ${count} users successfully` });
});

app.get('/api/player-count', (req, res) => {
    refreshActivePlayers();
    res.json(playerCountData);
});

app.get('/api/game-info', (req, res) => {
    res.json(gameInfoData);
});

app.get('/api/recent-bans', (req, res) => {
    const bans = loadBans();
    res.json({ bans: bans.bans.slice().reverse() });
});

app.get('/api/status', (req, res) => {
    res.json({ enabled: true });
});

app.get('/api', (req, res) => {
    res.sendFile(path.join(__dirname, 'backend api', 'api.html'));
});

app.get('/forgot-password', (req, res) => {
    res.sendFile(path.join(__dirname, 'forgot password', 'forgot.html'));
});

app.post('/api/reset-password', (req, res) => {
    const { username, twofa, newPassword } = req.body;
    
    if (!username || !twofa || !newPassword) {
        return res.status(400).json({ error: 'All fields are required' });
    }
    
    const accounts = loadAccounts();
    
    if (!accounts[username]) {
        return res.status(400).json({ error: 'User not found' });
    }
    
    accounts[username].password = newPassword;
    saveAccounts(accounts);
    
    res.json({ success: true, message: 'Password reset successfully' });
});

app.post('/api/playtime/update', (req, res) => {
    const data = req.body;
    if (data && typeof data === 'object' && !Array.isArray(data)) {
        const now = Math.floor(Date.now() / 1000);
        for (const [userId, entry] of Object.entries(data)) {
            if (!entry || typeof entry !== 'object') continue;
            const incoming = Number(entry.playtime_seconds) || 0;
            const existing = playtimeData[userId];
            const existingSeconds = existing ? (Number(existing.playtime_seconds) || 0) : 0;
            const mergedSeconds = Math.max(incoming, existingSeconds);
            const isOnline = entry.online !== false && (Number(entry.last_seen) || 0) > 0;

            playtimeData[userId] = {
                ...existing,
                username: entry.username || existing?.username,
                display_name: entry.display_name || existing?.display_name || entry.username,
                playtime_seconds: mergedSeconds,
                playtime_formatted: entry.playtime_formatted || formatTime(mergedSeconds),
                session_seconds: isOnline ? (Number(entry.session_seconds) || 0) : 0,
                last_seen: isOnline ? (entry.last_seen || now) : 0,
                online: isOnline,
                server_job_id: entry.server_job_id || existing?.server_job_id
            };
        }
        refreshActivePlayers();
        schedulePlaytimeSave();
    }
    res.json({ status: 'success', players: activePlayers.length });
});

app.get('/api/active-players', (req, res) => {
    res.json({ players: refreshActivePlayers() });
});

app.get('/api/playtime/all', (req, res) => {
    const players = Object.entries(playtimeData)
        .map(([userId, p]) => ({
            userId,
            username: p.username,
            display_name: p.display_name || p.username,
            playtime: p.playtime_formatted || formatTime(p.playtime_seconds),
            playtime_seconds: p.playtime_seconds || 0,
            online: p.online !== false && (Math.floor(Date.now() / 1000) - (Number(p.last_seen) || 0)) <= STALE_SECONDS
        }))
        .sort((a, b) => (b.playtime_seconds || 0) - (a.playtime_seconds || 0));
    res.json({ players });
});

app.post('/api/playtime', (req, res) => {
    const { roblox_username, roblox_user } = req.body || {};
    const now = Math.floor(Date.now() / 1000);
    for (const [userId, data] of Object.entries(playtimeData)) {
        const nameMatch = roblox_username && data.username && data.username.toLowerCase() === String(roblox_username).toLowerCase();
        const idMatch = roblox_user && String(userId) === String(roblox_user);
        if (nameMatch || idMatch) {
            const active = data.online !== false && (now - (Number(data.last_seen) || 0)) <= STALE_SECONDS;
            return res.json({
                playtime: data.playtime_formatted || formatTime(data.playtime_seconds),
                seconds: data.playtime_seconds,
                session_seconds: active ? (data.session_seconds || 0) : 0,
                active,
                userId
            });
        }
    }
    res.json({ playtime: null, active: false });
});

app.post('/api/player-count/update', (req, res) => {
    const { universe_id, current_players, max_players, status } = req.body;
    playerCountData = {
        current_players: current_players ?? playerCountData.current_players,
        max_players: max_players || playerCountData.max_players,
        status: status || playerCountData.status
    };
    res.json({ status: 'success' });
});

app.post('/api/roblox/events', (req, res) => {
    const { Game, Server } = req.body;
    
    if (Game) {
        gameInfoData = {
            name: Game.Name || gameInfoData.name,
            universeId: Game.UniverseId || gameInfoData.universeId,
            placeId: Game.RootPlaceId || gameInfoData.placeId,
            visits: Game.Visits || gameInfoData.visits,
            favorites: Game.Favorites || gameInfoData.favorites,
            playing: Game.Playing || gameInfoData.playing
        };
    }
    
    if (Server) {
        playerCountData = {
            current_players: Server.Players ?? playerCountData.current_players,
            max_players: Server.MaxPlayers || playerCountData.max_players,
            status: 'Online'
        };
    }
    
    const bans = loadBans();
    const response = {
        Bans: bans.bans.map(b => ({ UserId: b.userId, Reason: b.reason })),
        Unbans: []
    };
    
    res.json(response);
});

app.get('/adminpanel', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin panel', 'adminpanel.html'));
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on http://127.0.0.1:${PORT}`);
});
