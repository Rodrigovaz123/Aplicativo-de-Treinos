// Carros adversários com IA baseada em waypoints

import { Entity } from './Entity.js';
import { CONFIG } from '../utils/constants.js';
import { Vector2 } from '../utils/Vector2.js';

export class Opponent extends Entity {
    constructor(x, y) {
        super(x, y);

        this.radius = CONFIG.PLAYER.RADIUS;
        this.collisionRadius = CONFIG.PLAYER.COLLISION_RADIUS;
        this.mass = CONFIG.PLAYER.MASS;
        this.friction = 0.96;
        this.restitution = 0.3;

        // AI
        this.waypoints = [];
        this.currentWaypoint = 0;
        this.waypointRadius = CONFIG.OPPONENT.WAYPOINT_RADIUS;
        this.avoidRadius = CONFIG.OPPONENT.AVOID_RADIUS;
        this.avoidForce = CONFIG.OPPONENT.AVOID_FORCE;

        // Personality
        this.personality = 'balanced';
        this.maxSpeed = CONFIG.OPPONENT.BASE_MAX_SPEED;
        this.accelForce = CONFIG.OPPONENT.BASE_ACCELERATION;
        this.turnSpeed = CONFIG.OPPONENT.TURN_SPEED;

        // State
        this.stuckTimer = 0;
        this.lastPosition = new Vector2(0, 0);
        this.stuckThreshold = 5;
        this.recoveryMode = false;
        this.recoveryTimer = 0;

        // Racing
        this.lapsCompleted = 0;
        this.checkpointsPassed = 0;
        this.totalTime = 0;
        this.currentLapTime = 0;
        this.bestLapTime = Infinity;
        this.racePosition = 1;
        this.finished = false;

        // Visual
        this.color = CONFIG.COLORS.OPPONENT_BASE;
        this.engineParticleTimer = 0;

        this.addTag('opponent');
    }

    init(personality, waypoints, levelConfig) {
        this.personality = personality;
        this.waypoints = waypoints;
        this.currentWaypoint = 0;

        const p = CONFIG.OPPONENT.PERSONALITIES[personality] || CONFIG.OPPONENT.PERSONALITIES.balanced;
        this.maxSpeed = CONFIG.OPPONENT.BASE_MAX_SPEED * p.speedMult;
        this.accelForce = CONFIG.OPPONENT.BASE_ACCELERATION * p.speedMult;
        this.turnSpeed = CONFIG.OPPONENT.TURN_SPEED * p.turnMult;
        this.avoidForce = CONFIG.OPPONENT.AVOID_FORCE * p.avoidMult;

        // Cor baseada na personalidade
        switch (personality) {
            case 'aggressive': this.color = CONFIG.COLORS.OPPONENT_AGGRESSIVE; break;
            case 'defensive': this.color = CONFIG.COLORS.OPPONENT_DEFENSIVE; break;
            case 'erratic': this.color = CONFIG.COLORS.OPPONENT_ERRATIC; break;
            default: this.color = CONFIG.COLORS.OPPONENT_BASE;
        }

        this.active = true;
        this.visible = true;
        this.velocity.set(0, 0);
        this.angle = -Math.PI / 2;
        this.stuckTimer = 0;
        this.recoveryMode = false;
        this.finished = false;
        this.lapsCompleted = 0;
        this.checkpointsPassed = 0;
        this.totalTime = 0;
        this.currentLapTime = 0;
    }

    reset() {
        this.init(this.personality, this.waypoints, {});
    }

    update(dt) {
        if (this.finished) return;

        super.update(dt);
        this.totalTime += dt;
        this.currentLapTime += dt;

        // AI behavior
        this.updateAI(dt);

        // Stuck detection
        this.checkStuck(dt);

        // Engine particles
        this.engineParticleTimer -= dt;
        if (this.engineParticleTimer <= 0 && this.velocity.length() > 50) {
            this.spawnEngineParticles();
            this.engineParticleTimer = 0.08;
        }

        // Clamp velocity
        const speed = this.velocity.length();
        if (speed > this.maxSpeed) {
            this.velocity.normalize().mul(this.maxSpeed);
        }
    }

