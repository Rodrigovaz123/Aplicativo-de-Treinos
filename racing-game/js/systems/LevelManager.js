// Gerenciador de níveis e progressão

import { CONFIG, getLevelConfig } from '../utils/constants.js';

export class LevelManager {
    constructor(game) {
        this.game = game;
        this.levelConfig = null;
        this.levelStartTime = 0;
        this.timeWarning = false;
    }

    init(levelConfig) {
        this.levelConfig = levelConfig;
        this.levelStartTime = this.game.time;
        this.timeWarning = false;
    }

    update(dt) {
        if (!this.levelConfig) return;

        // Verificar tempo limite
        const elapsed = this.game.time - this.levelStartTime;
        const remaining = this.levelConfig.timeLimit - elapsed;

        if (remaining <= 30 && !this.timeWarning) {
            this.timeWarning = true;
            // Visual feedback: piscar HUD de tempo
            const timeEl = document.getElementById('lapTime');
            if (timeEl) timeEl.style.color = '#ff3366';
        }

        if (remaining <= 0) {
            this.game.gameOver();
        }

        // Atualizar HUD de tempo restante (opcional)
        // this.updateTimeUI(remaining);
    }

    getLevelConfig() {
        return this.levelConfig;
    }

    getCurrentLevelIndex() {
        return this.game.currentLevel;
    }

    getTotalLevels() {
        return CONFIG.LEVELS.length;
    }

    isLastLevel() {
        return this.game.currentLevel >= CONFIG.LEVELS.length - 1;
    }

    getProgress() {
        return (this.game.currentLevel + 1) / CONFIG.LEVELS.length;
    }

    getLapsRemaining() {
        if (!this.levelConfig) return 0;
        return Math.max(0, this.levelConfig.laps - this.game.lapsCompleted);
    }

    getTimeRemaining() {
        if (!this.levelConfig) return 0;
        const elapsed = this.game.time - this.levelStartTime;
        return Math.max(0, this.levelConfig.timeLimit - elapsed);
    }

    // Para salvar/carregar progresso (futuro)
    getSaveData() {
        return {
            currentLevel: this.game.currentLevel,
            highScore: this.game.highScore,
            bestLaps: this.game.lapTimes,
        };
    }
}