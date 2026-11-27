// Classe base para todas as entidades do jogo

import { Vector2 } from '../utils/Vector2.js';

export class Entity {
    constructor(x = 0, y = 0) {
        this.position = new Vector2(x, y);
        this.velocity = new Vector2(0, 0);
        this.acceleration = new Vector2(0, 0);
        this.angle = 0;
        this.angularVelocity = 0;

        this.radius = 10;
        this.collisionRadius = 10;
        this.mass = 1;
        this.restitution = 0.3; // elasticidade
        this.friction = 0.98;

        this.active = true;
        this.visible = true;
        this.layer = 0; // ordem de renderização

        // Timers
        this.timers = new Map();

        // Tags para identificação
        this.tags = new Set();

        // Callbacks
        this.onCollision = null;
        this.onDestroy = null;
    }

    // Adicionar tag
    addTag(tag) { this.tags.add(tag); return this; }
    hasTag(tag) { return this.tags.has(tag); }
    removeTag(tag) { this.tags.delete(tag); return this; }

    // Timers
    setTimer(name, duration, callback, repeat = false) {
        this.timers.set(name, { time: duration, duration, callback, repeat, active: true });
    }
    clearTimer(name) { this.timers.delete(name); }
    getTimer(name) { return this.timers.get(name); }

    // Física básica
    applyForce(force) {
        this.acceleration.addScaled(force, 1 / this.mass);
    }

    applyImpulse(impulse) {
        this.velocity.addScaled(impulse, 1 / this.mass);
    }

    // Update principal - sobrescrever nas subclasses
    update(dt) {
        // Timers
        for (const [name, timer] of this.timers) {
            if (!timer.active) continue;
            timer.time -= dt;
            if (timer.time <= 0) {
                if (timer.callback) timer.callback(this);
                if (timer.repeat) {
                    timer.time += timer.duration;
                } else {
                    timer.active = false;
                    this.timers.delete(name);
                }
            }
        }

        // Física
        this.velocity.addScaled(this.acceleration, dt);
        this.velocity.mul(this.friction);
        this.position.addScaled(this.velocity, dt);
        this.angle += this.angularVelocity * dt;
        this.acceleration.set(0, 0);
    }

    // Render - sobrescrever nas subclasses
    render(ctx, camera) {
        if (!this.visible) return;
        // Debug: desenhar hitbox
        // ctx.strokeStyle = 'rgba(255,0,0,0.5)';
        // ctx.beginPath();
        // const screenPos = camera.worldToScreen(this.position);
        // ctx.arc(screenPos.x, screenPos.y, this.collisionRadius * camera.zoom, 0, Math.PI * 2);
        // ctx.stroke();
    }

    // Colisão simples círculo-círculo
    checkCollision(other) {
        // Support both entities with position property and plain objects with x/y
        const otherX = other.position ? other.position.x : other.x;
        const otherY = other.position ? other.position.y : other.y;
        const otherRadius = other.collisionRadius || other.radius || 0;

        const dx = otherX - this.position.x;
        const dy = otherY - this.position.y;
        const distSq = dx * dx + dy * dy;
        const minDist = this.collisionRadius + otherRadius;
        return distSq < minDist * minDist;
    }

    // Resolver colisão círculo-círculo
    resolveCollision(other) {
        const dx = other.position.x - this.position.x;
        const dy = other.position.y - this.position.y;
        const dist = Math.hypot(dx, dy);
        const minDist = this.collisionRadius + other.collisionRadius;

        if (dist === 0 || dist >= minDist) return false;

        // Normal da colisão
        const nx = dx / dist;
        const ny = dy / dist;

        // Overlap
        const overlap = minDist - dist;

        // Separar baseado na massa inversa
        const totalMass = this.mass + other.mass;
        const thisMassRatio = other.mass / totalMass;
        const otherMassRatio = this.mass / totalMass;

        this.position.x -= nx * overlap * thisMassRatio;
        this.position.y -= ny * overlap * thisMassRatio;
        other.position.x += nx * overlap * otherMassRatio;
        other.position.y += ny * overlap * otherMassRatio;

        // Velocidade relativa
        const dvx = other.velocity.x - this.velocity.x;
        const dvy = other.velocity.y - this.velocity.y;
        const dvDotN = dvx * nx + dvy * ny;

        // Já se separando
        if (dvDotN > 0) return true;

        // Impulso
        const restitution = Math.min(this.restitution, other.restitution);
        const impulse = (-(1 + restitution) * dvDotN) / (1 / this.mass + 1 / other.mass);
        const ix = impulse * nx;
        const iy = impulse * ny;

        this.velocity.x -= ix / this.mass;
        this.velocity.y -= iy / this.mass;
        other.velocity.x += ix / other.mass;
        other.velocity.y += iy / other.mass;

        // Callbacks
        if (this.onCollision) this.onCollision(other, nx, ny);
        if (other.onCollision) other.onCollision(this, -nx, -ny);

        return true;
    }

    // Verificar se está na tela (com margem)
    isOnScreen(camera, margin = 50) {
        const screenPos = camera.worldToScreen(this.position);
        return screenPos.x >= -margin &&
               screenPos.x <= camera.canvasWidth + margin &&
               screenPos.y >= -margin &&
               screenPos.y <= camera.canvasHeight + margin;
    }

    // Destruir entidade
    destroy() {
        this.active = false;
        if (this.onDestroy) this.onDestroy(this);
    }

    // Serialização para debug/save
    toJSON() {
        return {
            position: { x: this.position.x, y: this.position.y },
            velocity: { x: this.velocity.x, y: this.velocity.y },
            angle: this.angle,
            active: this.active,
        };
    }
}

// Pool de entidades genérico
export class EntityPool {
    constructor(factory, initialSize = 50) {
        this.factory = factory;
        this.pool = [];
        this.active = new Set();
        for (let i = 0; i < initialSize; i++) {
            this.pool.push(factory());
        }
    }

    acquire(...initArgs) {
        const entity = this.pool.pop() || this.factory();
        entity.active = true;
        entity.visible = true;
        // Don't auto-call init - let caller call it with correct args
        this.active.add(entity);
        return entity;
    }

    // Convenience method to acquire and init in one call
    acquireAndInit(...initArgs) {
        const entity = this.acquire();
        if (entity.init) entity.init(...initArgs);
        return entity;
    }

    release(entity) {
        if (this.active.delete(entity)) {
            entity.active = false;
            entity.visible = false;
            entity.velocity.set(0, 0);
            entity.acceleration.set(0, 0);
            entity.angle = 0;
            entity.angularVelocity = 0;
            entity.timers.clear();
            if (entity.reset) entity.reset();
            this.pool.push(entity);
        }
    }

    releaseAll() {
        for (const entity of this.active) {
            entity.active = false;
            entity.visible = false;
            if (entity.reset) entity.reset();
            this.pool.push(entity);
        }
        this.active.clear();
    }

    getActive() { return this.active; }
    getCount() { return this.active.size; }

    updateAll(dt) {
        for (const entity of this.active) {
            if (entity.active) entity.update(dt);
        }
    }

    renderAll(ctx, camera) {
        for (const entity of this.active) {
            if (entity.visible) entity.render(ctx, camera);
        }
    }
}