/* ===================================
   SOLO-PLAY.JS - Complete Functional Game
   =================================== */

// Audio elements
const bgMusic = document.getElementById('bgMusic');
const clickSound = document.getElementById('clickSound');
const hoverSound = document.getElementById('hoverSound');
const warSound = document.getElementById('warSound');
const upgradeSound = document.getElementById('upgradeSound');
const taskCompleteSound = document.getElementById('taskCompleteSound');
const notificationSound = document.getElementById('notificationSound');

// Game phases
const setupPhase = document.getElementById('setupPhase');
const gamePhase = document.getElementById('gamePhase');

// Map state
let mapData = null;
let mapZoom = 0.3; // Start zoomed out to see whole world
let mapOffsetX = 0;
let mapOffsetY = 0;
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let selectedTerritoryId = null;
let hoveredTerritoryId = null;

// Canvas elements
const fullscreenCanvas = document.getElementById('fullscreenMapCanvas');
const fullscreenCtx = fullscreenCanvas.getContext('2d');
const minimapCanvas = document.getElementById('minimapCanvas');
const minimapCtx = minimapCanvas.getContext('2d');

// ===================================
// INITIALIZATION
// ===================================
window.addEventListener('DOMContentLoaded', () => {
    console.log('🎮 Starting game initialization...');
    initializeSetup();
    addSoundEffects();
    
    setTimeout(() => {
        if (bgMusic) {
            bgMusic.volume = 0.3;
            bgMusic.play().catch(e => console.log('Music autoplay blocked'));
        }
    }, 500);
});

function initializeSetup() {
    console.log('🗺️ Generating world...');
    
    try {
        // Generate massive world
        mapData = generateWorldMap('medium');
        console.log('✅ World generated!');
        
        setupFullscreenCanvas();
        showInstructionsSequentially();
        setupMapControls();
        renderFullscreenMap();
        renderMinimap();
        
        console.log('✅ Game ready!');
    } catch (error) {
        console.error('❌ Initialization failed:', error);
        alert('Failed to generate world. Check console.');
    }
}

// ===================================
// CANVAS SETUP
// ===================================
function setupFullscreenCanvas() {
    fullscreenCanvas.width = mapData.width;
    fullscreenCanvas.height = mapData.height;
    centerMap();
}

function centerMap() {
    const container = document.querySelector('.fullscreen-map-container');
    mapOffsetX = (container.clientWidth - mapData.width * mapZoom) / 2;
    mapOffsetY = (container.clientHeight - mapData.height * mapZoom) / 2;
    updateCanvasTransform();
}

function updateCanvasTransform() {
    fullscreenCanvas.style.transform = `translate(-50%, -50%) translate(${mapOffsetX}px, ${mapOffsetY}px) scale(${mapZoom})`;
}

// ===================================
// INSTRUCTIONS
// ===================================
function showInstructionsSequentially() {
    const instructions = [
        document.getElementById('instruction1'),
        document.getElementById('instruction2'),
        document.getElementById('instruction3')
    ];
    
    instructions.forEach((instruction, index) => {
        setTimeout(() => {
            if (instruction) instruction.classList.add('visible');
        }, index * 1500);
    });
}

function completeInstruction(number) {
    const instruction = document.getElementById(`instruction${number}`);
    if (instruction) instruction.classList.add('completed');
}

