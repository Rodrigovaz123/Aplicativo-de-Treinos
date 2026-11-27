// Sistema de pistas - gera layouts procedurais

import { Vector2 } from '../utils/Vector2.js';
import { CONFIG } from '../utils/constants.js';

export class Track {
    constructor(layout = 'oval') {
        this.layout = layout;
        this.width = CONFIG.TRACK.WIDTH;
        this.kerbWidth = CONFIG.TRACK.KERB_WIDTH;

        // Track geometry
        this.centerline = []; // Pontos da linha central
        this.innerBoundary = []; // Limite interno
        this.outerBoundary = []; // Limite externo
        this.checkpoints = []; // Checkpoints para voltas
        this.finishLine = { x: 0, y: 0, angle: 0 };
        this.waypoints = []; // Para IA
        this.bounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };

        this.generateTrack();
        this.calculateBounds();
        this.generateCheckpoints();
        this.generateWaypoints();
    }

    generateTrack() {
        const centerX = CONFIG.WORLD_WIDTH / 2;
        const centerY = CONFIG.WORLD_HEIGHT / 2;

        switch (this.layout) {
            case 'oval':
                this.generateOval(centerX, centerY);
                break;
            case 'figure8':
                this.generateFigure8(centerX, centerY);
                break;
            case 'complex':
                this.generateComplex(centerX, centerY);
                break;
            default:
                this.generateOval(centerX, centerY);
        }

        // Gerar boundaries a partir da centerline
        this.generateBoundaries();
    }

    generateOval(cx, cy) {
        const rx = 500;
        const ry = 300;
        const segments = 80;

        for (let i = 0; i <= segments; i++) {
            const t = (i / segments) * Math.PI * 2;
            // Oval com retas
            let x, y;
            if (t < Math.PI * 0.25 || t > Math.PI * 1.75) {
                // Reta superior
                const progress = (t < Math.PI * 0.25) ? t / (Math.PI * 0.25) : (t - Math.PI * 1.75) / (Math.PI * 0.25);
                x = cx + (progress - 0.5) * rx * 2;
                y = cy - ry;
            } else if (t < Math.PI * 0.75) {
                // Curva direita
                const ct = (t - Math.PI * 0.25) / (Math.PI * 0.5);
                const angle = -Math.PI / 2 + ct * Math.PI;
                x = cx + Math.cos(angle) * rx;
                y = cy + Math.sin(angle) * ry;
            } else if (t < Math.PI * 1.25) {
                // Reta inferior
                const progress = (t - Math.PI * 0.75) / (Math.PI * 0.5);
                x = cx + (0.5 - progress) * rx * 2;
                y = cy + ry;
            } else {
                // Curva esquerda
                const ct = (t - Math.PI * 1.25) / (Math.PI * 0.5);
                const angle = Math.PI / 2 + ct * Math.PI;
                x = cx + Math.cos(angle) * rx;
                y = cy + Math.sin(angle) * ry;
            }
            this.centerline.push(new Vector2(x, y));
        }
    }

    generateFigure8(cx, cy) {
        const rx = 350;
        const ry = 250;
        const segments = 100;
        const offsetX = 150;

        for (let i = 0; i <= segments; i++) {
            const t = (i / segments) * Math.PI * 2;

            // Figure-8 paramétrica (lemniscata de Bernoulli modificada)
            const scale = ry / (1 + Math.sin(t) * Math.sin(t));
            let x = cx + scale * Math.cos(t);
            let y = cy + scale * Math.sin(t) * Math.cos(t) * 1.5;

            // Adicionar offset para fazer dois loops distintos
            if (t < Math.PI) {
                x -= offsetX;
            } else {
                x += offsetX;
            }

            this.centerline.push(new Vector2(x, y));
        }
    }

    generateComplex(cx, cy) {
        // Pista complexa com múltiplas curvas, chicane, hairpin
        const points = [
            { x: cx - 600, y: cy - 200 }, // Início
            { x: cx - 300, y: cy - 200 }, // Reta
            { x: cx, y: cy - 350 },       // Curva larga
            { x: cx + 300, y: cy - 200 },
            { x: cx + 500, y: cy },       // Hairpin direita
            { x: cx + 300, y: cy + 200 },
            { x: cx, y: cy + 350 },       // Curva larga
            { x: cx - 300, y: cy + 200 },
            { x: cx - 500, y: cy },       // Hairpin esquerda
            { x: cx - 300, y: cy - 200 },
        ];

        // Suavizar com spline cúbica simples (Catmull-Rom)
        const smoothed = this.catmullRom(points, 15);
        this.centerline = smoothed.map(p => new Vector2(p.x, p.y));
    }

    // Catmull-Rom spline para suavizar pontos
    catmullRom(points, segmentsPerSegment) {
        const result = [];
        const n = points.length;

        for (let i = 0; i < n; i++) {
            const p0 = points[(i - 1 + n) % n];
            const p1 = points[i];
            const p2 = points[(i + 1) % n];
            const p3 = points[(i + 2) % n];

            for (let j = 0; j < segmentsPerSegment; j++) {
                const t = j / segmentsPerSegment;
                const t2 = t * t;
                const t3 = t2 * t;

                const x = 0.5 * (
                    2 * p1.x +
                    (-p0.x + p2.x) * t +
                    (2*p0.x - 5*p1.x + 4*p2.x - p3.x) * t2 +
                    (-p0.x + 3*p1.x - 3*p2.x + p3.x) * t3
                );
                const y = 0.5 * (
                    2 * p1.y +
                    (-p0.y + p2.y) * t +
                    (2*p0.y - 5*p1.y + 4*p2.y - p3.y) * t2 +
                    (-p0.y + 3*p1.y - 3*p2.y + p3.y) * t3
                );

                result.push({ x, y });
            }
        }
        return result;
    }

    generateBoundaries() {
        const n = this.centerline.length;
        for (let i = 0; i < n; i++) {
            const curr = this.centerline[i];
            const next = this.centerline[(i + 1) % n];
            const prev = this.centerline[(i - 1 + n) % n];

            // Tangente
            const tangent = next.clone().sub(prev).normalize();
            // Normal (perpendicular)
            const normal = new Vector2(-tangent.y, tangent.x);

            const halfWidth = this.width / 2;
            const kerb = this.kerbWidth;

            // Inner boundary (dentro da pista)
            this.innerBoundary.push(curr.clone().sub(normal.multiplied(halfWidth)));
            // Outer boundary (fora da pista)
            this.outerBoundary.push(curr.clone().add(normal.multiplied(halfWidth)));
        }
    }

    generateCheckpoints() {
        // Checkpoints a cada ~15% da pista
        const interval = Math.max(5, Math.floor(this.centerline.length / 7));
        for (let i = 0; i < this.centerline.length; i += interval) {
            const pt = this.centerline[i];
            const next = this.centerline[(i + interval) % this.centerline.length];
            const angle = next.clone().sub(pt).angle();

            this.checkpoints.push({
                x: pt.x,
                y: pt.y,
                radius: this.width * 0.6,
                angle: angle,
                passed: false,
            });
        }

        // Finish line no primeiro checkpoint
        const start = this.checkpoints[0];
        this.finishLine = { x: start.x, y: start.y, angle: start.angle };
    }

    generateWaypoints() {
        // Waypoints para IA - mais densos que checkpoints
        const interval = Math.max(3, Math.floor(this.centerline.length / 30));
        for (let i = 0; i < this.centerline.length; i += interval) {
            this.waypoints.push(this.centerline[i].clone());
        }
    }

    calculateBounds() {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const pt of this.outerBoundary) {
            minX = Math.min(minX, pt.x);
            maxX = Math.max(maxX, pt.x);
            minY = Math.min(minY, pt.y);
            maxY = Math.max(maxY, pt.y);
        }
        const margin = 100;
        this.bounds = {
            minX: minX - margin,
            maxX: maxX + margin,
            minY: minY - margin,
            maxY: maxY + margin,
        };
    }

    // Verificar se ponto está na pista
    isOnTrack(x, y) {
        // Ray casting para ponto em polígono (outer boundary)
        return this.pointInPolygon(x, y, this.outerBoundary) &&
               !this.pointInPolygon(x, y, this.innerBoundary);
    }

    pointInPolygon(x, y, polygon) {
        let inside = false;
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const xi = polygon[i].x, yi = polygon[i].y;
            const xj = polygon[j].x, yj = polygon[j].y;
            if (((yi > y) !== (yj > y)) &&
                (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
                inside = !inside;
            }
        }
        return inside;
    }

    // Obter posição de spawn do jogador
    getPlayerSpawn() {
        const start = this.centerline[0];
        const angle = this.finishLine.angle;
        // Spawn um pouco atrás da linha de largada
        return {
            x: start.x - Math.cos(angle) * 50,
            y: start.y - Math.sin(angle) * 50,
        };
    }

    // Obter posições de spawn dos oponentes
    getOpponentSpawns(count) {
        const spawns = [];
        const start = this.centerline[0];
        const angle = this.finishLine.angle;

        for (let i = 0; i < count; i++) {
            const offset = (i + 1) * 40;
            const side = (i % 2 === 0) ? -1 : 1;
            const perpAngle = angle + Math.PI / 2 * side;

            spawns.push({
                x: start.x - Math.cos(angle) * offset + Math.cos(perpAngle) * 30,
                y: start.y - Math.sin(angle) * offset + Math.sin(perpAngle) * 30,
            });
        }
        return spawns;
    }

    // Posições para obstáculos
    getObstaclePositions(count) {
        const positions = [];
        const usedIndices = new Set();

        while (positions.length < count && usedIndices.size < this.centerline.length) {
            const idx = Math.floor(Math.random() * this.centerline.length);
            if (usedIndices.has(idx)) continue;

            // Verificar se não está muito perto de outro obstáculo
            const pt = this.centerline[idx];
            let tooClose = false;
            for (const pos of positions) {
                if (pt.distance(pos) < 100) { tooClose = true; break; }
            }
            if (tooClose) continue;

            // Offset lateral aleatório
            const next = this.centerline[(idx + 1) % this.centerline.length];
            const tangent = next.clone().sub(pt).normalize();
            const normal = new Vector2(-tangent.y, tangent.x);
            const sideOffset = (Math.random() - 0.5) * this.width * 0.7;

            positions.push({
                x: pt.x + normal.x * sideOffset,
                y: pt.y + normal.y * sideOffset,
            });
            usedIndices.add(idx);
        }
        return positions;
    }

    // Posições para power-ups
    getPowerupPositions(count) {
        const positions = [];
        const usedIndices = new Set();

        while (positions.length < count && usedIndices.size < this.centerline.length) {
            const idx = Math.floor(Math.random() * this.centerline.length);
            if (usedIndices.has(idx)) continue;

            const pt = this.centerline[idx];
            let tooClose = false;
            for (const pos of positions) {
                if (pt.distance(pos) < 150) { tooClose = true; break; }
            }
            if (tooClose) continue;

            // Power-ups mais no centro da pista
            const next = this.centerline[(idx + 1) % this.centerline.length];
            const tangent = next.clone().sub(pt).normalize();
            const normal = new Vector2(-tangent.y, tangent.x);
            const sideOffset = (Math.random() - 0.5) * this.width * 0.4;

            positions.push({
                x: pt.x + normal.x * sideOffset,
                y: pt.y + normal.y * sideOffset,
            });
            usedIndices.add(idx);
        }
        return positions;
    }

    render(ctx, camera) {
        // Desenhar grama (background já feito no game.js)

        // Desenhar pista (outer boundary preenchido)
        ctx.fillStyle = CONFIG.COLORS.TRACK;
        ctx.beginPath();
        ctx.moveTo(this.outerBoundary[0].x, this.outerBoundary[0].y);
        for (let i = 1; i < this.outerBoundary.length; i++) {
            ctx.lineTo(this.outerBoundary[i].x, this.outerBoundary[i].y);
        }
        ctx.closePath();
        ctx.fill();

        // Desenhar área interna (grama dentro da pista)
        ctx.fillStyle = CONFIG.COLORS.GRASS;
        ctx.beginPath();
        ctx.moveTo(this.innerBoundary[0].x, this.innerBoundary[0].y);
        for (let i = 1; i < this.innerBoundary.length; i++) {
            ctx.lineTo(this.innerBoundary[i].x, this.innerBoundary[i].y);
        }
        ctx.closePath();
        ctx.fill();

        // Kerbs (zebra) - inner
        this.renderKerbs(ctx, this.innerBoundary, true);
        // Kerbs - outer
        this.renderKerbs(ctx, this.outerBoundary, false);

        // Finish line
        this.renderFinishLine(ctx);
    }

    renderKerbs(ctx, boundary, isInner) {
        const segmentLength = 15;
        const kerbWidth = this.kerbWidth;

        for (let i = 0; i < boundary.length; i++) {
            const curr = boundary[i];
            const next = boundary[(i + 1) % boundary.length];
            const segment = next.clone().sub(curr);
            const length = segment.length();

            if (length < 1) continue;

            const normal = new Vector2(-segment.y / length, segment.x / length);
            const dir = segment.clone().div(length);

            // Determinar direção do kerb (para fora da pista)
            const kerbDir = isInner ? normal.multiplied(-1) : normal;

            // Zebra pattern
            const numSegments = Math.floor(length / segmentLength);
            for (let s = 0; s < numSegments; s++) {
                if ((i + s) % 2 === 0) continue; // Alternar

                const t = s / numSegments;
                const nextT = (s + 1) / numSegments;
                const start = curr.clone().add(dir.multiplied(length * t));
                const end = curr.clone().add(dir.multiplied(length * nextT));

                ctx.fillStyle = (i + s) % 4 < 2 ? CONFIG.COLORS.KERB_LIGHT : CONFIG.COLORS.KERB_DARK;
                ctx.beginPath();
                ctx.moveTo(start.x, start.y);
                ctx.lineTo(end.x, end.y);
                ctx.lineTo(end.x + kerbDir.x * kerbWidth, end.y + kerbDir.y * kerbWidth);
                ctx.lineTo(start.x + kerbDir.x * kerbWidth, start.y + kerbDir.y * kerbWidth);
                ctx.closePath();
                ctx.fill();
            }
        }
    }

    renderFinishLine(ctx) {
        const { x, y, angle } = this.finishLine;
        const perp = angle + Math.PI / 2;
        const halfWidth = this.width / 2 + 10;
        const lineLength = 30;

        ctx.fillStyle = CONFIG.COLORS.FINISH_LINE;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(perp);

        // Listras
        const stripeWidth = 15;
        for (let i = -2; i <= 2; i++) {
            const offset = i * stripeWidth * 2;
            ctx.fillRect(offset, -lineLength/2, stripeWidth, lineLength);
        }

        ctx.restore();
    }
}