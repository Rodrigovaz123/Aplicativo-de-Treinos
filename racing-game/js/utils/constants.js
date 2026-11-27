// Configurações globais do jogo

export const CONFIG = {
    // Canvas
    CANVAS_WIDTH: 1280,
    CANVAS_HEIGHT: 720,
    MIN_CANVAS_WIDTH: 320,
    MIN_CANVAS_HEIGHT: 180,

    // Game loop
    TARGET_FPS: 60,
    FIXED_TIMESTEP: 1 / 60,
    MAX_DELTA: 0.1, // Cap para evitar spiral of death

    // World
    WORLD_WIDTH: 3000,
    WORLD_HEIGHT: 2000,

    // Camera
    CAMERA_LERP: 0.1,
    CAMERA_LOOKAHEAD: 150,
    CAMERA_SHAKE_DURATION: 0.3,

    // Player
    PLAYER: {
        MAX_SPEED: 350,
        ACCELERATION: 800,
        BRAKE_FORCE: 1200,
        REVERSE_SPEED: 120,
        TURN_SPEED: 3.5, // rad/s
        DRIFT_FACTOR: 0.3,
        MASS: 1,
        RADIUS: 18,
        COLLISION_RADIUS: 16,
        BOOST_MULTIPLIER: 1.6,
        BOOST_DURATION: 3.0,
        BOOST_COOLDOWN: 5.0,
        SHIELD_DURATION: 5.0,
        INVULNERABLE_TIME: 1.0,
    },

    // Opponents
    OPPONENT: {
        BASE_MAX_SPEED: 280,
        BASE_ACCELERATION: 600,
        TURN_SPEED: 3.0,
        WAYPOINT_RADIUS: 40,
        AVOID_RADIUS: 80,
        AVOID_FORCE: 400,
        PERSONALITIES: {
            aggressive: { speedMult: 1.1, turnMult: 1.0, avoidMult: 0.5 },
            balanced: { speedMult: 1.0, turnMult: 1.0, avoidMult: 1.0 },
            defensive: { speedMult: 0.9, turnMult: 1.1, avoidMult: 1.5 },
            erratic: { speedMult: 1.05, turnMult: 1.3, avoidMult: 0.7 },
        },
        SPAWN_DELAY: 1.5, // segundos entre spawns
        COUNT_PER_LEVEL: [3, 4, 5], // por nível
    },

    // Tracks
    TRACK: {
        WIDTH: 120,
        KERB_WIDTH: 8,
        GRASS_COLOR: '#1a3d1a',
        TRACK_COLOR: '#2d2d3d',
        KERB_COLOR_LIGHT: '#f0f0f0',
        KERB_COLOR_DARK: '#333333',
        FINISH_LINE_COLOR: '#ffffff',
        CHECKPOINT_COLOR: '#00d4ff',
    },

    // Obstacles
    OBSTACLE: {
        TYPES: {
            cone: { radius: 10, color: '#ff6b35', damage: 0, slow: 0.3, points: 50 },
            barrier: { radius: 25, color: '#cc3333', damage: 1, slow: 0, points: 100 },
            oil: { radius: 30, color: '#1a1a1a', damage: 0, slow: 0.15, slippery: true, points: 30 },
            hole: { radius: 20, color: '#0a0a0a', damage: 1, slow: 0, points: 80 },
        },
        SPAWN_PER_LEVEL: [8, 12, 16],
        RESPAWN_TIME: 10,
    },

    // Power-ups
    POWERUP: {
        RADIUS: 16,
        TYPES: {
            boost: { color: '#ffcc00', icon: '⚡', name: 'BOOST', duration: 4 },
            shield: { color: '#00d4ff', icon: '🛡', name: 'ESCUDO', duration: 6 },
            points: { color: '#4ecdc4', icon: '★', name: 'PONTOS', value: 500 },
            repair: { color: '#ff3366', icon: '♥', name: 'REPARO', heal: 1 },
        },
        SPAWN_PER_LEVEL: [4, 6, 8],
        RESPAWN_TIME: 15,
        BLINK_TIME: 3, // piscar antes de desaparecer
    },

    // Level progression
    LEVELS: [
        {
            id: 1,
            name: 'Circuito Iniciante',
            laps: 3,
            trackLayout: 'oval',
            opponentCount: 3,
            obstacleCount: 8,
            powerupCount: 4,
            timeLimit: 180,
        },
        {
            id: 2,
            name: 'Curvas Fechadas',
            laps: 3,
            trackLayout: 'figure8',
            opponentCount: 4,
            obstacleCount: 12,
            powerupCount: 6,
            timeLimit: 200,
        },
        {
            id: 3,
            name: 'Desafio Final',
            laps: 4,
            trackLayout: 'complex',
            opponentCount: 5,
            obstacleCount: 16,
            powerupCount: 8,
            timeLimit: 240,
        },
    ],

    // Scoring
    SCORING: {
        LAP_COMPLETE: 1000,
        FAST_LAP_BONUS: 500,
        OVERTAKE: 200,
        POWERUP_COLLECT: 100,
        OBSTACLE_HIT: -50,
        FINISH_POSITION: [5000, 3000, 2000, 1000, 500],
    },

    // Particles
    PARTICLES: {
        MAX_COUNT: 200,
        EXPLOSION_COUNT: 15,
        SMOKE_COUNT: 5,
        SPARK_COUNT: 20,
    },

    // Colors
    COLORS: {
        PLAYER: '#00d4ff',
        PLAYER_BOOST: '#ffcc00',
        PLAYER_SHIELD: 'rgba(0,212,255,0.4)',
        OPPONENT_BASE: '#ff6b35',
        OPPONENT_AGGRESSIVE: '#ff3333',
        OPPONENT_DEFENSIVE: '#ffaa00',
        OPPONENT_ERRATIC: '#cc33ff',
        CHECKPOINT: '#00d4ff',
        FINISH_LINE: '#ffffff',
        GRASS: '#1a3d1a',
        TRACK: '#2d2d3d',
        KERB_LIGHT: '#f0f0f0',
        KERB_DARK: '#333333',
        UI_TEXT: '#eaeaea',
        UI_ACCENT: '#00d4ff',
        UI_DANGER: '#ff3366',
        UI_SUCCESS: '#4ecdc4',
    },

    // Input
    INPUT: {
        KEY_REPEAT_DELAY: 0,
        TOUCH_DEADZONE: 10,
    },

    // Audio (Web Audio API frequencies)
    AUDIO: {
        ENGINE_BASE: 80,
        ENGINE_MAX: 220,
        COLLISION: 150,
        POWERUP: 523, // C5
        BOOST: 392, // G4
        SHIELD: 659, // E5
        LEVEL_UP: 784, // G5
        VICTORY: [523, 659, 784, 1047],
    },

    // Storage
    STORAGE_KEY: 'turboRacer_highScore',
};

// Helper para obter config de nível
export function getLevelConfig(levelIndex) {
    return CONFIG.LEVELS[Math.min(levelIndex, CONFIG.LEVELS.length - 1)];
}

// Helper para interpolar valores por nível
export function lerpByLevel(base, max, levelIndex, maxLevel = 2) {
    const t = Math.min(levelIndex / maxLevel, 1);
    return base + (max - base) * t;
}