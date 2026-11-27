// Sistema de colisão

import { CONFIG } from '../utils/constants.js';

export class CollisionSystem {
    constructor(game) {
        this.game = game;
    }

    update(dt) {
        if (!this.game.player) return;

        const player = this.game.player;

        // Player vs Opponents
        for (const opp of this.game.opponents.getActive()) {
            if (player.checkCollision(opp)) {
                this.resolveEntityCollision(player, opp);
            }
        }

        // Player vs Obstacles
        for (const obs of this.game.obstacles.getActive()) {
            if (player.checkCollision(obs)) {
                this.handlePlayerObstacle(player, obs);
            }
        }

        // Player vs Power-ups
        for (const pu of this.game.powerups.getActive()) {
            if (player.checkCollision(pu)) {
                pu.collect(player);
            }
        }

        // Opponents vs Obstacles
        for (const opp of this.game.opponents.getActive()) {
            for (const obs of this.game.obstacles.getActive()) {
                if (opp.checkCollision(obs)) {
                    this.resolveEntityCollision(opp, obs);
                    opp.onHit();
                }
            }
        }

        // Opponents vs Power-ups
        for (const opp of this.game.opponents.getActive()) {
            for (const pu of this.game.powerups.getActive()) {
                if (opp.checkCollision(pu)) {
                    // Opponents não coletam, apenas empurram
                    this.resolveEntityCollision(opp, pu, 0.5);
                }
            }
        }

        // Track boundaries
        this.checkTrackBoundaries(player);
        for (const opp of this.game.opponents.getActive()) {
            this.checkTrackBoundaries(opp);
        }
    }

    resolveEntityCollision(a, b, restitutionMult = 1) {
        // Usar o método da Entity mas com restitution customizado
        const originalRestitutionA = a.restitution;
        const originalRestitutionB = b.restitution;
        a.restitution *= restitutionMult;
        b.restitution *= restitutionMult;

        const result = a.resolveCollision(b);

        a.restitution = originalRestitutionA;
        b.restitution = originalRestitutionB;

        return result;
    }

    handlePlayerObstacle(player, obstacle) {
        if (obstacle.type === 'cone') {
            // Cones: derrubar, slow leve
            if (!player.invulnerable && !player.shieldActive) {
                player.onHit(0, obstacle.config.slow);
                this.game.addScore(CONFIG.SCORING.OBSTACLE_HIT);
            }
            obstacle.onHit(player);
        } else if (obstacle.type === 'barrier') {
            // Barreiras: parar, dano
            if (!player.invulnerable && !player.shieldActive) {
                player.onHit(obstacle.config.damage, 0.5);
                this.game.addScore(CONFIG.SCORING.OBSTACLE_HIT);
            }
            // Empurrar jogador para fora
            this.pushOutOfObstacle(player, obstacle);
        } else if (obstacle.type === 'oil') {
            // Óleo: deslizar
            player.velocity.mul(1 - obstacle.config.slow);
            player.angularVelocity *= 0.5;
            // Partículas de deslize
            this.game.particles.spawnSlip(player.position.x, player.position.y);
        } else if (obstacle.type === 'hole') {
            // Buraco: dano forte
            if (!player.invulnerable && !player.shieldActive) {
                player.onHit(obstacle.config.damage, 0.8);
                this.game.addScore(CONFIG.SCORING.OBSTACLE_HIT);
            }
            this.pushOutOfObstacle(player, obstacle);
        }
    }

    pushOutOfObstacle(entity, obstacle) {
        const dx = entity.position.x - obstacle.position.x;
        const dy = entity.position.y - obstacle.position.y;
        const dist = Math.hypot(dx, dy);
        const minDist = entity.collisionRadius + obstacle.collisionRadius;

        if (dist > 0 && dist < minDist) {
            const push = (minDist - dist + 2) / dist;
            entity.position.x += dx * push;
            entity.position.y += dy * push;
            // Refletir velocidade
            const nx = dx / dist;
            const ny = dy / dist;
            const dot = entity.velocity.x * nx + entity.velocity.y * ny;
            if (dot < 0) {
                entity.velocity.x -= dot * nx * 1.5;
                entity.velocity.y -= dot * ny * 1.5;
            }
        }
    }

    checkTrackBoundaries(entity) {
        const track = this.game.track;
        if (!track) return;

        // Verificar se está fora da pista (fora do outer boundary ou dentro do inner)
        const onTrack = track.isOnTrack(entity.position.x, entity.position.y);

        if (!onTrack) {
            // Empurrar de volta para a pista
            this.pushToTrack(entity, track);
        }
    }

    pushToTrack(entity, track) {
        // Encontrar ponto mais próximo na centerline
        let closest = track.centerline[0];
        let minDist = Infinity;
        for (const pt of track.centerline) {
            const d = pt.distance(entity.position);
            if (d < minDist) {
                minDist = d;
                closest = pt;
            }
        }

        // Mover suavemente para o centro da pista
        const toCenter = closest.clone().sub(entity.position);
        const dist = toCenter.length();
        if (dist > 5) {
            entity.position.addScaled(toCenter.normalized(), Math.min(dist * 0.1, 50));
        }

        // Reduzir velocidade na grama
        entity.velocity.mul(0.95);
    }

    // Broad phase: spatial hashing para otimização (futuro)
    // Por enquanto O(n²) é aceitável para ~20 entidades
}