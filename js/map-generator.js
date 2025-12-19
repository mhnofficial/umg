/* ===================================
   MAP-GENERATOR.JS - MASSIVE Realistic World
   Giant map with many separate continents
   =================================== */

const MAP_CONFIG = {
    small: { points: 8000, width: 6000, height: 4000 },
    medium: { points: 15000, width: 9000, height: 6000 },
    large: { points: 25000, width: 12000, height: 8000 },
    huge: { points: 40000, width: 16000, height: 10000 }
};

// Realistic terrain colors (enhanced for zoom out)
const TERRAIN_TYPES = {
    deepocean: { color: '#0d2b45', stroke: '#0a1f33', name: 'Deep Ocean' },
    ocean: { color: '#2d5f8d', stroke: '#1e4060', name: 'Ocean' },
    shallowwater: { color: '#4a8bb5', stroke: '#3a6b8f', name: 'Shallow Water' },
    beach: { color: '#dcc896', stroke: '#c0a876', name: 'Beach' },
    lowland: { color: '#8fbc5a', stroke: '#6f9c4a', name: 'Lowland' },
    grassland: { color: '#6ea84a', stroke: '#5e883a', name: 'Grassland' },
    forest: { color: '#4d7c3f', stroke: '#3d5c2f', name: 'Forest' },
    denseforest: { color: '#3a5e2f', stroke: '#2a4e1f', name: 'Dense Forest' },
    hills: { color: '#8b9a6d', stroke: '#6b7a5d', name: 'Hills' },
    mountain: { color: '#7a6f5f', stroke: '#5a4f3f', name: 'Mountain' },
    highmountain: { color: '#6b5f51', stroke: '#4b3f31', name: 'High Mountain' },
    snow: { color: '#e8e8e8', stroke: '#c8c8c8', name: 'Snow Peak' }
};

function generateWorldMap(size = 'medium') {
    const config = MAP_CONFIG[size];
    console.log(`🌍 Generating MASSIVE ${size} world: ${config.width}x${config.height}`);
    
    try {
        const points = generateRelaxedPoints(config.points, config.width, config.height);
        console.log('✓ Points:', points.length);
        
        const heightmap = generateGiantWorldHeightmap(config.width, config.height);
        console.log('✓ Giant heightmap with separate continents');
        
        const delaunay = d3.Delaunay.from(points);
        const voronoi = delaunay.voronoi([0, 0, config.width, config.height]);
        console.log('✓ Voronoi created');
        
        const cells = [];
        for (let i = 0; i < points.length; i++) {
            const polygon = voronoi.cellPolygon(i);
            if (!polygon) continue;
            
            const elevation = sampleHeightmap(points[i][0], points[i][1], heightmap, config.width, config.height);
            
            cells.push({
                id: i,
                x: points[i][0],
                y: points[i][1],
                polygon: polygon,
                elevation: elevation,
                terrain: getDetailedTerrain(elevation),
                neighbors: [],
                isCoast: false,
                hasRiver: false,
                owner: null,
                claimed: false
            });
        }
        console.log('✓ Cells:', cells.length);
        
        for (let i = 0; i < cells.length; i++) {
            cells[i].neighbors = Array.from(delaunay.neighbors(i));
        }
        
        markCoastalCells(cells);
        const rivers = generateMajorRivers(cells, 150);
        console.log('✓ Rivers:', rivers.length);
        
        rivers.forEach(river => {
            river.forEach(cellId => {
                if (cells[cellId]) cells[cellId].hasRiver = true;
            });
        });
        
        const territories = findCountries(cells);
        console.log('✓ Countries:', territories.length);
        
        return {
            cells: cells,
            territories: territories,
            rivers: rivers,
            width: config.width,
            height: config.height,
            voronoi: voronoi
        };
    } catch (error) {
        console.error('❌ Error:', error);
        throw error;
    }
}

function generateRelaxedPoints(count, width, height) {
    let points = [];
    for (let i = 0; i < count; i++) {
        points.push([Math.random() * width, Math.random() * height]);
    }
    
    // Lloyd's relaxation (1 iteration for speed)
    const delaunay = d3.Delaunay.from(points);
    const voronoi = delaunay.voronoi([0, 0, width, height]);
    
    const newPoints = [];
    for (let i = 0; i < points.length; i++) {
        const cell = voronoi.cellPolygon(i);
        if (!cell) {
            newPoints.push(points[i]);
            continue;
        }
        
        let cx = 0, cy = 0;
        cell.forEach(p => { cx += p[0]; cy += p[1]; });
        cx /= cell.length;
        cy /= cell.length;
        
        newPoints.push([cx, cy]);
    }
    
    return newPoints;
}

// ===================================
// GIANT WORLD with MANY separate continents
// ===================================
function generateGiantWorldHeightmap(width, height) {
    const heightmap = new Float32Array(width * height);
    
    // MANY SEPARATE CONTINENTS scattered across world
    const continents = [];
    
    // Generate 30-50 landmasses randomly
    const landmassCount = 35 + Math.floor(Math.random() * 15);
    
    for (let i = 0; i < landmassCount; i++) {
        const size = 0.03 + Math.random() * 0.12; // Varied sizes
        const height = 0.55 + Math.random() * 0.35; // Varied heights
        
        continents.push({
            x: Math.random(), // Random X position (0-1)
            y: Math.random(), // Random Y position (0-1)
            size: size,
            height: height,
            shape: Math.random() // Random shape variation
        });
    }
    
    console.log(`  Generated ${landmassCount} separate continents/islands`);
    
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            let elevation = -0.5; // Deep ocean
            
            // Add all continents
            continents.forEach(continent => {
                const dx = (x / width - continent.x);
                const dy = (y / height - continent.y);
                const dist = Math.sqrt(dx * dx + dy * dy);
                
                // Each continent has unique shape
                const shapeExp = 1.2 + continent.shape * 0.8;
                const continentHeight = Math.max(0, 1 - (dist / continent.size) ** shapeExp);
                
                elevation = Math.max(elevation, continentHeight * continent.height);
            });
            
            // Multi-octave noise for terrain detail
            let noise = 0;
            let amplitude = 1;
            let frequency = 1;
            
            for (let octave = 0; octave < 6; octave++) {
                noise += perlin(
                    x / 200 * frequency,
                    y / 200 * frequency,
                    octave
                ) * amplitude;
                amplitude *= 0.5;
                frequency *= 2.2;
            }
            
            elevation += noise * 0.3;
            
            // Mountain ridges
            if (elevation > 0.35) {
                const ridge = Math.abs(perlin(x / 140, y / 140, 300));
                elevation += ridge * 0.2;
            }
            
            elevation = Math.max(0, Math.min(1, elevation));
            heightmap[y * width + x] = elevation;
        }
    }
    
    return heightmap;
}

