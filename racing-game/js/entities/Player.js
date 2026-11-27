// Carro do jogador

import { Entity } from './Entity.js';
import { CONFIG } from '../utils/constants.js';
import { input } from '../systems/Input.js';
import { Vector2 } from '../utils/Vector2.js';

export class Player extends Entity {
    constructor(x, y) {
        super(x, y);

        this.radius = CONFIG.PLAYER.RADIUS;
        this.collisionRadius = CONFIG.PLAYER.COLLISION_RADIUS;
        this.mass = CONFIG.PLAYER.MASS;
        this.friction = 0.95;
        this.restitution = 0.2;

        this.maxSpeed = CONFIG.PLAYER.MAX_SPEED;
        this.accelForce = CONFIG.PLAYER.ACCELERATION;
        this.brakeForce = CONFIG.PLAYER.BRAKE_FORCE;
        this.reverseSpeed = CONFIG.PLAYER.REVERSE_SPEED;
        this.turnSpeed = CONFIG.PLAYER.TURN_SPEED;
        this.driftFactor = CONFIG.PLAYER.DRIFT_FACTOR;

        this.boostMultiplier = 1;
        this.invulnerable = false;
        this.invulnerableTimer = 0;

        // Visual
        this.color = CONFIG.COLORS.PLAYER;
        this.boostColor = CONFIG.COLORS.PLAYER_BOOST;
        this.shieldColor = CONFIG.COLORS.PLAYER_SHIELD;
        this.engineParticleTimer = 0;
        this.driftAngle = 0;

        // Stats
        this.lapsCompleted = 0;
        this.checkpointsPassed = 0;
        this.totalTime = 0;
        this.bestLapTime = Infinity;
        this.currentLapTime = 0;
        this.racePosition = 1;

        this.addTag('player');
    }

    init() {
        this.active = true;
        this.visible = true;
        this.velocity.set(0, 0);
        this.angle = -Math.PI / 2; // Apontando para cima
        this.boostMultiplier = 1;
        this.invulnerable = false;
    }

    reset() {
        this.init();
    }

    update(dt) {
        super.update(dt);

        // Input handling
        this.handleInput(dt);

        // Physics: drift
        this.updateDrift(dt);

        // Invulnerability timer
        if (this.invulnerableTimer > 0) {
            this.invulnerableTimer -= dt;
            if (this.invulnerableTimer <= 0) {
                this.invulnerable = false;
            }
        }

        // Engine particles
        this.engineParticleTimer -= dt;
        if (this.engineParticleTimer <= 0 && this.velocity.length() > 50) {
            this.spawnEngineParticles();
            this.engineParticleTimer = 0.05;
        }

        // Clamp velocity
        const maxSpeed = this.maxSpeed * this.boostMultiplier;
        const speed = this.velocity.length();
        if (speed > maxSpeed) {
            this.velocity.normalize().mul(maxSpeed);
        }

        // Update drift visual
        this.driftAngle *= 0.9;
    }

    handleInput(dt) {
        const accelerating = input.isAccelerating();
        const braking = input.isBraking();
        const turningLeft = input.isTurningLeft();
        const turningRight = input.isTurningRight();
        const boostPressed = input.updateBoostEdge();

        // Forward/backward acceleration
        const forward = Vector2.fromAngle(this.angle);
        const right = Vector2.fromAngle(this.angle + Math.PI / 2);

        if (accelerating) {
            this.applyForce(forward.multiplied(this.accelForce * this.boostMultiplier));
        }
        if (braking) {
            const speed = this.velocity.length();
            if (speed > 10) {
                // Brake
                const brakeDir = this.velocity.clone().normalize().mul(-1);
                this.applyForce(brakeDir.multiplied(this.brakeForce));
            } else {
                // Reverse
                this.applyForce(forward.multiplied(-this.accelForce * 0.5));
            }
        }

        // Turning - only when moving
        const speed = this.velocity.length();
        if (speed > 5) {
            let turnInput = 0;
            if (turningLeft) turnInput -= 1;
            if (turningRight) turnInput += 1;

            if (turnInput !== 0) {
                // Turn rate baseado na velocidade (mais lento em alta velocidade)
                const speedFactor = Math.max(0.3, 1 - speed / this.maxSpeed);
                const turnRate = this.turnSpeed * speedFactor * turnInput;
                this.angularVelocity = turnRate;

                // Drift lateral force
                const lateralForce = right.multiplied(turnInput * this.driftFactor * speed * 0.5);
                this.applyForce(lateralForce);
            } else {
                this.angularVelocity *= 0.9;
            }
        } else {
            this.angularVelocity *= 0.95;
        }

        // Boost (handled by game, just visual feedback here)
        // Input boost is handled in game.js via input.updateBoostEdge()
    }

    updateDrift(dt) {
        // Calcular ângulo de drift (diferença entre velocidade e orientação)
        if (this.velocity.length() > 10) {
            const velAngle = this.velocity.angle();
            let diff = velAngle - this.angle;
            // Normalizar para -PI a PI
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            this.driftAngle = diff * 0.5;
        }
    }

