// Entry point - Game loop principal

import { CONFIG } from './utils/constants.js';
import { Game } from './game.js';

let game = null;
let lastTime = 0;
let animationId = null;
let isRunning = false;

// Inicializar quando DOM pronto
document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    game = new Game(canvas);
    startLoop();
});

// Game loop com fixed timestep
function gameLoop(timestamp) {
    if (!isRunning) return;

    const deltaTime = (timestamp - lastTime) / 1000; // segundos
    lastTime = timestamp;

    // Fixed timestep accumulation
    game.accumulator += deltaTime;

    while (game.accumulator >= CONFIG.FIXED_TIMESTEP) {
        game.update(CONFIG.FIXED_TIMESTEP);
        game.accumulator -= CONFIG.FIXED_TIMESTEP;
    }

    // Interpolação para render suave
    const alpha = game.accumulator / CONFIG.FIXED_TIMESTEP;
    game.render(alpha);

    animationId = requestAnimationFrame(gameLoop);
}

function startLoop() {
    isRunning = true;
    lastTime = performance.now();
    game.accumulator = 0;
    animationId = requestAnimationFrame(gameLoop);
}

function stopLoop() {
    isRunning = false;
    if (animationId) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }
}

// Export para debug no console
window.__game = {
    get game() { return game; },
    pause: () => stopLoop(),
    resume: () => startLoop(),
    restart: () => game?.startGame(),
};

// Handle visibility change
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        if (game?.state === 'playing') game.pause();
    }
});

// Prevent default touch behaviors on canvas
const canvas = document.getElementById('gameCanvas');
canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
canvas.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
canvas.addEventListener('touchend', e => e.preventDefault(), { passive: false });

console.log('🏁 Turbo Racer carregado!');
console.log('Controles: WASD / Setas para mover, Espaço para Boost');
console.log('Debug: window.__game.game para acessar o jogo');