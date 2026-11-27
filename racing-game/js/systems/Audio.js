// Sistema de áudio usando Web Audio API

import { CONFIG } from '../utils/constants.js';

export class AudioSystem {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.enabled = true;
        this.muted = false;
        this.volume = 0.5;

        // Engine sound state
        this.engineOsc = null;
        this.engineGain = null;
        this.enginePlaying = false;
        this.targetEngineFreq = CONFIG.AUDIO.ENGINE_BASE;

        // Sound cache
        this.soundCache = new Map();

        this.init();
    }

    init() {
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.connect(this.ctx.destination);
            this.masterGain.gain.value = this.volume;

            // Criar oscilador do motor
            this.createEngineSound();
        } catch (e) {
            console.warn('Web Audio API not available:', e);
            this.enabled = false;
        }
    }

    createEngineSound() {
        if (!this.ctx) return;

        this.engineOsc = this.ctx.createOscillator();
        this.engineGain = this.ctx.createGain();

        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = CONFIG.AUDIO.ENGINE_BASE;
        this.engineOsc.connect(this.engineGain);

        this.engineGain.gain.value = 0;
        this.engineGain.connect(this.masterGain);

        this.engineOsc.start(0);
    }

    update(dt) {
        if (!this.enabled || !this.ctx || !this.engineOsc) return;

        // Update engine sound based on player speed
        if (this.game && this.game.player) {
            const player = this.game.player;
            const speed = player.velocity.length();
            const maxSpeed = player.maxSpeed * player.boostMultiplier;
            const speedRatio = Math.min(speed / maxSpeed, 1);

            // Frequência baseada na velocidade
            const freq = CONFIG.AUDIO.ENGINE_BASE + (CONFIG.AUDIO.ENGINE_MAX - CONFIG.AUDIO.ENGINE_BASE) * speedRatio;
            this.engineOsc.frequency.exponentialRampToValueAtTime(freq, this.ctx.currentTime + 0.1);

            // Volume baseado na aceleração
            const accel = player.acceleration.length();
            const targetVolume = Math.min(0.3 + speedRatio * 0.4, 0.7);
            this.engineGain.gain.exponentialRampToValueAtTime(targetVolume * this.volume, this.ctx.currentTime + 0.05);
        }
    }

    setGame(game) {
        this.game = game;
    }

    // Play one-shot sounds
    playTone(frequency, duration, type = 'sine', volume = 0.3, startTime = 0) {
        if (!this.enabled || !this.ctx || this.muted) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.value = frequency;
        osc.connect(gain);
        gain.connect(this.masterGain);

        const now = this.ctx.currentTime + startTime;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(volume * this.volume, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

        osc.start(now);
        osc.stop(now + duration + 0.1);
    }

    playChord(frequencies, duration, type = 'sine', volume = 0.2) {
        frequencies.forEach((freq, i) => {
            this.playTone(freq, duration, type, volume, i * 0.05);
        });
    }

    // Game sounds
    playCollision() {
        this.playTone(CONFIG.AUDIO.COLLISION, 0.15, 'square', 0.4);
        this.playTone(CONFIG.AUDIO.COLLISION * 0.5, 0.2, 'sawtooth', 0.2, 0.02);
    }

    playPowerup(type) {
        const freq = CONFIG.AUDIO.POWERUP;
        this.playTone(freq, 0.15, 'sine', 0.3);
        this.playTone(freq * 2, 0.1, 'sine', 0.15, 0.05);
        this.playTone(freq * 3, 0.08, 'sine', 0.1, 0.1);
    }

    playBoost() {
        this.playTone(CONFIG.AUDIO.BOOST, 0.1, 'square', 0.4);
        this.playTone(CONFIG.AUDIO.BOOST * 1.5, 0.15, 'sawtooth', 0.2, 0.03);
    }

    playShield() {
        this.playTone(CONFIG.AUDIO.SHIELD, 0.2, 'sine', 0.3);
        this.playTone(CONFIG.AUDIO.SHIELD * 1.5, 0.15, 'sine', 0.2, 0.05);
    }

    playCheckpoint() {
        this.playTone(600, 0.08, 'sine', 0.2);
        this.playTone(800, 0.08, 'sine', 0.15, 0.05);
    }

    playLapComplete() {
        this.playChord([523, 659, 784], 0.3, 'sine', 0.25);
    }

    playLevelComplete() {
        this.playChord([523, 659, 784, 1047], 0.5, 'sine', 0.3);
    }

    playVictory() {
        CONFIG.AUDIO.VICTORY.forEach((freq, i) => {
            this.playTone(freq, 0.4, 'triangle', 0.3, i * 0.15);
        });
        // Arpeggio final
        setTimeout(() => {
            this.playChord([1047, 1319, 1568, 2093], 0.8, 'sine', 0.2);
        }, 600);
    }

    playGameOver() {
        this.playChord([392, 330, 294, 262], 0.6, 'sawtooth', 0.3);
    }

    // Engine control
    setEnginePlaying(playing) {
        if (!this.engineGain) return;
        if (playing && !this.enginePlaying) {
            this.engineGain.gain.value = 0.1 * this.volume;
            this.enginePlaying = true;
        } else if (!playing && this.enginePlaying) {
            this.engineGain.gain.value = 0;
            this.enginePlaying = false;
        }
    }

    // Volume control
    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
        if (this.masterGain) this.masterGain.gain.value = this.volume;
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : this.volume;
        return this.muted;
    }

    pause() {
        if (this.ctx) this.ctx.suspend();
        this.setEnginePlaying(false);
    }

    resume() {
        if (this.ctx) this.ctx.resume();
        if (this.game?.state === 'playing') this.setEnginePlaying(true);
    }
}