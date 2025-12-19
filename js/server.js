// ===================================
// UMP GAME - WebSocket Server (Node.js)
// Run with: node server.js
// ===================================

const WebSocket = require('ws');
const http = require('http');

const PORT = 8080;

// Create HTTP server
const server = http.createServer();

// Create WebSocket server
const wss = new WebSocket.Server({ server });

// Game state
const gameState = {
    servers: [],
    clients: new Map(), // ws -> { playerId, playerName, serverId }
    serverMessages: new Map() // serverId -> messages[]
};

// Generate unique ID
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

// Broadcast to all clients
function broadcastToAll(message) {
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(JSON.stringify(message));
        }
    });
}

// Broadcast to specific server
function broadcastToServer(serverId, message, excludeClient = null) {
    wss.clients.forEach(client => {
        const clientData = gameState.clients.get(client);
        if (client.readyState === WebSocket.OPEN && 
            clientData && 
            clientData.serverId === serverId &&
            client !== excludeClient) {
            client.send(JSON.stringify(message));
        }
    });
}

// Send to specific client
function sendToClient(ws, message) {
    if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
    }
}

// Handle new connection
wss.on('connection', (ws) => {
    console.log('🟢 New client connected');
    
    // Send welcome message
    sendToClient(ws, {
        type: 'welcome',
        message: 'Connected to UMP Game Server'
    });
    
    // Handle messages
    ws.on('message', (data) => {
        try {
            const message = JSON.parse(data);
            handleMessage(ws, message);
        } catch (error) {
            console.error('Error parsing message:', error);
            sendToClient(ws, {
                type: 'error',
                message: 'Invalid message format'
            });
        }
    });
    
    // Handle disconnection
    ws.on('close', () => {
        const clientData = gameState.clients.get(ws);
        
        if (clientData) {
            console.log(`🔴 Client disconnected: ${clientData.playerName}`);
            
            // Remove player from server
            if (clientData.serverId) {
                const server = gameState.servers.find(s => s.id === clientData.serverId);
                if (server) {
                    server.players = server.players.filter(p => p.id !== clientData.playerId);
                    server.currentPlayers = server.players.length;
                    
                    // Broadcast player left
                    broadcastToServer(clientData.serverId, {
                        type: 'playerLeft',
                        playerId: clientData.playerId,
                        playerName: clientData.playerName
                    });
                    
                    // Remove empty servers
                    if (server.currentPlayers === 0) {
                        gameState.servers = gameState.servers.filter(s => s.id !== server.id);
                        console.log(`🗑️ Removed empty server: ${server.serverName}`);
                    }
                    
                    // Broadcast updated server list
                    broadcastServerList();
                }
            }
            
            gameState.clients.delete(ws);
        }
    });
    
    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

// Handle incoming messages
function handleMessage(ws, message) {
    console.log('📨 Received:', message.type);
    
    switch (message.type) {
        case 'getServerList':
            handleGetServerList(ws);
            break;
            
        case 'createServer':
            handleCreateServer(ws, message);
            break;
            
        case 'joinServer':
            handleJoinServer(ws, message);
            break;
            
        case 'join':
            handleJoinServer(ws, message);
            break;
            
        case 'leave':
            handleLeave(ws, message);
            break;
            
        case 'chat':
            handleChat(ws, message);
            break;
            
        case 'endTurn':
            handleEndTurn(ws, message);
            break;
            
        case 'gameAction':
            handleGameAction(ws, message);
            break;
            
        case 'warDeclaration':
            handleWarDeclaration(ws, message);
            break;
            
        case 'truceProposal':
            handleTruceProposal(ws, message);
            break;
            
        case 'truceResponse':
            handleTruceResponse(ws, message);
            break;
            
        case 'tradeProposal':
            handleTradeProposal(ws, message);
            break;
            
        case 'allianceProposal':
            handleAllianceProposal(ws, message);
            break;
            
        default:
            console.log('Unknown message type:', message.type);
    }
}

// Get server list
function handleGetServerList(ws) {
    sendToClient(ws, {
        type: 'serverList',
        servers: gameState.servers
    });
}

// Broadcast server list to all
function broadcastServerList() {
    broadcastToAll({
        type: 'serverList',
        servers: gameState.servers
    });
}

// Create server
function handleCreateServer(ws, message) {
    const serverId = generateId();
    const hostId = generateId();
    
    const server = {
        id: serverId,
        hostId: hostId,
        serverName: message.serverData.serverName,
        hostName: message.serverData.hostName,
        description: message.serverData.description || '',
        maxPlayers: message.serverData.maxPlayers,
        currentPlayers: 0,
        gameSpeed: message.serverData.gameSpeed,
        hasPassword: message.serverData.hasPassword,
        password: message.serverData.password,
        rules: message.serverData.rules,
        winCondition: message.serverData.winCondition,
        turnLimit: message.serverData.turnLimit,
        customGoal: message.serverData.customGoal,
        startingMoney: message.serverData.startingMoney,
        startingMilitary: message.serverData.startingMilitary,
        resourceMultiplier: message.serverData.resourceMultiplier,
        mapSize: message.serverData.mapSize,
        aiPlayers: message.serverData.aiPlayers,
        spectators: message.serverData.spectators,
        createdAt: Date.now(),
        gameStarted: false,
        players: [],
        currentTurn: 1
    };
    
    gameState.servers.push(server);
    gameState.serverMessages.set(serverId, []);
    
    console.log(`✅ Server created: ${server.serverName} (ID: ${serverId})`);
    
    // Send confirmation to creator
    sendToClient(ws, {
        type: 'serverCreated',
        server: server
    });
    
    // Broadcast updated server list
    broadcastServerList();
}

// Join server
function handleJoinServer(ws, message) {
    const server = gameState.servers.find(s => s.id === message.serverId);
    
    if (!server) {
        sendToClient(ws, {
            type: 'error',
            message: 'Server not found'
        });
        return;
    }
    
    if (server.currentPlayers >= server.maxPlayers) {
        sendToClient(ws, {
            type: 'error',
            message: 'Server is full'
        });
        return;
    }
    
    if (server.hasPassword && server.password !== message.password) {
        sendToClient(ws, {
            type: 'error',
            message: 'Incorrect password'
        });
        return;
    }
    
    // Add player to server
    const player = {
        id: message.playerData.id,
        name: message.playerData.name,
        joinedAt: Date.now(),
        score: 0,
        money: server.startingMoney,
        military: server.startingMilitary,
        territories: [],
        online: true
    };
    
    server.players.push(player);
    server.currentPlayers = server.players.length;
    
    // Store client data
    gameState.clients.set(ws, {
        playerId: player.id,
        playerName: player.name,
        serverId: server.id
    });
    
    console.log(`✅ Player joined: ${player.name} → ${server.serverName}`);
    
    // Send welcome to joining player with full server and player data
    sendToClient(ws, {
        type: 'welcome',
        isHost: server.hostId === player.id,
        server: server,
        player: player,
        players: server.players
    });
    
    // Broadcast to other players in server
    broadcastToServer(server.id, {
        type: 'playerJoined',
        player: player,
        maxPlayers: server.maxPlayers
    }, ws);
    
    // Broadcast updated server list
    broadcastServerList();
}

// Leave server
function handleLeave(ws, message) {
    const clientData = gameState.clients.get(ws);
    
    if (!clientData) return;
    
    const server = gameState.servers.find(s => s.id === clientData.serverId);
    
    if (server) {
        server.players = server.players.filter(p => p.id !== clientData.playerId);
        server.currentPlayers = server.players.length;
        
        broadcastToServer(server.id, {
            type: 'playerLeft',
            playerId: clientData.playerId,
            playerName: clientData.playerName
        });
        
        // Remove empty servers
        if (server.currentPlayers === 0) {
            gameState.servers = gameState.servers.filter(s => s.id !== server.id);
            console.log(`🗑️ Removed empty server: ${server.serverName}`);
        }
        
        broadcastServerList();
    }
    
    gameState.clients.delete(ws);
}

// Handle chat
function handleChat(ws, message) {
    const clientData = gameState.clients.get(ws);
    
    if (!clientData) return;
    
    // Broadcast to all players in the same server (including sender)
    broadcastToServer(clientData.serverId, {
        type: 'chat',
        author: message.author,
        message: message.message,
        playerId: message.playerId,
        timestamp: Date.now()
    });
}

// Handle end turn
function handleEndTurn(ws, message) {
    const clientData = gameState.clients.get(ws);
    
    if (!clientData) return;
    
    const server = gameState.servers.find(s => s.id === clientData.serverId);
    
    if (server) {
        // Increment turn
        server.currentTurn++;
        
        // Broadcast turn update
        broadcastToServer(server.id, {
            type: 'turnUpdate',
            turn: server.currentTurn,
            currentPlayer: message.playerId
        });
    }
}

// Handle game action
function handleGameAction(ws, message) {
    const clientData = gameState.clients.get(ws);
    
    if (!clientData) return;
    
    // Broadcast action to all players in server
    broadcastToServer(clientData.serverId, {
        type: 'gameAction',
        action: message.action,
        data: message.data,
        playerId: message.playerId,
        playerName: clientData.playerName
    });
}

// Handle war declaration
function handleWarDeclaration(ws, message) {
    const clientData = gameState.clients.get(ws);
    
    if (!clientData) return;
    
    broadcastToServer(clientData.serverId, {
        type: 'warDeclaration',
        attackerId: message.attackerId,
        defenderId: message.defenderId,
        message: message.message
    });
}

// Handle truce proposal
function handleTruceProposal(ws, message) {
    const clientData = gameState.clients.get(ws);
    
    if (!clientData) return;
    
    broadcastToServer(clientData.serverId, {
        type: 'truceProposal',
        proposal: message.proposal,
        targetId: message.proposal.target
    });
}

// Handle truce response
function handleTruceResponse(ws, message) {
    const clientData = gameState.clients.get(ws);
    
    if (!clientData) return;
    
    broadcastToServer(clientData.serverId, {
        type: 'truceResponse',
        proposalId: message.proposalId,
        accepted: message.accepted,
        proposal: message.proposal
    });
}

// Handle trade proposal
function handleTradeProposal(ws, message) {
    const clientData = gameState.clients.get(ws);
    
    if (!clientData) return;
    
    broadcastToServer(clientData.serverId, {
        type: 'tradeProposal',
        proposal: message.proposal,
        targetId: message.targetId
    });
}

// Handle alliance proposal
function handleAllianceProposal(ws, message) {
    const clientData = gameState.clients.get(ws);
    
    if (!clientData) return;
    
    broadcastToServer(clientData.serverId, {
        type: 'allianceProposal',
        proposal: message.proposal,
        targetId: message.targetId
    });
}

// Start server
server.listen(PORT, () => {
    console.log('═══════════════════════════════════════════');
    console.log('🎮 UMP Game WebSocket Server');
    console.log('═══════════════════════════════════════════');
    console.log(`🌐 Server running on ws://localhost:${PORT}`);
    console.log('💡 Waiting for connections...');
    console.log('═══════════════════════════════════════════');
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    
    wss.clients.forEach(client => {
        client.close();
    });
    
    server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
    });
});

// Clean up empty servers every 5 minutes
setInterval(() => {
    const before = gameState.servers.length;
    gameState.servers = gameState.servers.filter(s => s.currentPlayers > 0);
    const after = gameState.servers.length;
    
    if (before !== after) {
        console.log(`🧹 Cleaned up ${before - after} empty servers`);
        broadcastServerList();
    }
}, 5 * 60 * 1000);