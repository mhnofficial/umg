/* ===================================
   GAME-STATE.JS - Central Game State
   All game data stored here
   =================================== */

const gameState = {
    // Game info
    day: 1,
    mode: 'solo', // 'solo' or 'multiplayer'
    
    // Player data
    player: {
        name: '',
        description: '',
        territoryId: null,
        territories: 1,
        population: 10000,
        money: 5000,
        income: 500,
        military: 20,
        
        // Upgrades (1-5 levels)
        upgrades: {
            government: 1,
            agriculture: 1,
            military: 1,
            landQuality: 1,
            materials: 1,
            income: 1
        },
        
        // Collections
        inventions: [],
        structures: [],
        allies: [],
        wars: [],
        trades: [],
        
        // Diplomatic relations (-100 to 100)
        relations: {}
    },
    
    // AI nations
    aiNations: [],
    
    // Map
    map: [],
    
    // Events
    eventLog: [],
    
    // Tasks
    tasks: [],
    
    // Chat history
    chatHistory: {}
};

// ===================================
// SAVE / LOAD FUNCTIONS
// ===================================

async function saveGame() {
    try {
        const saveData = {
            ...gameState,
            savedAt: Date.now()
        };
        
        await window.storage.set('ump-solo-save', JSON.stringify(saveData));
        console.log('Game saved successfully');
        return true;
    } catch (error) {
        console.error('Error saving game:', error);
        // Fallback to localStorage
        localStorage.setItem('ump-solo-save', JSON.stringify(gameState));
        return false;
    }
}

async function loadGame() {
    try {
        const result = await window.storage.get('ump-solo-save');
        if (result && result.value) {
            const saveData = JSON.parse(result.value);
            Object.assign(gameState, saveData);
            console.log('Game loaded successfully');
            return true;
        }
    } catch (error) {
        console.error('Error loading game:', error);
        // Fallback to localStorage
        const localSave = localStorage.getItem('ump-solo-save');
        if (localSave) {
            Object.assign(gameState, JSON.parse(localSave));
            return true;
        }
    }
    return false;
}

async function deleteSave() {
    try {
        await window.storage.delete('ump-solo-save');
        localStorage.removeItem('ump-solo-save');
        console.log('Save deleted');
        return true;
    } catch (error) {
        console.error('Error deleting save:', error);
        return false;
    }
}

// ===================================
// GAME STATE HELPERS
// ===================================

function getAINation(nationId) {
    return gameState.aiNations.find(n => n.id === nationId);
}

function isAllied(nationId) {
    return gameState.player.allies.includes(nationId);
}

function isAtWar(nationId) {
    return gameState.player.wars.includes(nationId);
}

function getRelation(nationId) {
    return gameState.player.relations[nationId] || 0;
}

function setRelation(nationId, value) {
    gameState.player.relations[nationId] = Math.max(-100, Math.min(100, value));
}

function modifyRelation(nationId, change) {
    const current = getRelation(nationId);
    setRelation(nationId, current + change);
}

// ===================================
// PLAYER ACTIONS
// ===================================

function addMoney(amount) {
    gameState.player.money += amount;
    if (gameState.player.money < 0) gameState.player.money = 0;
}

function addPopulation(amount) {
    gameState.player.population += amount;
    if (gameState.player.population < 0) gameState.player.population = 0;
}

function addInvention(invention) {
    gameState.player.inventions.push(invention);
}

function addStructure(structureName) {
    gameState.player.structures.push(structureName);
}

function upgradeSystem(systemName) {
    if (gameState.player.upgrades[systemName] < 5) {
        gameState.player.upgrades[systemName]++;
        return true;
    }
    return false;
}

// ===================================
// DIPLOMATIC ACTIONS
// ===================================

function formAlliance(nationId) {
    if (!gameState.player.allies.includes(nationId)) {
        gameState.player.allies.push(nationId);
        
        // Remove from wars if applicable
        const warIndex = gameState.player.wars.indexOf(nationId);
        if (warIndex > -1) {
            gameState.player.wars.splice(warIndex, 1);
        }
        
        // Improve relations
        setRelation(nationId, 80);
        
        return true;
    }
    return false;
}

function declareWarOn(nationId) {
    if (!gameState.player.wars.includes(nationId)) {
        gameState.player.wars.push(nationId);
        
        // Remove from allies if applicable
        const allyIndex = gameState.player.allies.indexOf(nationId);
        if (allyIndex > -1) {
            gameState.player.allies.splice(allyIndex, 1);
        }
        
        // Worsen relations
        setRelation(nationId, -80);
        
        return true;
    }
    return false;
}

function makePeace(nationId) {
    const warIndex = gameState.player.wars.indexOf(nationId);
    if (warIndex > -1) {
        gameState.player.wars.splice(warIndex, 1);
        
        // Improve relations slightly
        modifyRelation(nationId, 30);
        
        return true;
    }
    return false;
}

function breakAlliance(nationId) {
    const allyIndex = gameState.player.allies.indexOf(nationId);
    if (allyIndex > -1) {
        gameState.player.allies.splice(allyIndex, 1);
        
        // Worsen relations
        modifyRelation(nationId, -50);
        
        return true;
    }
    return false;
}

// ===================================
// EXPORTS (for other files to use)
// ===================================

// Make gameState accessible globally
window.gameState = gameState;

// Export functions
window.saveGame = saveGame;
window.loadGame = loadGame;
window.deleteSave = deleteSave;
window.getAINation = getAINation;
window.isAllied = isAllied;
window.isAtWar = isAtWar;
window.getRelation = getRelation;
window.setRelation = setRelation;
window.modifyRelation = modifyRelation;
window.addMoney = addMoney;
window.addPopulation = addPopulation;
window.addInvention = addInvention;
window.addStructure = addStructure;
window.upgradeSystem = upgradeSystem;
window.formAlliance = formAlliance;
window.declareWarOn = declareWarOn;
window.makePeace = makePeace;
window.breakAlliance = breakAlliance;