// ===================================
// MAP CONTROLS
// ===================================
function setupMapControls() {
    fullscreenCanvas.addEventListener('wheel', handleWheel);
    fullscreenCanvas.addEventListener('mousedown', handleMouseDown);
    fullscreenCanvas.addEventListener('mousemove', handleMouseMove);
    fullscreenCanvas.addEventListener('mouseup', handleMouseUp);
    fullscreenCanvas.addEventListener('mouseleave', handleMouseUp);
    fullscreenCanvas.addEventListener('click', handleClick);
    fullscreenCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

function handleWheel(e) {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    const newZoom = Math.max(0.2, Math.min(3, mapZoom + delta));
    
    if (newZoom !== mapZoom) {
        const rect = fullscreenCanvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        
        const zoomFactor = newZoom / mapZoom;
        mapOffsetX = mouseX - (mouseX - mapOffsetX) * zoomFactor;
        mapOffsetY = mouseY - (mouseY - mapOffsetY) * zoomFactor;
        
        mapZoom = newZoom;
        constrainMap();
        updateCanvasTransform();
        updateZoomDisplay();
        completeInstruction(1);
        renderMinimap();
    }
}

function handleMouseDown(e) {
    if (e.button === 0) {
        isDragging = true;
        dragStartX = e.clientX - mapOffsetX;
        dragStartY = e.clientY - mapOffsetY;
        fullscreenCanvas.style.cursor = 'grabbing';
    }
}

function handleMouseMove(e) {
    updateTooltip(e);
    
    if (isDragging) {
        mapOffsetX = e.clientX - dragStartX;
        mapOffsetY = e.clientY - dragStartY;
        constrainMap();
        updateCanvasTransform();
        completeInstruction(2);
        renderMinimap();
    }
}

function handleMouseUp() {
    if (isDragging) {
        isDragging = false;
        fullscreenCanvas.style.cursor = 'grab';
    }
}

function handleClick(e) {
    if (isDragging) return;
    
    const rect = fullscreenCanvas.getBoundingClientRect();
    const clickX = (e.clientX - rect.left - mapOffsetX) / mapZoom;
    const clickY = (e.clientY - rect.top - mapOffsetY) / mapZoom;
    
    const clickedTerritory = findTerritoryAtPosition(clickX, clickY);
    
    if (clickedTerritory && clickedTerritory.size === 'small' && !clickedTerritory.claimed) {
        selectTerritory(clickedTerritory);
        completeInstruction(3);
    }
}

function constrainMap() {
    const container = document.querySelector('.fullscreen-map-container');
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    const scaledWidth = mapData.width * mapZoom;
    const scaledHeight = mapData.height * mapZoom;
    
    const minX = containerWidth - scaledWidth;
    const maxX = 0;
    
    if (scaledWidth > containerWidth) {
        mapOffsetX = Math.max(minX, Math.min(maxX, mapOffsetX));
    } else {
        mapOffsetX = (containerWidth - scaledWidth) / 2;
    }
    
    const minY = containerHeight - scaledHeight;
    const maxY = 0;
    
    if (scaledHeight > containerHeight) {
        mapOffsetY = Math.max(minY, Math.min(maxY, mapOffsetY));
    } else {
        mapOffsetY = (containerHeight - scaledHeight) / 2;
    }
}

window.zoomIn = function() {
    mapZoom = Math.min(3, mapZoom * 1.2);
    constrainMap();
    updateCanvasTransform();
    updateZoomDisplay();
    renderMinimap();
}

window.zoomOut = function() {
    mapZoom = Math.max(0.2, mapZoom / 1.2);
    constrainMap();
    updateCanvasTransform();
    updateZoomDisplay();
    renderMinimap();
}

function updateZoomDisplay() {
    const display = document.getElementById('zoomDisplay');
    if (display) display.textContent = Math.round(mapZoom * 100) + '%';
}

// ===================================
// TERRITORY FINDING
// ===================================
function findTerritoryAtPosition(x, y) {
    for (const territory of mapData.territories) {
        if (territory.size !== 'small' || territory.claimed) continue;
        
        for (const cellId of territory.cells) {
            const cell = mapData.cells[cellId];
            if (!cell) continue;
            
            const dist = Math.hypot(cell.x - x, cell.y - y);
            if (dist < 30 / mapZoom) {
                return territory;
            }
        }
    }
    return null;
}

function updateTooltip(e) {
    const rect = fullscreenCanvas.getBoundingClientRect();
    const mouseX = (e.clientX - rect.left - mapOffsetX) / mapZoom;
    const mouseY = (e.clientY - rect.top - mapOffsetY) / mapZoom;
    
    const territory = findTerritoryAtPosition(mouseX, mouseY);
    const tooltip = document.getElementById('territoryTooltip');
    
    if (territory && !tooltip.classList.contains('visible')) {
        hoveredTerritoryId = territory.id;
        tooltip.classList.add('visible');
        tooltip.style.left = e.clientX + 20 + 'px';
        tooltip.style.top = e.clientY + 20 + 'px';
        
        document.getElementById('tooltipTitle').textContent = territory.id.replace('country_', 'Country #');
        document.getElementById('tooltipTerrain').textContent = `Terrain: ${capitalize(territory.terrain)}`;
        document.getElementById('tooltipSize').textContent = `Size: ${capitalize(territory.size)}`;
        document.getElementById('tooltipInfo').textContent = 'Click to select';
        
        renderFullscreenMap();
    } else if (!territory && tooltip.classList.contains('visible')) {
        hoveredTerritoryId = null;
        tooltip.classList.remove('visible');
        renderFullscreenMap();
    }
    
    if (tooltip.classList.contains('visible')) {
        tooltip.style.left = e.clientX + 20 + 'px';
        tooltip.style.top = e.clientY + 20 + 'px';
    }
}

// ===================================
// TERRITORY SELECTION
// ===================================
function selectTerritory(territory) {
    selectedTerritoryId = territory.id;
    
    if (clickSound) {
        clickSound.currentTime = 0;
        clickSound.play();
    }
    
    renderFullscreenMap();
    document.getElementById('setupCompleteOverlay').classList.add('active');
}

// ===================================
// MAP RENDERING
// ===================================
function renderFullscreenMap() {
    if (!mapData || !mapData.cells) return;
    
    fullscreenCtx.fillStyle = '#0f1e2e';
    fullscreenCtx.fillRect(0, 0, fullscreenCanvas.width, fullscreenCanvas.height);
    
    // Draw terrain
    mapData.cells.forEach(cell => {
        const terrainInfo = TERRAIN_TYPES[cell.terrain];
        if (!terrainInfo) return;
        
        const variation = (cell.id % 20 - 10) / 100;
        const r = parseInt(terrainInfo.color.substr(1, 2), 16);
        const g = parseInt(terrainInfo.color.substr(3, 2), 16);
        const b = parseInt(terrainInfo.color.substr(5, 2), 16);
        
        fullscreenCtx.fillStyle = `rgb(${Math.max(0, Math.min(255, r + variation * 30))}, ${Math.max(0, Math.min(255, g + variation * 30))}, ${Math.max(0, Math.min(255, b + variation * 30))})`;
        
        fullscreenCtx.beginPath();
        cell.polygon.forEach((point, i) => {
            if (i === 0) fullscreenCtx.moveTo(point[0], point[1]);
            else fullscreenCtx.lineTo(point[0], point[1]);
        });
        fullscreenCtx.closePath();
        fullscreenCtx.fill();
        
        if (cell.elevation >= 0.25) {
            fullscreenCtx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
            fullscreenCtx.lineWidth = 0.3;
            fullscreenCtx.stroke();
        }
    });
    
    // Draw coastlines
    fullscreenCtx.strokeStyle = '#1a3a52';
    fullscreenCtx.lineWidth = 2;
    mapData.cells.forEach(cell => {
        if (cell.isCoast) {
            fullscreenCtx.beginPath();
            cell.polygon.forEach((point, i) => {
                if (i === 0) fullscreenCtx.moveTo(point[0], point[1]);
                else fullscreenCtx.lineTo(point[0], point[1]);
            });
            fullscreenCtx.closePath();
            fullscreenCtx.stroke();
        }
    });
    
    // Draw rivers
    fullscreenCtx.strokeStyle = '#4a9fc4';
    fullscreenCtx.lineWidth = 2.5;
    fullscreenCtx.lineCap = 'round';
    fullscreenCtx.lineJoin = 'round';
    
    mapData.rivers.forEach(river => {
        fullscreenCtx.beginPath();
        river.forEach((cellId, i) => {
            const cell = mapData.cells[cellId];
            if (!cell) return;
            if (i === 0) fullscreenCtx.moveTo(cell.x, cell.y);
            else fullscreenCtx.lineTo(cell.x, cell.y);
        });
        fullscreenCtx.stroke();
    });
    
    // Highlight selectable countries
    const countryColors = ['#2ecc71', '#3498db', '#e74c3c', '#f39c12', '#9b59b6'];
    
    mapData.territories.forEach((territory, index) => {
        if (territory.size === 'small' && !territory.claimed) {
            const isHovered = territory.id === hoveredTerritoryId;
            const isSelected = territory.id === selectedTerritoryId;
            const color = isSelected ? '#f1c40f' : isHovered ? '#2ecc71' : countryColors[index % countryColors.length];
            
            fullscreenCtx.strokeStyle = color;
            fullscreenCtx.lineWidth = isSelected ? 4 : isHovered ? 3 : 2;
            
            territory.cells.forEach(cellId => {
                const cell = mapData.cells[cellId];
                if (!cell || !cell.polygon) return;
                
                const isBorder = cell.neighbors.some(nId => {
                    const neighbor = mapData.cells[nId];
                    return neighbor && !territory.cells.includes(neighbor.id);
                });
                
                if (isBorder) {
                    fullscreenCtx.beginPath();
                    cell.polygon.forEach((point, i) => {
                        if (i === 0) fullscreenCtx.moveTo(point[0], point[1]);
                        else fullscreenCtx.lineTo(point[0], point[1]);
                    });
                    fullscreenCtx.closePath();
                    fullscreenCtx.stroke();
                }
            });
            
            // Draw marker
            fullscreenCtx.fillStyle = color;
            fullscreenCtx.shadowColor = color;
            fullscreenCtx.shadowBlur = 15;
            fullscreenCtx.beginPath();
            fullscreenCtx.arc(territory.centerX, territory.centerY, isSelected ? 12 : isHovered ? 10 : 8, 0, Math.PI * 2);
            fullscreenCtx.fill();
            fullscreenCtx.shadowBlur = 0;
            
            if (isSelected || isHovered) {
                fullscreenCtx.fillStyle = '#f4e4c1';
                fullscreenCtx.font = 'bold 20px Cinzel';
                fullscreenCtx.textAlign = 'center';
                fullscreenCtx.strokeStyle = '#000';
                fullscreenCtx.lineWidth = 4;
                fullscreenCtx.strokeText('⭐', territory.centerX, territory.centerY - 18);
                fullscreenCtx.fillText('⭐', territory.centerX, territory.centerY - 18);
            }
        }
    });
}

function renderMinimap() {
    if (!mapData) return;
    
    minimapCanvas.width = 250;
    minimapCanvas.height = 150;
    
    const scaleX = 250 / mapData.width;
    const scaleY = 150 / mapData.height;
    const scale = Math.min(scaleX, scaleY);
    
    minimapCtx.fillStyle = '#1a4d7a';
    minimapCtx.fillRect(0, 0, 250, 150);
    
    // Simplified terrain
    const sampleRate = Math.max(1, Math.floor(mapData.cells.length / 2000));
    for (let i = 0; i < mapData.cells.length; i += sampleRate) {
        const cell = mapData.cells[i];
        const terrainInfo = TERRAIN_TYPES[cell.terrain];
        minimapCtx.fillStyle = terrainInfo.color;
        
        const x = cell.x * scale;
        const y = cell.y * scale;
        
        minimapCtx.fillRect(x, y, 2, 2);
    }
    
    // Viewport
    const viewX = (-mapOffsetX / mapZoom) * scale;
    const viewY = (-mapOffsetY / mapZoom) * scale;
    const viewW = (window.innerWidth / mapZoom) * scale;
    const viewH = (window.innerHeight / mapZoom) * scale;
    
    minimapCtx.strokeStyle = '#f1c40f';
    minimapCtx.lineWidth = 2;
    minimapCtx.strokeRect(viewX, viewY, viewW, viewH);
}

// ===================================
// BEGIN JOURNEY
// ===================================
window.beginJourney = function() {
    const nationName = document.getElementById('nationName').value.trim();
    const nationDesc = document.getElementById('nationDesc').value.trim();
    
    if (!nationName) {
        alert('Please enter a nation name!');
        return;
    }
    
    if (!selectedTerritoryId) {
        alert('Please select a territory first!');
        return;
    }
    
    if (notificationSound) {
        notificationSound.currentTime = 0;
        notificationSound.play();
    }
    
    initializeGameState(nationName, nationDesc, selectedTerritoryId);
    
    setTimeout(() => {
        setupPhase.style.opacity = '0';
        setupPhase.style.transition = 'opacity 1s';
        
        setTimeout(() => {
            setupPhase.style.display = 'none';
            gamePhase.style.display = 'block';
            gamePhase.style.opacity = '0';
            
            setTimeout(() => {
                gamePhase.style.opacity = '1';
                gamePhase.style.transition = 'opacity 1s';
                startGame();
            }, 50);
        }, 1000);
    }, 500);
}

// ===================================
// GAME STATE INITIALIZATION
// ===================================
function initializeGameState(name, description, territoryId) {
    gameState.player.name = name;
    gameState.player.description = description;
    gameState.player.territoryId = territoryId;
    
    const territory = mapData.territories.find(t => t.id === territoryId);
    if (territory) {
        territory.claimed = true;
        territory.owner = 'player';
        territory.cells.forEach(cellId => {
            if (mapData.cells[cellId]) {
                mapData.cells[cellId].owner = 'player';
                mapData.cells[cellId].claimed = true;
            }
        });
    }
    
    gameState.aiNations = generateAINations(8);
    assignAITerritories();
    gameState.map = mapData;
}

function assignAITerritories() {
    const unclaimedTerritories = mapData.territories.filter(t => 
        !t.claimed && (t.size === 'small' || t.size === 'medium')
    );
    
    gameState.aiNations.forEach(nation => {
        if (unclaimedTerritories.length > 0) {
            const randomIndex = Math.floor(Math.random() * unclaimedTerritories.length);
            const territory = unclaimedTerritories.splice(randomIndex, 1)[0];
            
            territory.claimed = true;
            territory.owner = nation.id;
            nation.territories.push(territory.id);
            
            territory.cells.forEach(cellId => {
                if (mapData.cells[cellId]) {
                    mapData.cells[cellId].owner = nation.id;
                    mapData.cells[cellId].claimed = true;
                }
            });
        }
    });
}

// Continue in next part...
function startGame() {
    updateAllUI();
    renderGameMap();
    renderAINations();
    populateDropdowns();
    startGameLoop();
    addEvent(`Welcome to ${gameState.player.name}! Your journey begins.`);
}

let gameLoopInterval;

function startGameLoop() {
    gameLoopInterval = setInterval(() => {
        gameState.day++;
        gameState.player.money += gameState.player.income;
        
        const growthRate = 0.002;
        gameState.player.population = Math.floor(gameState.player.population * (1 + growthRate));
        
        if (Math.random() > 0.95) triggerRandomEvent();
        updateAllUI();
    }, 10000);
}

function updateAllUI() {
    document.getElementById('nationNameDisplay').textContent = gameState.player.name;
    document.getElementById('gameTime').textContent = `Day ${gameState.day}`;
    document.getElementById('money').textContent = '$' + gameState.player.money.toLocaleString();
    document.getElementById('population').textContent = gameState.player.population.toLocaleString();
    document.getElementById('territories').textContent = gameState.player.territories;
    document.getElementById('military').textContent = gameState.player.military;
    document.getElementById('allies').textContent = gameState.player.allies.length;
    document.getElementById('income').textContent = '+$' + gameState.player.income.toLocaleString();
}

function renderGameMap() {
    const gameMap = document.getElementById('gameMap');
    gameMap.innerHTML = '<p style="color: #f4e4c1; text-align: center; padding: 20px;">Map view coming soon!</p>';
}

function renderAINations() {
    const list = document.getElementById('nationsList');
    list.innerHTML = gameState.aiNations.map(nation => `
        <div class="nation-item">
            <span>⚪ ${nation.name}</span>
            <small>${nation.territories.length} territories</small>
        </div>
    `).join('');
}

function populateDropdowns() {
    const nations = gameState.aiNations.map(n => `<option value="${n.id}">${n.name}</option>`).join('');
    ['warTarget', 'allyTarget', 'tradeTarget', 'chatTarget'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = '<option value="">Select...</option>' + nations;
    });
}

