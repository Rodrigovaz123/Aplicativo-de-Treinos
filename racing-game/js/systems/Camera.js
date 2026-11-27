// Sistema de câmera com follow suave e shake

import { Vector2 } from '../utils/Vector2.js';
import { CONFIG } from '../utils/constants.js';

export class Camera {
    constructor(canvasWidth, canvasHeight, worldWidth, worldHeight) {
        this.position = new Vector2(0, 0);
        this.target = null;
        this.zoom = 1;
        this.targetZoom = 1;
        this.rotation = 0;

        this.canvasWidth = canvasWidth;
        this.canvasHeight = canvasHeight;
        this.worldWidth = worldWidth;
        this.worldHeight = worldHeight;

        // Look-ahead
        this.lookahead = new Vector2(0, 0);
        this.lookaheadTarget = new Vector2(0, 0);

        // Shake
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
        this.shakeTime = 0;
        this.shakeOffset = new Vector2(0, 0);

        // Bounds
        this.bounds = {
            minX: canvasWidth / 2,
            maxX: worldWidth - canvasWidth / 2,
            minY: canvasHeight / 2,
            maxY: worldHeight - canvasHeight / 2,
        };
    }

    setTarget(entity) {
        this.target = entity;
    }

    setZoom(zoom) {
        this.targetZoom = Math.max(0.3, Math.min(2, zoom));
    }

    shake(intensity, duration = 0.3) {
        this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
        this.shakeDuration = Math.max(this.shakeDuration, duration);
        this.shakeTime = 0;
    }

    update(dt) {
        // Zoom interpolation
        this.zoom += (this.targetZoom - this.zoom) * 0.1;

        // Follow target with look-ahead
        if (this.target && this.target.active) {
            // Look-ahead baseado na velocidade
            const speed = this.target.velocity.length();
            const lookaheadDist = Math.min(speed * 0.3, CONFIG.CAMERA_LOOKAHEAD);
            const angle = this.target.angle;
            this.lookaheadTarget.set(
                Math.cos(angle) * lookaheadDist,
                Math.sin(angle) * lookaheadDist
            );

            this.lookahead.lerp(this.lookaheadTarget, 0.1);

            // Target position com look-ahead
            const targetX = this.target.position.x + this.lookahead.x;
            const targetY = this.target.position.y + this.lookahead.y;

            // Smooth follow
            this.position.x += (targetX - this.position.x) * CONFIG.CAMERA_LERP * 60 * dt;
            this.position.y += (targetY - this.position.y) * CONFIG.CAMERA_LERP * 60 * dt;
        }

        // Clamp to world bounds (considerando zoom)
        const halfW = (this.canvasWidth / 2) / this.zoom;
        const halfH = (this.canvasHeight / 2) / this.zoom;
        this.position.x = Math.max(halfW, Math.min(this.worldWidth - halfW, this.position.x));
        this.position.y = Math.max(halfH, Math.min(this.worldHeight - halfH, this.position.y));

        // Shake
        if (this.shakeTime < this.shakeDuration) {
            this.shakeTime += dt;
            const progress = this.shakeTime / this.shakeDuration;
            const currentIntensity = this.shakeIntensity * (1 - progress);
            const angle = Math.random() * Math.PI * 2;
            this.shakeOffset.set(
                Math.cos(angle) * currentIntensity,
                Math.sin(angle) * currentIntensity
            );
        } else {
            this.shakeOffset.set(0, 0);
            this.shakeIntensity = 0;
            this.shakeDuration = 0;
        }
    }

    // World -> Screen
    worldToScreen(worldPos, out = new Vector2()) {
        out.x = (worldPos.x - this.position.x) * this.zoom + this.canvasWidth / 2 + this.shakeOffset.x;
        out.y = (worldPos.y - this.position.y) * this.zoom + this.canvasHeight / 2 + this.shakeOffset.y;
        return out;
    }

    // Screen -> World
    screenToWorld(screenPos, out = new Vector2()) {
        out.x = (screenPos.x - this.canvasWidth / 2 - this.shakeOffset.x) / this.zoom + this.position.x;
        out.y = (screenPos.y - this.canvasHeight / 2 - this.shakeOffset.y) / this.zoom + this.position.y;
        return out;
    }

    // Aplicar transformação no context
    applyTransform(ctx) {
        ctx.save();
        ctx.translate(this.canvasWidth / 2 + this.shakeOffset.x, this.canvasHeight / 2 + this.shakeOffset.y);
        ctx.scale(this.zoom, this.zoom);
        ctx.rotate(this.rotation);
        ctx.translate(-this.position.x, -this.position.y);
    }

    restoreTransform(ctx) {
        ctx.restore();
    }

    // Verificar se ponto está visível
    isVisible(worldPos, radius = 0) {
        const screenPos = this.worldToScreen(worldPos, Vector2.zero());
        return screenPos.x >= -radius &&
               screenPos.x <= this.canvasWidth + radius &&
               screenPos.y >= -radius &&
               screenPos.y <= this.canvasHeight + radius;
    }

    // Verificar se retângulo está visível
    isRectVisible(x, y, w, h) {
        return this.isVisible(new Vector2(x, y), Math.max(w, h));
    }

    resize(canvasWidth, canvasHeight) {
        this.canvasWidth = canvasWidth;
        this.canvasHeight = canvasHeight;
        this.bounds.minX = canvasWidth / 2;
        this.bounds.maxX = this.worldWidth - canvasWidth / 2;
        this.bounds.minY = canvasHeight / 2;
        this.bounds.maxY = this.worldHeight - canvasHeight / 2;
    }
}