// Sistema de partículas

import { CONFIG } from '../utils/constants.js';
import { Vector2, vecPool } from '../utils/Vector2.js';

export class ParticleSystem {
    constructor() {
        this.particles = [];
        this.maxParticles = CONFIG.PARTICLES.MAX_COUNT;
        this.pool = [];
        this.initPool();
    }

    initPool() {
        for (let i = 0; i < this.maxParticles; i++) {
            this.pool.push(this.createParticle());
        }
    }

    createParticle() {
        return {
            x: 0, y: 0,
            vx: 0, vy: 0,
            life: 0, maxLife: 1,
            size: 4, startSize: 4, endSize: 1,
            color: '#fff', endColor: '#fff',
            type: 'smoke', // smoke, spark, debris, text
            rotation: 0, rotationSpeed: 0,
            gravity: 0,
            fade: true,
            text: '',
            font: '14px Arial',
        };
    }

    acquire() {
        return this.pool.pop() || this.createParticle();
    }

    release(p) {
        if (this.pool.length < this.maxParticles) this.pool.push(p);
    }

    spawn(x, y, vx, vy, options = {}) {
        if (this.particles.length >= this.maxParticles) return;

        const p = this.acquire();
        p.x = x; p.y = y;
        p.vx = vx; p.vy = vy;
        p.life = options.life || 1;
        p.maxLife = p.life;
        p.size = options.size || 4;
        p.startSize = p.size;
        p.endSize = options.endSize || 1;
        p.color = options.color || '#fff';
        p.endColor = options.endColor || p.color;
        p.type = options.type || 'smoke';
        p.rotation = options.rotation || 0;
        p.rotationSpeed = options.rotationSpeed || 0;
        p.gravity = options.gravity || 0;
        p.fade = options.fade !== false;
        p.text = options.text || '';
        p.font = options.font || '14px Arial';

        this.particles.push(p);
        return p;
    }

    // Presets
    spawnSmoke(x, y, angle) {
        const speed = 20 + Math.random() * 30;
        const vx = Math.cos(angle) * speed + (Math.random() - 0.5) * 20;
        const vy = Math.sin(angle) * speed + (Math.random() - 0.5) * 20;
        this.spawn(x, y, vx, vy, {
            life: 0.5 + Math.random() * 0.5,
            size: 4 + Math.random() * 4,
            endSize: 12,
            color: 'rgba(100,100,100,0.6)',
            endColor: 'rgba(100,100,100,0)',
            type: 'smoke',
            gravity: -10,
        });
    }

    spawnSpark(x, y, angle) {
        const speed = 80 + Math.random() * 120;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        this.spawn(x, y, vx, vy, {
            life: 0.3 + Math.random() * 0.3,
            size: 2 + Math.random() * 2,
            endSize: 0,
            color: '#ffcc00',
            endColor: '#ff6600',
            type: 'spark',
            gravity: 200,
            rotationSpeed: (Math.random() - 0.5) * 10,
        });
    }

    spawnImpact(x, y, angle) {
        // Faíscas
        for (let i = 0; i < CONFIG.PARTICLES.SPARK_COUNT; i++) {
            const a = angle + Math.PI + (Math.random() - 0.5) * Math.PI * 0.5;
            this.spawnSpark(x, y, a);
        }
        // Fumaça
        for (let i = 0; i < CONFIG.PARTICLES.SMOKE_COUNT; i++) {
            const a = angle + Math.PI + (Math.random() - 0.5) * Math.PI * 0.8;
            this.spawnSmoke(x, y, a);
        }
        // Detritos
        for (let i = 0; i < 5; i++) {
            const a = angle + Math.PI + (Math.random() - 0.5) * Math.PI;
            const speed = 50 + Math.random() * 100;
            this.spawn(x, y, Math.cos(a) * speed, Math.sin(a) * speed, {
                life: 0.8 + Math.random() * 0.4,
                size: 3 + Math.random() * 3,
                endSize: 1,
                color: '#888',
                endColor: '#444',
                type: 'debris',
                gravity: 300,
                rotationSpeed: (Math.random() - 0.5) * 15,
            });
        }
    }