    updateAI(dt) {
        if (!this.waypoints.length) return;

        // Target waypoint
        const target = this.waypoints[this.currentWaypoint];
        const toTarget = target.clone().sub(this.position);
        const distToTarget = toTarget.length();

        // Check waypoint reached
        if (distToTarget < this.waypointRadius) {
            this.currentWaypoint = (this.currentWaypoint + 1) % this.waypoints.length;
            return;
        }

        // Desired direction
        const desiredAngle = toTarget.angle();
        let angleDiff = desiredAngle - this.angle;

        // Normalize angle diff
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        // Steering
        const maxTurn = this.turnSpeed * dt;
        const turn = Math.max(-maxTurn, Math.min(maxTurn, angleDiff * 3));
        this.angularVelocity = turn / dt;

        // Avoid obstacles and other cars
        const avoidForce = this.calculateAvoidance();
        this.applyForce(avoidForce);

        // Acceleration - slower when turning sharply
        const speed = this.velocity.length();
        const alignment = Math.cos(angleDiff);
        const targetSpeed = this.maxSpeed * Math.max(0.3, alignment);

        if (speed < targetSpeed) {
            const forward = Vector2.fromAngle(this.angle);
            this.applyForce(forward.multiplied(this.accelForce));
        } else if (speed > targetSpeed * 1.1) {
            // Brake slightly
            const brakeDir = this.velocity.clone().normalize().mul(-1);
            this.applyForce(brakeDir.multiplied(this.accelForce * 0.5));
        }

        // Recovery mode if stuck
        if (this.recoveryMode) {
            this.recoveryTimer -= dt;
            if (this.recoveryTimer <= 0) {
                this.recoveryMode = false;
            } else {
                // Reverse and turn
                this.angularVelocity = (Math.random() - 0.5) * 4;
                const backward = Vector2.fromAngle(this.angle + Math.PI);
                this.applyForce(backward.multiplied(this.accelForce * 0.8));
            }
        }
    }

    calculateAvoidance() {
        const avoid = new Vector2(0, 0);
        const avoidRadiusSq = this.avoidRadius * this.avoidRadius;

        // Avoid other opponents
        if (this.game) {
            for (const other of this.game.opponents.getActive()) {
                if (other === this || other.finished) continue;
                const dx = other.position.x - this.position.x;
                const dy = other.position.y - this.position.y;
                const distSq = dx * dx + dy * dy;

                if (distSq < avoidRadiusSq && distSq > 0.01) {
                    const dist = Math.sqrt(distSq);
                    const force = (this.avoidRadius - dist) / this.avoidRadius;
                    avoid.x -= (dx / dist) * force * this.avoidForce;
                    avoid.y -= (dy / dist) * force * this.avoidForce;
                }
            }

            // Avoid player
            if (this.game.player) {
                const dx = this.game.player.position.x - this.position.x;
                const dy = this.game.player.position.y - this.position.y;
                const distSq = dx * dx + dy * dy;
                if (distSq < avoidRadiusSq && distSq > 0.01) {
                    const dist = Math.sqrt(distSq);
                    const force = (this.avoidRadius - dist) / this.avoidRadius;
                    avoid.x -= (dx / dist) * force * this.avoidForce * 1.5;
                    avoid.y -= (dy / dist) * force * this.avoidForce * 1.5;
                }
            }

            // Avoid obstacles
            for (const obs of this.game.obstacles.getActive()) {
                const dx = obs.position.x - this.position.x;
                const dy = obs.position.y - this.position.y;
                const distSq = dx * dx + dy * dy;
                const combinedRadius = this.avoidRadius + obs.collisionRadius;
                if (distSq < combinedRadius * combinedRadius && distSq > 0.01) {
                    const dist = Math.sqrt(distSq);
                    const force = (combinedRadius - dist) / combinedRadius;
                    avoid.x -= (dx / dist) * force * this.avoidForce;
                    avoid.y -= (dy / dist) * force * this.avoidForce;
                }
            }
        }

        return avoid;
    }