// Perlin noise implementation
const perm = new Uint8Array(256);
for (let i = 0; i < 256; i++) perm[i] = i;
for (let i = 255; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [perm[i], perm[j]] = [perm[j], perm[i]];
}

function perlin(x, y, seed = 0) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    const u = fade(x);
    const v = fade(y);
    const a = perm[(X + seed) & 255] + Y;
    const b = perm[(X + 1 + seed) & 255] + Y;
    return lerp(v,
        lerp(u, grad(perm[a & 255], x, y), grad(perm[b & 255], x - 1, y)),
        lerp(u, grad(perm[(a + 1) & 255], x, y - 1), grad(perm[(b + 1) & 255], x - 1, y - 1))
    );
}

function grad(hash, x, y) {
    const h = hash & 3;
    const u = h < 2 ? x : y;
    const v = h < 2 ? y : x;
    return ((h & 1) ? -u : u) + ((h & 2) ? -2 * v : 2 * v);
}

function fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(t, a, b) {
    return a + t * (b - a);
}

function sampleHeightmap(x, y, heightmap, width, height) {
    x = Math.max(0, Math.min(width - 1, x));
    y = Math.max(0, Math.min(height - 1, y));
    return heightmap[Math.floor(y) * width + Math.floor(x)];
}

function getDetailedTerrain(e) {
    if (e < 0.08) return 'deepocean';
    if (e < 0.20) return 'ocean';
    if (e < 0.25) return 'shallowwater';
    if (e < 0.28) return 'beach';
    if (e < 0.35) return 'lowland';
    if (e < 0.48) return 'grassland';
    if (e < 0.60) return 'forest';
    if (e < 0.68) return 'denseforest';
    if (e < 0.78) return 'hills';
    if (e < 0.86) return 'mountain';
    if (e < 0.92) return 'highmountain';
    return 'snow';
}

function markCoastalCells(cells) {
    cells.forEach(cell => {
        if (cell.elevation >= 0.25) {
            const hasWaterNeighbor = cell.neighbors.some(nId => {
                const neighbor = cells[nId];
                return neighbor && neighbor.elevation < 0.25;
            });
            if (hasWaterNeighbor) cell.isCoast = true;
        }
    });
}

function generateMajorRivers(cells, count) {
    const rivers = [];
    const sources = cells.filter(c => c.elevation > 0.65 && c.elevation < 0.9);
    
    for (let i = 0; i < count; i++) {
        if (sources.length === 0) break;
        
        let current = sources[Math.floor(Math.random() * sources.length)];
        const river = [current.id];
        const visited = new Set([current.id]);
        
        for (let step = 0; step < 120; step++) {
            const candidates = current.neighbors
                .filter(nId => !visited.has(nId))
                .map(nId => cells[nId])
                .filter(c => c);
            
            if (candidates.length === 0) break;
            
            candidates.sort((a, b) => a.elevation - b.elevation);
            current = candidates[0];
            river.push(current.id);
            visited.add(current.id);
            
            if (current.elevation < 0.25) break;
        }
        
        if (river.length > 20) rivers.push(river);
    }
    
    return rivers;
}

function findCountries(cells) {
    const landCells = cells.filter(c => c.elevation >= 0.28);
    const territories = [];
    const visited = new Set();
    
    landCells.forEach(startCell => {
        if (visited.has(startCell.id)) return;
        
        const territory = {
            id: `country_${territories.length}`,
            cells: [],
            centerX: 0,
            centerY: 0,
            terrain: startCell.terrain,
            claimed: false,
            owner: null
        };
        
        const queue = [startCell];
        visited.add(startCell.id);
        
        while (queue.length > 0) {
            const cell = queue.shift();
            territory.cells.push(cell.id);
            territory.centerX += cell.x;
            territory.centerY += cell.y;
            
            cell.neighbors.forEach(nId => {
                const neighbor = cells[nId];
                if (!visited.has(nId) && 
                    neighbor.elevation >= 0.28 && 
                    !neighbor.hasRiver && !cell.hasRiver) {
                    visited.add(nId);
                    queue.push(neighbor);
                }
            });
        }
        
        if (territory.cells.length > 3) {
            territory.centerX /= territory.cells.length;
            territory.centerY /= territory.cells.length;
            
            if (territory.cells.length < 15) territory.size = 'tiny';
            else if (territory.cells.length < 40) territory.size = 'small';
            else if (territory.cells.length < 100) territory.size = 'medium';
            else if (territory.cells.length < 250) territory.size = 'large';
            else territory.size = 'huge';
            
            territories.push(territory);
        }
    });
    
    return territories;
}

window.generateWorldMap = generateWorldMap;
window.TERRAIN_TYPES = TERRAIN_TYPES;