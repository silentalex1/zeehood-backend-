local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local RunService = game:GetService("RunService")

local PlaytimeStore = DataStoreService:GetDataStore("PlayerPlaytime")
local API_ENDPOINTS = {
	"https://zeehood-backend.onrender.com/api",
	"https://zeehoodd.xyz/api",
}

local UPDATE_INTERVAL = 10
local AUTOSAVE_INTERVAL = 60

local sessions = {}

local function formatTime(seconds)
	seconds = math.max(0, math.floor(seconds + 0.5))
	local days = math.floor(seconds / 86400)
	local hours = math.floor((seconds % 86400) / 3600)
	local minutes = math.floor((seconds % 3600) / 60)
	local secs = seconds % 60

	if days > 0 then
		return string.format("%dd %dh %dm", days, hours, minutes)
	elseif hours > 0 then
		return string.format("%dh %dm %ds", hours, minutes, secs)
	elseif minutes > 0 then
		return string.format("%dm %ds", minutes, secs)
	end
	return string.format("%ds", secs)
end

local function readStoredSeconds(data)
	if typeof(data) == "number" then
		return math.max(0, data)
	end
	if typeof(data) == "table" then
		if typeof(data.seconds) == "number" then
			return math.max(0, data.seconds)
		end
		if typeof(data.playtime_seconds) == "number" then
			return math.max(0, data.playtime_seconds)
		end
	end
	return 0
end

local function getLiveSeconds(player)
	local session = sessions[player]
	if not session then
		return 0
	end
	return session.baseSeconds + (os.clock() - session.startedAt)
end

local function snapshot(player)
	local live = math.floor(getLiveSeconds(player) + 0.5)
	local session = sessions[player]
	if session then
		session.baseSeconds = live
		session.startedAt = os.clock()
	end
	return live
end

local function entryFor(player, session, now, online)
	local seconds = math.floor((session.baseSeconds + (os.clock() - session.startedAt)) + 0.5)
	if session._finalSeconds then
		seconds = session._finalSeconds
	end
	return {
		username = player.Name,
		display_name = player.DisplayName,
		playtime_seconds = seconds,
		playtime_formatted = formatTime(seconds),
		session_seconds = math.max(0, now - session.joinUnix),
		last_seen = if online then now else 0,
		online = online == true,
		server_job_id = game.JobId,
	}
end

local function loadPlayer(player)
	if sessions[player] then
		return
	end

	local ok, data = pcall(function()
		return PlaytimeStore:GetAsync(tostring(player.UserId))
	end)

	sessions[player] = {
		baseSeconds = if ok then readStoredSeconds(data) else 0,
		startedAt = os.clock(),
		joinUnix = os.time(),
	}
end

local function savePlayer(player)
	if not sessions[player] then
		return 0
	end

	local seconds = snapshot(player)
	local userId = tostring(player.UserId)

	pcall(function()
		PlaytimeStore:UpdateAsync(userId, function(old)
			return math.max(readStoredSeconds(old), seconds)
		end)
	end)

	return seconds
end

local function postPayload(payload)
	if next(payload) == nil then
		return false
	end

	local body = HttpService:JSONEncode(payload)
	local anyOk = false

	for _, base in ipairs(API_ENDPOINTS) do
		local ok = pcall(function()
			HttpService:PostAsync(
				base .. "/playtime/update",
				body,
				Enum.HttpContentType.ApplicationJson,
				false
			)
		end)
		if ok then
			anyOk = true
		end
	end

	return anyOk
end

local function buildPayload()
	local payload = {}
	local count = 0
	local now = os.time()

	for player, session in pairs(sessions) do
		if player.Parent then
			payload[tostring(player.UserId)] = entryFor(player, session, now, true)
			count += 1
		end
	end

	return payload, count
end

local function sendPlaytimeUpdate()
	local payload, count = buildPayload()
	if count == 0 then
		return false
	end
	return postPayload(payload)
end

local function onPlayerAdded(player)
	task.spawn(function()
		loadPlayer(player)
		task.wait(1)
		if sessions[player] and player.Parent then
			local now = os.time()
			postPayload({
				[tostring(player.UserId)] = entryFor(player, sessions[player], now, true),
			})
		end
	end)
end

local function onPlayerRemoving(player)
	local session = sessions[player]
	if not session then
		return
	end

	local seconds = savePlayer(player)
	session._finalSeconds = seconds
	local now = os.time()
	local leavePayload = {
		[tostring(player.UserId)] = entryFor(player, session, now, false),
	}
	sessions[player] = nil
	task.spawn(function()
		postPayload(leavePayload)
	end)
end

Players.PlayerAdded:Connect(onPlayerAdded)
Players.PlayerRemoving:Connect(onPlayerRemoving)

for _, player in ipairs(Players:GetPlayers()) do
	onPlayerAdded(player)
end

game:BindToClose(function()
	local now = os.time()
	local payload = {}
	for player, session in pairs(sessions) do
		local seconds = savePlayer(player)
		session._finalSeconds = seconds
		payload[tostring(player.UserId)] = entryFor(player, session, now, false)
	end
	postPayload(payload)
	if not RunService:IsStudio() then
		task.wait(3)
	end
end)

task.spawn(function()
	while true do
		task.wait(UPDATE_INTERVAL)
		pcall(sendPlaytimeUpdate)
	end
end)

task.spawn(function()
	while true do
		task.wait(AUTOSAVE_INTERVAL)
		for player in pairs(sessions) do
			if player.Parent then
				savePlayer(player)
			end
		end
	end
end)
