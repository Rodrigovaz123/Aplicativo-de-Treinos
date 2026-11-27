// Estado principal do jogo

import { CONFIG, getLevelConfig } from './utils/constants.js';
import { Camera } from './systems/Camera.js';
import { input } from './systems/Input.js';
import { EntityPool } from './entities/Entity.js';
import { Player } from './entities/Player.js';
import { Opponent } from './entities/Opponent.js';
import { Obstacle } from './entities/Obstacle.js';
import { PowerUp } from './entities/PowerUp.js';
import { Track } from './systems/Track.js';
import { LevelManager } from './systems/LevelManager.js';
import { Renderer } from './systems/Renderer.js';
import { CollisionSystem } from './systems/Collision.js';
import { ParticleSystem } from './systems/Particles.js';
import { AudioSystem } from './systems/Audio.js';

export class Game {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');

        // Estado
        this.state = 'menu'; // menu, playing, paused, gameover, levelcomplete, victory
        this.prevState = 'menu';

        // Game objects
        this.camera = null;
        this.track = null;
        this.player = null;
        this.opponents = new EntityPool(() => new Opponent(), 10);
        this.obstacles = new EntityPool(() => new Obstacle(), 50);
        this.powerups = new EntityPool(() => new PowerUp(), 30);
        this.particles = new ParticleSystem();
        this.audio = new AudioSystem();
        this.audio.setGame(this);

        // Systems
        this.renderer = new Renderer(this);
        this.collision = new CollisionSystem(this);
        this.levelManager = new LevelManager(this);

        // Timing
        this.time = 0;
        this.deltaTime = 0;
        this.lastTime = 0;
        this.accumulator = 0;

        // Level data
        this.currentLevel = 0;
        this.lapsCompleted = 0;
        this.lapTimes = [];
        this.currentLapTime = 0;
        this.bestLapTime = Infinity;
        this.totalTime = 0;
        this.score = 0;
        this.highScore = 0;

        // Gameplay
        this.checkpointsPassed = 0;
        this.totalCheckpoints = 0;
        this.raceFinished = false;
        this.playerFinished = false;
        this.finishPositions = [];

        // Power-up state
        this.activePowerup = null;
        this.powerupTimer = 0;
        this.shieldActive = false;
        this.shieldTimer = 0;
        this.boostActive = false;
        this.boostTimer = 0;

        // UI
        this.hud = document.getElementById('hud');
        this.startMenu = document.getElementById('startMenu');
        this.pauseMenu = document.getElementById('pauseMenu');
        this.gameOverMenu = document.getElementById('gameOverMenu');
        this.levelCompleteMenu = document.getElementById('levelCompleteMenu');
        this.victoryMenu = document.getElementById('victoryMenu');
        this.highScoreEl = document.getElementById('highScoreValue');
        this.minimapCanvas = document.getElementById('minimap');
        this.minimapCtx = this.minimapCanvas.getContext('2d');

        // Load high score
        this.loadHighScore();

        // Resize handler
        this.resize();
        window.addEventListener('resize', () => this.resize());

