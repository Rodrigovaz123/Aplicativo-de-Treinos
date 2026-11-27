// Power-ups coletáveis

import { Entity } from './Entity.js';
import { CONFIG } from '../utils/constants.js';
import { Vector2 } from '../utils/Vector2.js';

export class PowerUp extends Entity {
    constructor(x, y) {
        super(x, y);

        this.type = 'boost';
        this.config = CONFIG.POWERUP.TYPES.boost;
        this.radius = CONFIG.POWERUP.RADIUS;
        this.collisionRadius = CONFIG.POWERUP.RADIUS * 1.5; // Maior para facilitar coleta
        this.mass = 0.1;
        this.friction = 0.98;

        this.animTime = Math.random() * Math.PI * 2;
        this.floatOffset = 0;
        this.floatSpeed = 2 + Math.random();
        this.rotationSpeed = (Math.random() - 0.5) * 2;
        this.collected = false;
        this.respawnTimer = 0;
        this.shouldRespawn = false;
        this.blinking = false;
        this.blinkTimer = 0;

        this.addTag('powerup');
    }

    init(track) {
        // Escolher tipo aleatório
        const types = Object.keys(CONFIG.POWERUP.TYPES);
        this.type = types[Math.floor(Math.random() * types.length)];
        this.config = CONFIG.POWERUP.TYPES[this.type];

        // Garantir que está na pista
        if (track && !track.isOnTrack(this.position.x, this.position.y)) {
            let closest = track.centerline[0];
            let minDist = Infinity;
            for (const pt of track.centerline) {
                const d = pt.distance(this.position);
                if (d < minDist) {
                    minDist = d;
                    closest = pt;
                }
            }
            this.position.copy(closest);
        }

        this.active = true;
        this.visible = true;
        this.collected = false;
        this.shouldRespawn = false;
        this.respawnTimer = 0;
        this.blinking = false;
        this.blinkTimer = 0;
    }

    reset() {
        this.active = false;
        this.visible = false;
        this.collected = true;
    }

    update(dt) {
        super.update(dt);

        if (this.collected || !this.active) return;

        this.animTime += dt * this.floatSpeed;
        this.floatOffset = Math.sin(this.animTime) * 5;

        // Rotação suave
        this.angle += this.rotationSpeed * dt;

        // Blinking antes de despawn
        if (this.blinking) {
            this.blinkTimer -= dt;
            if (this.blinkTimer <= 0) {
                this.despawn();
            }
        } else if (this.shouldRespawn) {
            this.respawnTimer -= dt;
            if (this.respawnTimer <= 0) {
                this.respawn();
            }
        }
    }

    respawn() {
        if (this.game && this.game.track) {
            const positions = this.game.track.getPowerupPositions(1);
            if (positions.length > 0) {
                this.position.set(positions[0].x, positions[0].y);
                this.velocity.set(0, 0);
                this.active = true;
                this.visible = true;
                this.collected = false;
                this.shouldRespawn = false;
                this.blinking = false;
                this.animTime = Math.random() * Math.PI * 2;
            }
        }
    }

    despawn() {
        this.active = false;
        this.visible = false;
        this.collected = true;
        this.shouldRespawn = true;
        this.respawnTimer = CONFIG.POWERUP.RESPAWN_TIME;
    }

    collect(entity) {
        if (this.collected) return false;

        this.collected = true;
        this.active = false;
        this.visible = false;

        // Efeito de coleta
        this.game?.particles?.spawnPowerupCollect(this.position.x, this.position.y, this.config.color);
        this.game?.audio?.playPowerup(this.type);

        // Aplicar efeito
        if (entity && entity.onPowerup) {
            entity.onPowerup(this.type);
        }

        // Respawn depois
        this.shouldRespawn = true;
        this.respawnTimer = CONFIG.POWERUP.RESPAWN_TIME;

        return true;
    }

    // Iniciar blink (quando nível acaba, por exemplo)
    startBlink() {
        this.blinking = true;
        this.blinkTimer = CONFIG.POWERUP.BLINK_TIME;
    }

    render(ctx, camera) {
        if (!this.visible || this.collected) return;

        // Blink effect
        if (this.blinking) {
            const blinkRate = 10; // Hz
            if (Math.floor(this.blinkTimer * blinkRate) % 2 === 0) return;
        }

        const screenPos = camera.worldToScreen(this.position);
        screenPos.y += this.floatOffset * camera.zoom;
        const screenRadius = this.radius * camera.zoom;

        if (screenRadius < 3) return;

        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.rotate(this.angle);

        // Glow
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, screenRadius * 1.5);
        gradient.addColorStop(0, this.config.color + '80');
        gradient.addColorStop(1, this.config.color + '00');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(0, 0, screenRadius * 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Outer ring
        ctx.strokeStyle = this.config.color;
        ctx.lineWidth = 2 * camera.zoom;
        ctx.beginPath();
        ctx.arc(0, 0, screenRadius * 1.1, 0, Math.PI * 2);
        ctx.stroke();

        // Inner shape based on type
        ctx.fillStyle = this.config.color;
        this.renderIcon(ctx, screenRadius);

        // Icon text
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${screenRadius * 0.9}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.config.icon, 0, screenRadius * 0.1);

        ctx.restore();
    }

    renderIcon(ctx, r) {
        switch (this.type) {
            case 'boost':
                // Relâmpago
                ctx.beginPath();
                ctx.moveTo(0, -r);
                ctx.lineTo(-r * 0.4, -r * 0.2);
                ctx.lineTo(r * 0.1, -r * 0.2);
                ctx.lineTo(0, r);
                ctx.lineTo(r * 0.4, r * 0.2);
                ctx.lineTo(-r * 0.1, r * 0.2);
                ctx.closePath();
                ctx.fill();
                break;
            case 'shield':
                // Escudo
                ctx.beginPath();
                ctx.moveTo(0, -r);
                ctx.lineTo(r * 0.8, -r * 0.3);
                ctx.lineTo(r * 0.8, r * 0.5);
                ctx.lineTo(0, r * 0.9);
                ctx.lineTo(-r * 0.8, r * 0.5);
                ctx.lineTo(-r * 0.8, -r * 0.3);
                ctx.closePath();
                ctx.fill();
                break;
            case 'points':
                // Estrela
                ctx.beginPath();
                for (let i = 0; i < 5; i++) {
                    const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
                    const outer = r;
                    const inner = r * 0.4;
                    const outerX = Math.cos(angle) * outer;
                    const outerY = Math.sin(angle) * outer;
                    const innerAngle = angle + Math.PI / 5;
                    const innerX = Math.cos(innerAngle) * inner;
                    const innerY = Math.sin(innerAngle) * inner;
                    if (i === 0) ctx.moveTo(outerX, outerY);
                    else ctx.lineTo(outerX, outerY);
                    ctx.lineTo(innerX, innerY);
                }
                ctx.closePath();
                ctx.fill();
                break;
            case 'repair':
                // Cruz/heart
                ctx.beginPath();
                ctx.arc(-r * 0.3, -r * 0.3, r * 0.35, 0, Math.PI * 2);
                ctx.arc(r * 0.3, -r * 0.3, r * 0.35, 0, Math.PI * 2);
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(-r * 0.6, 0);
                ctx.lineTo(0, r * 0.7);
                ctx.lineTo(r * 0.6, 0);
                ctx.lineTo(0, -r * 0.3);
                ctx.closePath();
                ctx.fill();
                break;
        }
    }
}