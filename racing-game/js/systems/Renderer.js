// Sistema de renderização

import { CONFIG } from '../utils/constants.js';

export class Renderer {
    constructor(game) {
        this.game = game;
        this.ctx = game.ctx;
    }

    render(alpha = 1) {
        // Clear screen (grass color)
        this.ctx.fillStyle = CONFIG.COLORS.GRASS;
        this.ctx.fillRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

        if (!this.game.track || !this.game.camera) return;

        // Apply camera transform
        this.game.camera.applyTransform(this.ctx);

        // Render world objects in layer order
        this.renderTrack();
        this.renderObstacles();
        this.renderPowerups();
        this.renderOpponents();
        this.renderPlayer();
        this.renderParticles();

        // Restore transform
        this.game.camera.restoreTransform(this.ctx);

        // Render UI overlays (screen space)
        this.renderMinimap();
        this.renderDebugInfo();
    }

    renderTrack() {
        this.game.track.render(this.ctx, this.game.camera);
    }

    renderObstacles() {
        for (const obs of this.game.obstacles.getActive()) {
            obs.render(this.ctx, this.game.camera);
        }
    }

    renderPowerups() {
        for (const pu of this.game.powerups.getActive()) {
            pu.render(this.ctx, this.game.camera);
        }
    }

    renderOpponents() {
        // Sort by Y for proper overlap (painter's algorithm)
        const opponents = Array.from(this.game.opponents.getActive());
        opponents.sort((a, b) => a.position.y - b.position.y);

        for (const opp of opponents) {
            opp.render(this.ctx, this.game.camera);
        }
    }

    renderPlayer() {
        if (this.game.player) {
            this.game.player.render(this.ctx, this.game.camera);
        }
    }

    renderParticles() {
        if (this.game.particles) {
            this.game.particles.render(this.ctx, this.game.camera);
        }
    }

    renderMinimap() {
        const canvas = this.game.minimapCanvas;
        const ctx = this.game.minimapCtx;
        if (!canvas || !ctx) return;

        const w = canvas.width;
        const h = canvas.height;

        // Background
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.2)';
        ctx.lineWidth = 1;
        ctx.strokeRect(0, 0, w, h);

        if (!this.game.track || !this.game.player) return;

        const scaleX = w / CONFIG.WORLD_WIDTH;
        const scaleY = h / CONFIG.WORLD_HEIGHT;

        // Track outline (simplified)
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 2;

        // Draw outer boundary
        if (this.game.track.outerBoundary.length > 2) {
            ctx.beginPath();
            const first = this.game.track.outerBoundary[0];
            ctx.moveTo(first.x * scaleX, first.y * scaleY);
            for (let i = 1; i < this.game.track.outerBoundary.length; i++) {
                const pt = this.game.track.outerBoundary[i];
                ctx.lineTo(pt.x * scaleX, pt.y * scaleY);
            }
            ctx.closePath();
            ctx.stroke();
        }

        // Draw inner boundary
        if (this.game.track.innerBoundary.length > 2) {
            ctx.beginPath();
            const first = this.game.track.innerBoundary[0];
            ctx.moveTo(first.x * scaleX, first.y * scaleY);
            for (let i = 1; i < this.game.track.innerBoundary.length; i++) {
                const pt = this.game.track.innerBoundary[i];
                ctx.lineTo(pt.x * scaleX, pt.y * scaleY);
            }
            ctx.closePath();
            ctx.stroke();
        }

        // Finish line
        const fl = this.game.track.finishLine;
        ctx.fillStyle = '#fff';
        ctx.fillRect(
            fl.x * scaleX - 8, fl.y * scaleY - 8, 16, 16
        );

        // Checkpoints (small dots)
        ctx.fillStyle = '#00d4ff';
        for (const cp of this.game.track.checkpoints) {
            ctx.beginPath();
            ctx.arc(cp.x * scaleX, cp.y * scaleY, 2, 0, Math.PI * 2);
            ctx.fill();
        }

        // Opponents
        ctx.fillStyle = '#ff6b35';
        for (const opp of this.game.opponents.getActive()) {
            if (opp.finished) continue;
            ctx.beginPath();
            ctx.arc(opp.position.x * scaleX, opp.position.y * scaleY, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        // Player
        ctx.fillStyle = '#00d4ff';
        ctx.beginPath();
        ctx.arc(this.game.player.position.x * scaleX, this.game.player.position.y * scaleY, 4, 0, Math.PI * 2);
        ctx.fill();

        // Player direction
        ctx.strokeStyle = '#00d4ff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(this.game.player.position.x * scaleX, this.game.player.position.y * scaleY);
        ctx.lineTo(
            (this.game.player.position.x + Math.cos(this.game.player.angle) * 40) * scaleX,
            (this.game.player.position.y + Math.sin(this.game.player.angle) * 40) * scaleY
        );
        ctx.stroke();
    }

    renderDebugInfo() {
        // Debug info no canto (apenas se habilitado)
        if (!window.__debug) return;

        this.ctx.fillStyle = 'rgba(0,0,0,0.7)';
        this.ctx.fillRect(10, 10, 250, 150);

        this.ctx.fillStyle = '#0f0';
        this.ctx.font = '12px monospace';
        this.ctx.textAlign = 'left';

        const player = this.game.player;
        if (player) {
            this.ctx.fillText(`Pos: (${player.position.x.toFixed(0)}, ${player.position.y.toFixed(0)})`, 20, 30);
            this.ctx.fillText(`Vel: ${player.velocity.length().toFixed(1)}`, 20, 45);
            this.ctx.fillText(`Angle: ${player.angle.toFixed(2)}`, 20, 60);
            this.ctx.fillText(`Lap: ${this.game.lapsCompleted + 1}/${this.game.levelManager?.levelConfig?.laps || 3}`, 20, 75);
            this.ctx.fillText(`Score: ${this.game.score}`, 20, 90);
            this.ctx.fillText(`Opponents: ${this.game.opponents.getCount()}`, 20, 105);
            this.ctx.fillText(`Obstacles: ${this.game.obstacles.getCount()}`, 20, 120);
            this.ctx.fillText(`Powerups: ${this.game.powerups.getCount()}`, 20, 135);
            this.ctx.fillText(`Particles: ${this.game.particles?.particles.length || 0}`, 20, 150);
        }
    }

    // Screenshot helper
    screenshot() {
        return this.game.canvas.toDataURL('image/png');
    }
}