    spawnConeHit(x, y) {
        // Cone voando
        for (let i = 0; i < 3; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 60 + Math.random() * 80;
            this.spawn(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, {
                life: 1 + Math.random() * 0.5,
                size: 8,
                endSize: 8,
                color: '#ff6b35',
                endColor: '#cc4400',
                type: 'debris',
                gravity: 200,
                rotationSpeed: (Math.random() - 0.5) * 20,
            });
        }
        this.spawnSmoke(x, y, Math.random() * Math.PI * 2);
    }

    spawnPowerupCollect(x, y, color) {
        // Estrelas/partículas mágicas
        for (let i = 0; i < 12; i++) {
            const angle = (i / 12) * Math.PI * 2;
            const speed = 40 + Math.random() * 60;
            this.spawn(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, {
                life: 0.8 + Math.random() * 0.4,
                size: 4 + Math.random() * 3,
                endSize: 0,
                color: color,
                endColor: color + '00',
                type: 'spark',
                gravity: -50,
            });
        }
        // Texto flutuante
        this.spawnText(x, y - 20, '✨', color);
    }

    spawnSlip(x, y) {
        // Pequenas partículas de deslize
        for (let i = 0; i < 3; i++) {
            const angle = Math.random() * Math.PI * 2;
            this.spawn(x, y, Math.cos(angle) * 10, Math.sin(angle) * 10, {
                life: 0.2,
                size: 3,
                endSize: 6,
                color: 'rgba(100,100,150,0.5)',
                endColor: 'rgba(100,100,150,0)',
                type: 'smoke',
            });
        }
    }

    spawnText(x, y, text, color = '#fff', font = 'bold 20px Arial') {
        this.spawn(x, y, 0, -30, {
            life: 1.2,
            size: 1,
            endSize: 1,
            color: color,
            endColor: color + '00',
            type: 'text',
            text: text,
            font: font,
            fade: true,
            gravity: -20,
        });
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life -= dt;

            if (p.life <= 0) {
                this.release(p);
                this.particles.splice(i, 1);
                continue;
            }

            const t = 1 - p.life / p.maxLife;

            // Physics
            p.vy += p.gravity * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rotation += p.rotationSpeed * dt;

            // Size interpolation
            p.size = p.startSize + (p.endSize - p.startSize) * t;
        }
    }

    render(ctx, camera) {
        for (const p of this.particles) {
            const screenPos = camera.worldToScreen({ x: p.x, y: p.y });
            const screenSize = p.size * camera.zoom;

            if (screenSize < 0.5) continue;

            ctx.save();
            ctx.translate(screenPos.x, screenPos.y);
            ctx.rotate(p.rotation);

            const alpha = p.fade ? p.life / p.maxLife : 1;

            switch (p.type) {
                case 'smoke':
                    ctx.globalAlpha = alpha * 0.5;
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.arc(0, 0, screenSize, 0, Math.PI * 2);
                    ctx.fill();
                    break;

                case 'spark':
                    ctx.globalAlpha = alpha;
                    ctx.strokeStyle = p.color;
                    ctx.lineWidth = Math.max(1, screenSize * 0.5);
                    ctx.beginPath();
                    ctx.moveTo(-screenSize, 0);
                    ctx.lineTo(screenSize, 0);
                    ctx.stroke();
                    break;

                case 'debris':
                    ctx.globalAlpha = alpha;
                    ctx.fillStyle = p.color;
                    ctx.beginPath();
                    ctx.rect(-screenSize/2, -screenSize/2, screenSize, screenSize);
                    ctx.fill();
                    break;

                case 'text':
                    ctx.globalAlpha = alpha;
                    ctx.font = p.font;
                    ctx.fillStyle = p.color;
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(p.text, 0, 0);
                    break;
            }

            ctx.restore();
        }
    }

    clear() {
        for (const p of this.particles) this.release(p);
        this.particles.length = 0;
    }
}