        // Menu buttons
        this.setupMenuButtons();
    }

    setupMenuButtons() {
        document.getElementById('startBtn').onclick = () => this.startGame();
        document.getElementById('resumeBtn').onclick = () => this.resume();
        document.getElementById('restartBtn').onclick = () => this.restartLevel();
        document.getElementById('quitBtn').onclick = () => this.quitToMenu();
        document.getElementById('playAgainBtn').onclick = () => this.restartGame();
        document.getElementById('backMenuBtn').onclick = () => this.quitToMenu();
        document.getElementById('nextLevelBtn').onclick = () => this.nextLevel();
        document.getElementById('victoryRestartBtn').onclick = () => this.restartGame();
        document.getElementById('victoryMenuBtn').onclick = () => this.quitToMenu();

        // Pause com Escape
        window.addEventListener('keydown', (e) => {
            if (e.code === 'Escape') {
                if (this.state === 'playing') this.pause();
                else if (this.state === 'paused') this.resume();
            }
        });
    }

    resize() {
        const containerWidth = window.innerWidth - 32;
        const containerHeight = window.innerHeight - 32;
        const aspectRatio = CONFIG.CANVAS_WIDTH / CONFIG.CANVAS_HEIGHT;

        let width, height;
        if (containerWidth / containerHeight > aspectRatio) {
            height = Math.min(containerHeight, CONFIG.CANVAS_HEIGHT);
            width = height * aspectRatio;
        } else {
            width = Math.min(containerWidth, CONFIG.CANVAS_WIDTH);
            height = width / aspectRatio;
        }

        this.canvas.width = CONFIG.CANVAS_WIDTH;
        this.canvas.height = CONFIG.CANVAS_HEIGHT;
        this.canvas.style.width = `${width}px`;
        this.canvas.style.height = `${height}px`;

        if (this.camera) {
            this.camera.resize(CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);
        }
    }

    loadHighScore() {
        try {
            const saved = localStorage.getItem(CONFIG.STORAGE_KEY);
            this.highScore = saved ? parseInt(saved, 10) : 0;
            if (this.highScoreEl) this.highScoreEl.textContent = this.highScore;
        } catch (e) {
            this.highScore = 0;
        }
    }

    saveHighScore() {
        if (this.score > this.highScore) {
            this.highScore = this.score;
            try {
                localStorage.setItem(CONFIG.STORAGE_KEY, this.highScore.toString());
                if (this.highScoreEl) this.highScoreEl.textContent = this.highScore;
            } catch (e) {}
        }
    }

    changeState(newState) {
        this.prevState = this.state;
        this.state = newState;

        // Update UI visibility
        const menus = {
            menu: this.startMenu,
            paused: this.pauseMenu,
            gameover: this.gameOverMenu,
            levelcomplete: this.levelCompleteMenu,
            victory: this.victoryMenu,
        };

        for (const [state, el] of Object.entries(menus)) {
            if (el) el.classList.toggle('hidden', state !== newState);
        }

        this.hud?.classList.toggle('hidden', newState !== 'playing');

        // Audio
        if (newState === 'playing') this.audio.resume();
        else this.audio.pause();
    }

    // Inicializar novo jogo
    startGame() {
        this.currentLevel = 0;
        this.score = 0;
        this.lapTimes = [];
        this.totalTime = 0;
        this.loadLevel(this.currentLevel);
        this.changeState('playing');
    }

    // Carregar nível específico
    loadLevel(levelIndex) {
        const levelConfig = getLevelConfig(levelIndex);
        this.currentLevel = levelIndex;

        // Reset estado de nível
        this.lapsCompleted = 0;
        this.currentLapTime = 0;
        this.bestLapTime = Infinity;
        this.checkpointsPassed = 0;
        this.raceFinished = false;
        this.playerFinished = false;
        this.finishPositions = [];
        this.activePowerup = null;
        this.powerupTimer = 0;
        this.shieldActive = false;
        this.shieldTimer = 0;
        this.boostActive = false;
        this.boostTimer = 0;

        // Limpar entidades
        this.opponents.releaseAll();
        this.obstacles.releaseAll();
        this.powerups.releaseAll();
        this.particles.clear();

        // Criar pista
        this.track = new Track(levelConfig.trackLayout);
        this.totalCheckpoints = this.track.checkpoints.length;

        // Camera
        this.camera = new Camera(
            CONFIG.CANVAS_WIDTH,
            CONFIG.CANVAS_HEIGHT,
            CONFIG.WORLD_WIDTH,
            CONFIG.WORLD_HEIGHT
        );

        // Player
        const spawn = this.track.getPlayerSpawn();
        this.player = new Player(spawn.x, spawn.y);
        this.player.game = this;
        this.camera.setTarget(this.player);

        // Opponents
        const opponentSpawns = this.track.getOpponentSpawns(levelConfig.opponentCount);
        const personalities = Object.keys(CONFIG.OPPONENT.PERSONALITIES);
        for (let i = 0; i < levelConfig.opponentCount; i++) {
            const spawnPos = opponentSpawns[i];
            const personality = personalities[i % personalities.length];
            const opponent = this.opponents.acquireAndInit(personality, this.track.waypoints, levelConfig);
            opponent.position.set(spawnPos.x, spawnPos.y);
            opponent.game = this;
        }

        // Obstacles
        const obstaclePositions = this.track.getObstaclePositions(levelConfig.obstacleCount);
        for (const pos of obstaclePositions) {
            const obstacle = this.obstacles.acquireAndInit(this.track, levelConfig);
            obstacle.position.set(pos.x, pos.y);
            obstacle.game = this;
        }

        // Power-ups
        const powerupPositions = this.track.getPowerupPositions(levelConfig.powerupCount);
        for (const pos of powerupPositions) {
            const powerup = this.powerups.acquireAndInit(this.track);
            powerup.position.set(pos.x, pos.y);
            powerup.game = this;
        }

        // Level manager
        this.levelManager.init(levelConfig);

        // UI
        this.updateLevelUI();
    }

    // Próximo nível
    nextLevel() {
        if (this.currentLevel < CONFIG.LEVELS.length - 1) {
            this.loadLevel(this.currentLevel + 1);
            this.changeState('playing');
        } else {
            this.victory();
        }
    }

    // Reiniciar nível atual
    restartLevel() {
        this.loadLevel(this.currentLevel);
        this.changeState('playing');
    }

    // Reiniciar jogo completo
    restartGame() {
        this.startGame();
    }

    // Voltar ao menu
    quitToMenu() {
        this.opponents.releaseAll();
        this.obstacles.releaseAll();
        this.powerups.releaseAll();
        this.particles.clear();
        this.player = null;
        this.track = null;
        this.changeState('menu');
    }

    pause() {
        if (this.state === 'playing') {
            this.changeState('paused');
        }
    }

    resume() {
        if (this.state === 'paused') {
            this.changeState('playing');
        }
    }

    // Game loop
    update(deltaTime) {
        if (this.state !== 'playing') return;

        this.deltaTime = Math.min(deltaTime, CONFIG.MAX_DELTA);
        this.time += this.deltaTime;
        this.currentLapTime += this.deltaTime;
        this.totalTime += this.deltaTime;

        // Update systems
        input.update();
        this.player.update(this.deltaTime);
        this.opponents.updateAll(this.deltaTime);
        this.obstacles.updateAll(this.deltaTime);
        this.powerups.updateAll(this.deltaTime);
        this.particles.update(this.deltaTime);
        this.collision.update(this.deltaTime);
        this.levelManager.update(this.deltaTime);
        this.camera.update(this.deltaTime);
        this.audio.update(this.deltaTime);

        // Update HUD
        this.updateHUD();

        // Power-up timers
        if (this.boostActive) {
            this.boostTimer -= this.deltaTime;
            if (this.boostTimer <= 0) this.deactivateBoost();
        }
        if (this.shieldActive) {
            this.shieldTimer -= this.deltaTime;
            if (this.shieldTimer <= 0) this.deactivateShield();
        }
        if (this.activePowerup && this.activePowerup !== 'points') {
            this.powerupTimer -= this.deltaTime;
            this.updatePowerupUI();
        }

        // Check win condition
        this.checkRaceProgress();
    }

    render() {
        // Clear
        this.ctx.fillStyle = CONFIG.COLORS.GRASS;
        this.ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

        // Check if game objects are initialized
        if (!this.camera || !this.track || !this.player) return;

        // Apply camera transform
        this.camera.applyTransform(this.ctx);

        // Render world
        this.track.render(this.ctx, this.camera);
        this.obstacles.renderAll(this.ctx, this.camera);
        this.powerups.renderAll(this.ctx, this.camera);
        this.opponents.renderAll(this.ctx, this.camera);
        this.player.render(this.ctx, this.camera);
        this.particles.render(this.ctx, this.camera);

        // Restore transform
        this.camera.restoreTransform(this.ctx);

        // Render UI (minimap)
        this.renderMinimap();
    }

    renderMinimap() {
        const ctx = this.minimapCtx;
        const w = this.minimapCanvas.width;
        const h = this.minimapCanvas.height;

        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(0, 0, w, h);

        if (!this.track || !this.player) return;

        const scaleX = w / CONFIG.WORLD_WIDTH;
        const scaleY = h / CONFIG.WORLD_HEIGHT;

        // Track bounds simplified
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 2;
        ctx.strokeRect(
            this.track.bounds.minX * scaleX,
            this.track.bounds.minY * scaleY,
            (this.track.bounds.maxX - this.track.bounds.minX) * scaleX,
            (this.track.bounds.maxY - this.track.bounds.minY) * scaleY
        );

        // Checkpoints
        ctx.fillStyle = '#00d4ff';
        for (const cp of this.track.checkpoints) {
            ctx.beginPath();
            ctx.arc(cp.x * scaleX, cp.y * scaleY, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        // Finish line
        ctx.fillStyle = '#fff';
        ctx.fillRect(
            this.track.finishLine.x * scaleX - 10,
            this.track.finishLine.y * scaleY - 10,
            20, 20
        );

        // Opponents
        ctx.fillStyle = '#ff6b35';
        for (const opp of this.opponents.getActive()) {
            ctx.beginPath();
            ctx.arc(opp.position.x * scaleX, opp.position.y * scaleY, 4, 0, Math.PI * 2);
            ctx.fill();
        }

        // Player
        ctx.fillStyle = '#00d4ff';
        ctx.beginPath();
        ctx.arc(this.player.position.x * scaleX, this.player.position.y * scaleY, 5, 0, Math.PI * 2);
        ctx.fill();

        // Player direction indicator
        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.player.position.x * scaleX, this.player.position.y * scaleY);
        ctx.lineTo(
            (this.player.position.x + Math.cos(this.player.angle) * 30) * scaleX,
            (this.player.position.y + Math.sin(this.player.angle) * 30) * scaleY
        );
        ctx.stroke();
    }

    // UI Updates
    updateLevelUI() {
        const levelConfig = getLevelConfig(this.currentLevel);
        document.getElementById('lapCount').textContent = `1/${levelConfig.laps}`;
    }

    updateHUD() {
        const levelConfig = getLevelConfig(this.currentLevel);
        document.getElementById('lapCount').textContent = `${this.lapsCompleted + 1}/${levelConfig.laps}`;

        const mins = Math.floor(this.currentLapTime / 60);
        const secs = Math.floor(this.currentLapTime % 60);
        const ms = Math.floor((this.currentLapTime % 1) * 1000);
        document.getElementById('lapTime').textContent =
            `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;

        document.getElementById('score').textContent = this.score;
    }

    updatePowerupUI() {
        const indicator = document.getElementById('powerupIndicator');
        const icon = document.getElementById('powerupIcon');
        const timer = document.getElementById('powerupTimer');

        if (this.activePowerup && this.activePowerup !== 'points') {
            indicator.classList.remove('hidden');
            const config = CONFIG.POWERUP.TYPES[this.activePowerup];
            icon.textContent = config.icon;
            timer.textContent = `${this.powerupTimer.toFixed(1)}s`;
        } else {
            indicator.classList.add('hidden');
        }

        const shieldEl = document.getElementById('shieldIndicator');
        shieldEl.classList.toggle('hidden', !this.shieldActive);
    }

    // Power-ups
    activatePowerup(type) {
        const config = CONFIG.POWERUP.TYPES[type];
        this.activePowerup = type;
        this.powerupTimer = config.duration || 0;

        switch (type) {
            case 'boost':
                this.activateBoost();
                break;
            case 'shield':
                this.activateShield();
                break;
            case 'points':
                this.addScore(config.value);
                this.particles.spawnText(this.player.position.x, this.player.position.y - 30, `+${config.value}`, CONFIG.COLORS.UI_SUCCESS);
                this.activePowerup = null;
                break;
            case 'repair':
                // Para futuro: reparar carro
                break;
        }

        this.audio.playPowerup(type);
        this.updatePowerupUI();
    }

    activateBoost() {
        this.boostActive = true;
        this.boostTimer = CONFIG.PLAYER.BOOST_DURATION;
        this.player.boostMultiplier = CONFIG.PLAYER.BOOST_MULTIPLIER;
        this.audio.playBoost();
    }

    deactivateBoost() {
        this.boostActive = false;
        this.boostTimer = 0;
        this.player.boostMultiplier = 1;
    }

    activateShield() {
        this.shieldActive = true;
        this.shieldTimer = CONFIG.PLAYER.SHIELD_DURATION;
        this.player.invulnerable = true;
        this.audio.playShield();
    }

    deactivateShield() {
        this.shieldActive = false;
        this.shieldTimer = 0;
        this.player.invulnerable = false;
    }

    // Scoring
    addScore(points) {
        this.score += points;
        if (this.score > this.highScore) this.saveHighScore();
    }

    // Race progress
    checkRaceProgress() {
        // Player checkpoints
        const nextCP = this.track.checkpoints[this.checkpointsPassed % this.totalCheckpoints];
        if (nextCP && this.player.checkCollision(nextCP)) {
            this.checkpointsPassed++;
            this.audio.playCheckpoint();

            // Complete lap
            if (this.checkpointsPassed % this.totalCheckpoints === 0) {
                this.completeLap();
            }
        }

        // Opponents checkpoints (simplificado)
        for (const opp of this.opponents.getActive()) {
            opp.updateCheckpoints(this.track, this.deltaTime);
        }
    }

    completeLap() {
        this.lapsCompleted++;
        this.lapTimes.push(this.currentLapTime);
        if (this.currentLapTime < this.bestLapTime) this.bestLapTime = this.currentLapTime;

        // Score por volta
        this.addScore(CONFIG.SCORING.LAP_COMPLETE);
        if (this.currentLapTime < 45) this.addScore(CONFIG.SCORING.FAST_LAP_BONUS);

        this.currentLapTime = 0;

        const levelConfig = getLevelConfig(this.currentLevel);
        if (this.lapsCompleted >= levelConfig.laps) {
            this.finishRace();
        } else {
            this.audio.playLapComplete();
        }

        this.updateHUD();
    }

    finishRace() {
        this.raceFinished = true;
        this.playerFinished = true;

        // Calcular posição final (simplificado)
        const playerTime = this.totalTime;
        let position = 1;
        for (const opp of this.opponents.getActive()) {
            if (opp.totalTime < playerTime) position++;
        }

        // Score por posição
        const posScore = CONFIG.SCORING.FINISH_POSITION[position - 1] || 0;
        this.addScore(posScore);

        this.saveHighScore();

        if (this.currentLevel >= CONFIG.LEVELS.length - 1) {
            this.victory();
        } else {
            this.levelComplete();
        }
    }

    levelComplete() {
        this.changeState('levelcomplete');
        this.audio.playLevelComplete();

        const mins = Math.floor(this.totalTime / 60);
        const secs = Math.floor(this.totalTime % 60);
        const ms = Math.floor((this.totalTime % 1) * 1000);
        document.getElementById('levelTime').textContent = `Tempo: ${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
        document.getElementById('levelScore').textContent = `Pontos: ${this.score}`;
    }

    victory() {
        this.changeState('victory');
        this.audio.playVictory();

        const mins = Math.floor(this.totalTime / 60);
        const secs = Math.floor(this.totalTime % 60);
        const ms = Math.floor((this.totalTime % 1) * 1000);
        document.getElementById('totalTime').textContent = `Tempo Total: ${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
        document.getElementById('totalScore').textContent = `Score Final: ${this.score}`;
    }

    gameOver() {
        this.changeState('gameover');
        this.audio.playGameOver();

        document.getElementById('finalScore').textContent = `Score: ${this.score}`;
        const bestLap = this.bestLapTime === Infinity ? '--:--.---' :
            `${Math.floor(this.bestLapTime / 60)}:${Math.floor(this.bestLapTime % 60).toString().padStart(2, '0')}.${Math.floor((this.bestLapTime % 1) * 1000).toString().padStart(3, '0')}`;
        document.getElementById('bestLap').textContent = `Melhor Volta: ${bestLap}`;
    }
}