function addEvent(message) {
    gameState.eventLog.unshift({ message, day: gameState.day });
    if (gameState.eventLog.length > 10) gameState.eventLog.pop();
    updateEventLog();
}

function updateEventLog() {
    const log = document.getElementById('eventLog');
    if (!log) return;
    log.innerHTML = gameState.eventLog.length === 0 ? '<p class="empty-text">No events</p>' :
        gameState.eventLog.map(e => `
            <div class="event-item">
                <span class="event-day">Day ${e.day}</span>
                <span class="event-message">${e.message}</span>
            </div>
        `).join('');
}

function triggerRandomEvent() {
    const events = [
        { msg: '🌾 Bountiful harvest! +$1000', fn: () => gameState.player.money += 1000 },
        { msg: '📈 Population boom! +500', fn: () => gameState.player.population += 500 }
    ];
    const event = events[Math.floor(Math.random() * events.length)];
    event.fn();
    addEvent(event.msg);
}

window.openSettings = function() {
    openModal('settingsModal');
}

window.quitGame = function() {
    if (confirm('Quit to menu?')) window.location.href = 'index.html';
}

function addSoundEffects() {
    document.querySelectorAll('button, .btn, .action-btn').forEach(btn => {
        btn.addEventListener('mouseenter', () => {
            if (hoverSound) {
                hoverSound.currentTime = 0;
                hoverSound.play().catch(() => {});
            }
        });
    });
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Placeholder action functions
window.expandLand = function() { alert('Expand coming soon!'); }