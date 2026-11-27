// Obstáculos na pista

import { Entity } from './Entity.js';
import { CONFIG } from '../utils/constants.js';
import { Vector2 } from '../utils/Vector2.js';

export class Obstacle extends Entity {
    constructor(x, y) {
        super(x, y);

        this.type = 'cone';
        this.config = CONFIG.OBSTACLE.TYPES.cone;
        this.respawnTimer = 0;
        this.shouldRespawn = false;
        this.animTime = Math.random() * Math.PI * 2;

        this.addTag('obstacle');
    }

    init(track, levelConfig) {
        // Escolher tipo baseado no nível
        const types = Object.keys(CONFIG.OBSTACLE.TYPES);
        const typeWeights = {
            cone: 0.5,
            barrier: 0.2,
            oil: 0.15,
            hole: 0.15,
        };

        // Ajustar pesos por nível
        if (levelConfig.id >= 2) {
            typeWeights.barrier = 0.3;
            typeWeights.oil = 0.2;
            typeWeights.hole = 0.2;
        }
        if (levelConfig.id >= 3) {
            typeWeights.barrier = 0.35;
            typeWeights.oil = 0.25;
            typeWeights.hole = 0.25;
            typeWeights.cone = 0.15;
        }

        // Seleção ponderada
        let rand = Math.random();
        for (const [type, weight] of Object.entries(typeWeights)) {
            rand -= weight;
            if (rand <= 0) {
                this.type = type;
                break;
            }
        }

        this.config = CONFIG.OBSTACLE.TYPES[this.type];
        this.radius = this.config.radius;
        this.collisionRadius = this.config.radius;
        this.mass = this.type === 'cone' ? 0.5 : 10;
        this.restitution = this.type === 'cone' ? 0.1 : 0.01;
        this.friction = 0.9;

        // Garantir que está na pista
        this.snapToTrack(track);

        this.active = true;
        this.visible = true;
        this.shouldRespawn = false;
        this.respawnTimer = 0;
    }

    snapToTrack(track) {
        // Se fora da pista, mover para o ponto mais próximo na pista
        if (!track.isOnTrack(this.position.x, this.position.y)) {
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
    }

    update(dt) {
        super.update(dt);
        this.animTime += dt * 2;

        if (this.shouldRespawn) {
            this.respawnTimer -= dt;
            if (this.respawnTimer <= 0) {
                this.respawn();
            }
        }

        // Animação de óleo (pulsar)
        if (this.type === 'oil') {
            this.animTime += dt * 3;
        }
    }

    respawn() {
        if (this.game && this.game.track) {
            const positions = this.game.track.getObstaclePositions(1);
            if (positions.length > 0) {
                this.position.set(positions[0].x, positions[0].y);
                this.velocity.set(0, 0);
                this.active = true;
                this.visible = true;
                this.shouldRespawn = false;
            }
        }
    }

    onHit(entity) {
        if (this.type === 'cone') {
            // Cones são derrubados
            this.shouldRespawn = true;
            this.respawnTimer = CONFIG.OBSTACLE.RESPAWN_TIME;
            this.active = false;
            this.visible = false;

            // Efeito visual
            this.game?.particles?.spawnConeHit(this.position.x, this.position.y);
            this.game?.audio?.playCollision();
        } else if (this.type === 'oil') {
            // Óleo não desaparece, apenas escorrega
        }
        // Barreiras e buracos não desaparecem
    }

    render(ctx, camera) {
        if (!this.visible) return;

        const screenPos = camera.worldToScreen(this.position);
        const screenRadius = this.radius * camera.zoom;

        if (screenRadius < 2) return;

        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);

        switch (this.type) {
            case 'cone':
                this.renderCone(ctx, screenRadius);
                break;
            case 'barrier':
                this.renderBarrier(ctx, screenRadius);
                break;
            case 'oil':
                this.renderOil(ctx, screenRadius);
                break;
            case 'hole':
                this.renderHole(ctx, screenRadius);
                break;
        }

        ctx.restore();
    }

    renderCone(ctx, r) {
        // Cone laranja listrado
        ctx.fillStyle = this.config.color;
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(-r * 0.7, r * 0.8);
        ctx.lineTo(r * 0.7, r * 0.8);
        ctx.closePath();
        ctx.fill();

        // Listras brancas
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.3);
        ctx.lineTo(-r * 0.4, r * 0.2);
        ctx.lineTo(r * 0.4, r * 0.2);
        ctx.closePath();
        ctx.fill();

        // Base
        ctx.fillStyle = '#cc4400';
        ctx.beginPath();
        ctx.arc(0, r * 0.8, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
    }

    renderBarrier(ctx, r) {
        // Barreira de pneus/concreto
        ctx.fillStyle = '#444';
        ctx.fillRect(-r, -r * 0.5, r * 2, r);

        // Listras vermelho/branco
        ctx.fillStyle = '#fff';
        for (let i = -1; i <= 1; i++) {
            ctx.fillRect(-r + i * r * 0.8, -r * 0.5, r * 0.4, r);
        }
        ctx.fillStyle = '#cc0000';
        for (let i = 0; i <= 1; i++) {
            ctx.fillRect(-r + 0.4 + i * r * 0.8, -r * 0.5, r * 0.4, r);
        }
    }

    renderOil(ctx, r) {
        // Mancha de óleo iridescente
        const time = this.animTime;
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        gradient.addColorStop(0, `rgba(20, 20, 40, ${0.6 + Math.sin(time) * 0.2})`);
        gradient.addColorStop(0.5, `rgba(60, 30, 80, ${0.4 + Math.sin(time * 1.3) * 0.1})`);
        gradient.addColorStop(1, 'rgba(10, 10, 20, 0.1)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.2, r * 0.8, Math.sin(time * 0.5) * 0.2, 0, Math.PI * 2);
        ctx.fill();

        // Reflexos
        ctx.strokeStyle = 'rgba(100, 100, 150, 0.3)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 3; i++) {
            const angle = time + i * 2;
            ctx.beginPath();
            ctx.arc(
                Math.cos(angle) * r * 0.4,
                Math.sin(angle) * r * 0.3,
                r * 0.3, 0, Math.PI * 2
            );
            ctx.stroke();
        }
    }

    renderHole(ctx, r) {
        // Buraco escuro com borda quebrada
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        gradient.addColorStop(0, '#000');
        gradient.addColorStop(0.5, '#111');
        gradient.addColorStop(1, '#222');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        // Forma irregular
        for (let i = 0; i < 8; i++) {
            const angle = (i / 8) * Math.PI * 2;
            const radius = r * (0.8 + Math.sin(this.animTime * 2 + i) * 0.15);
            const x = Math.cos(angle) * radius;
            const y = Math.sin(angle) * radius;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();

        // Borda
        ctx.strokeStyle = '#333';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}