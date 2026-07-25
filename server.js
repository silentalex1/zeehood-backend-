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

let playtimeData = {};
let activePlayers = [];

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
    
    if (bans.bans.find(b => b.userId === roblox_user)) {
        return res.status(400).json({ error: 'User is already banned' });
    }
    
    bans.bans.push({ userId: roblox_user, reason: 'Banned via admin panel', timestamp: Date.now() });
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
    bans.bans = bans.bans.filter(b => b.userId !== roblox_user);
    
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
    res.json(playerCountData);
});

app.get('/api/game-info', (req, res) => {
    res.json(gameInfoData);
});

app.get('/api/recent-bans', (req, res) => {
    const bans = loadBans();
    res.json({ bans: bans.bans.slice(-10) });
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
    if (data) {
        playtimeData = { ...playtimeData, ...data };
        activePlayers = Object.values(data).map(p => ({
            username: p.username,
            playtime: p.playtime_formatted
        }));
    }
    res.json({ status: 'success' });
});

app.get('/api/active-players', (req, res) => {
    res.json({ players: activePlayers });
});

app.post('/api/playtime', (req, res) => {
    const { roblox_username } = req.body;
    if (roblox_username) {
        for (const [userId, data] of Object.entries(playtimeData)) {
            if (data.username === roblox_username) {
                return res.json({
                    playtime: data.playtime_formatted,
                    seconds: data.playtime_seconds,
                    active: true
                });
            }
        }
    }
    res.json({ playtime: null, active: false });
});

app.post('/api/player-count/update', (req, res) => {
    const { universe_id, current_players, max_players, status } = req.body;
    playerCountData = {
        current_players: current_players || playerCountData.current_players,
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
            current_players: Server.Players || playerCountData.current_players,
            max_players: playerCountData.max_players,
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