    spawnEngineParticles() {
        if (!this.game) return;
        const backPos = Vector2.fromAngle(this.angle + Math.PI).setLength(this.radius * 0.8);
        backPos.add(this.position);

        // Fumaça
        for (let i = 0; i < 2; i++) {
            this.game.particles.spawnSmoke(
                backPos.x + (Math.random() - 0.5) * 8,
                backPos.y + (Math.random() - 0.5) * 8,
                this.velocity.angle() + Math.PI + (Math.random() - 0.5) * 0.5
            );
        }

        // Faíscas se boost
        if (this.boostMultiplier > 1) {
            for (let i = 0; i < 3; i++) {
                this.game.particles.spawnSpark(
                    backPos.x,
                    backPos.y,
                    this.velocity.angle() + Math.PI + (Math.random() - 0.5) * 0.3
                );
            }
        }
    }

    // Colisão com parede/obstáculo
    onHit(damage = 1, slowFactor = 0) {
        if (this.invulnerable || this.shieldActive) return false;

        this.velocity.mul(1 - (slowFactor || 0.3));
        this.invulnerable = true;
        this.invulnerableTimer = CONFIG.PLAYER.INVULNERABLE_TIME;

        // Shake camera
        this.game?.camera?.shake(8, 0.2);

        // Partículas de impacto
        this.game?.particles?.spawnImpact(this.position.x, this.position.y, this.velocity.angle());

        // Som
        this.game?.audio?.playCollision();

        return true;
    }

    // Coletar power-up
    onPowerup(type) {
        this.game?.activatePowerup(type);
    }

    render(ctx, camera) {
        if (!this.visible) return;

        const screenPos = camera.worldToScreen(this.position);
        const screenRadius = this.radius * camera.zoom;

        if (screenRadius < 1) return;

        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(this.angle);

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(0, 4 * camera.zoom, screenRadius * 0.9, screenRadius * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Car body
        const bodyColor = this.boostMultiplier > 1 ? this.boostColor : this.color;
        ctx.fillStyle = bodyColor;

        // Corpo principal (retângulo arredondado)
        const w = screenRadius * 1.3;
        const h = screenRadius * 2.2;
        ctx.beginPath();
        this.roundRect(ctx, -w/2, -h/2, w, h, screenRadius * 0.3);
        ctx.fill();

        // Detalhes do carro
        // Capô
        ctx.fillStyle = this.adjustColor(bodyColor, -30);
        ctx.beginPath();
        this.roundRect(ctx, -w/2 + 2, -h/2 + 2, w - 4, h * 0.4, screenRadius * 0.2);
        ctx.fill();

        // Janelas
        ctx.fillStyle = 'rgba(30, 50, 80, 0.8)';
        ctx.beginPath();
        this.roundRect(ctx, -w/2 + 4, -h/2 + 4, w - 8, h * 0.35, screenRadius * 0.15);
        ctx.fill();

        // Faróis
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(-w/2 + 4, -h/2 + 6, screenRadius * 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(w/2 - 4, -h/2 + 6, screenRadius * 0.15, 0, Math.PI * 2);
        ctx.fill();

        // Luzes traseiras
        ctx.fillStyle = '#ff3333';
        ctx.beginPath();
        ctx.arc(-w/2 + 4, h/2 - 6, screenRadius * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(w/2 - 4, h/2 - 6, screenRadius * 0.12, 0, Math.PI * 2);
        ctx.fill();

        // Boost effect
        if (this.boostMultiplier > 1) {
            const time = Date.now() * 0.01;
            ctx.fillStyle = `rgba(255, 204, 0, ${0.5 + Math.sin(time) * 0.3})`;
            ctx.beginPath();
            ctx.moveTo(-w/2, h/2);
            ctx.lineTo(0, h/2 + 15 * camera.zoom + Math.sin(time * 2) * 5);
            ctx.lineTo(w/2, h/2);
            ctx.fill();
        }

        // Shield effect
        if (this.invulnerable || this.shieldActive) {
            const time = Date.now() * 0.005;
            ctx.strokeStyle = `rgba(0, 212, 255, ${0.4 + Math.sin(time) * 0.2})`;
            ctx.lineWidth = 2 * camera.zoom;
            ctx.beginPath();
            ctx.arc(0, 0, screenRadius * 1.5 + Math.sin(time) * 3, 0, Math.PI * 2);
            ctx.stroke();
        }

        // Drift lines
        if (Math.abs(this.driftAngle) > 0.1 && this.velocity.length() > 80) {
            ctx.strokeStyle = `rgba(255,255,255,${Math.min(Math.abs(this.driftAngle), 0.5)})`;
            ctx.lineWidth = 1 * camera.zoom;
            ctx.setLineDash([5 * camera.zoom, 5 * camera.zoom]);
            ctx.beginPath();
            ctx.moveTo(-w/2, h/2);
            ctx.lineTo(-w/2 - Math.sin(this.driftAngle) * 20, h/2 + 10);
            ctx.moveTo(w/2, h/2);
            ctx.lineTo(w/2 - Math.sin(this.driftAngle) * 20, h/2 + 10);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        ctx.restore();
    }

    // Helper: rounded rect
    roundRect(ctx, x, y, w, h, r) {
        r = Math.min(r, w/2, h/2);
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    // Ajustar cor (brilho)
    adjustColor(color, amount) {
        // Simple hex adjustment
        const hex = color.replace('#', '');
        const r = Math.max(0, Math.min(255, parseInt(hex.substr(0, 2), 16) + amount));
        const g = Math.max(0, Math.min(255, parseInt(hex.substr(2, 2), 16) + amount));
        const b = Math.max(0, Math.min(255, parseInt(hex.substr(4, 2), 16) + amount));
        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }
}