    checkStuck(dt) {
        const moved = this.position.distance(this.lastPosition);
        this.lastPosition.copy(this.position);

        if (moved < this.stuckThreshold * dt) {
            this.stuckTimer += dt;
            if (this.stuckTimer > 2 && !this.recoveryMode) {
                this.recoveryMode = true;
                this.recoveryTimer = 1 + Math.random() * 2;
                this.stuckTimer = 0;
            }
        } else {
            this.stuckTimer = 0;
        }
    }

    spawnEngineParticles() {
        if (!this.game) return;
        const backPos = Vector2.fromAngle(this.angle + Math.PI).setLength(this.radius * 0.8);
        backPos.add(this.position);

        for (let i = 0; i < 1; i++) {
            this.game.particles.spawnSmoke(
                backPos.x + (Math.random() - 0.5) * 6,
                backPos.y + (Math.random() - 0.5) * 6,
                this.velocity.angle() + Math.PI + (Math.random() - 0.5) * 0.4
            );
        }
    }

    updateCheckpoints(track, dt) {
        if (this.finished || !track.checkpoints.length) return;

        const nextCP = track.checkpoints[this.checkpointsPassed % track.checkpoints.length];
        if (nextCP && this.checkCollision(nextCP)) {
            this.checkpointsPassed++;

            if (this.checkpointsPassed % track.checkpoints.length === 0) {
                this.completeLap();
            }
        }
    }

    completeLap() {
        this.lapsCompleted++;
        this.lapTimes = this.lapTimes || [];
        this.lapTimes.push(this.currentLapTime);
        if (this.currentLapTime < this.bestLapTime) this.bestLapTime = this.currentLapTime;
        this.currentLapTime = 0;

        const levelConfig = this.game?.levelManager?.levelConfig;
        if (levelConfig && this.lapsCompleted >= levelConfig.laps) {
            this.finished = true;
            this.game?.finishPositions?.push(this);
        }
    }

    onHit() {
        // Opponents don't get invulnerable, just bounce
        this.stuckTimer = 0;
        this.recoveryMode = true;
        this.recoveryTimer = 0.5;
    }

    render(ctx, camera) {
        if (!this.visible || this.finished) return;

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
        ctx.fillStyle = this.color;
        const w = screenRadius * 1.2;
        const h = screenRadius * 2;
        ctx.beginPath();
        this.roundRect(ctx, -w/2, -h/2, w, h, screenRadius * 0.25);
        ctx.fill();

        // Roof
        ctx.fillStyle = this.adjustColor(this.color, -40);
        ctx.beginPath();
        this.roundRect(ctx, -w/2 + 3, -h/2 + 3, w - 6, h * 0.4, screenRadius * 0.15);
        ctx.fill();

        // Windows
        ctx.fillStyle = 'rgba(30, 50, 80, 0.7)';
        ctx.beginPath();
        this.roundRect(ctx, -w/2 + 4, -h/2 + 5, w - 8, h * 0.3, screenRadius * 0.1);
        ctx.fill();

        // Taillights
        ctx.fillStyle = '#ff3333';
        ctx.beginPath();
        ctx.arc(-w/2 + 4, h/2 - 5, screenRadius * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(w/2 - 4, h/2 - 5, screenRadius * 0.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r) {
        r = Math.min(r, w/2, h/2);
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

    adjustColor(color, amount) {
        const hex = color.replace('#', '');
        const r = Math.max(0, Math.min(255, parseInt(hex.substr(0, 2), 16) + amount));
        const g = Math.max(0, Math.min(255, parseInt(hex.substr(2, 2), 16) + amount));
        const b = Math.max(0, Math.min(255, parseInt(hex.substr(4, 2), 16) + amount));
        return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    }
}