// Classe vetorial 2D otimizada para game loop

export class Vector2 {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    // Factory methods
    static zero() { return new Vector2(0, 0); }
    static one() { return new Vector2(1, 1); }
    static fromAngle(angle, length = 1) {
        return new Vector2(Math.cos(angle) * length, Math.sin(angle) * length);
    }
    static random(unit = true) {
        const angle = Math.random() * Math.PI * 2;
        return unit ? Vector2.fromAngle(angle) : Vector2.fromAngle(angle, Math.random());
    }
    static lerp(a, b, t) {
        return new Vector2(
            a.x + (b.x - a.x) * t,
            a.y + (b.y - a.y) * t
        );
    }

    // Mutating operations (para performance no game loop)
    set(x, y) {
        this.x = x;
        this.y = y;
        return this;
    }
    copy(v) {
        this.x = v.x;
        this.y = v.y;
        return this;
    }
    clone() {
        return new Vector2(this.x, this.y);
    }

    add(v) { this.x += v.x; this.y += v.y; return this; }
    addScaled(v, scale) { this.x += v.x * scale; this.y += v.y * scale; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; return this; }
    mul(scalar) { this.x *= scalar; this.y *= scalar; return this; }
    div(scalar) { this.x /= scalar; this.y /= scalar; return this; }

    // Non-mutating
    added(v) { return new Vector2(this.x + v.x, this.y + v.y); }
    subtracted(v) { return new Vector2(this.x - v.x, this.y - v.y); }
    multiplied(scalar) { return new Vector2(this.x * scalar, this.y * scalar); }
    divided(scalar) { return new Vector2(this.x / scalar, this.y / scalar); }

    // Magnitude
    length() { return Math.hypot(this.x, this.y); }
    lengthSq() { return this.x * this.x + this.y * this.y; }
    distance(v) { return Math.hypot(this.x - v.x, this.y - v.y); }
    distanceSq(v) {
        const dx = this.x - v.x;
        const dy = this.y - v.y;
        return dx * dx + dy * dy;
    }

    normalize() {
        const len = this.length();
        if (len > 0) { this.x /= len; this.y /= len; }
        return this;
    }
    normalized() {
        const len = this.length();
        return len > 0 ? new Vector2(this.x / len, this.y / len) : new Vector2(0, 0);
    }
    setLength(len) { return this.normalize().mul(len); }
    limit(max) {
        const lenSq = this.lengthSq();
        if (lenSq > max * max) { this.mul(max / Math.sqrt(lenSq)); }
        return this;
    }

    // Dot / Cross
    dot(v) { return this.x * v.x + this.y * v.y; }
    cross(v) { return this.x * v.y - this.y * v.x; }

    // Angle
    angle() { return Math.atan2(this.y, this.x); }
    angleTo(v) { return Math.atan2(this.cross(v), this.dot(v)); }
    rotate(angle) {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const x = this.x * cos - this.y * sin;
        const y = this.x * sin + this.y * cos;
        this.x = x; this.y = y;
        return this;
    }
    rotated(angle) {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return new Vector2(
            this.x * cos - this.y * sin,
            this.x * sin + this.y * cos
        );
    }

    // Lerp
    lerp(v, t) { this.x += (v.x - this.x) * t; this.y += (v.y - this.y) * t; return this; }

    // Clamp
    clamp(min, max) {
        this.x = Math.max(min.x, Math.min(max.x, this.x));
        this.y = Math.max(min.y, Math.min(max.y, this.y));
        return this;
    }

    // Floor/Ceil/Round
    floor() { this.x = Math.floor(this.x); this.y = Math.floor(this.y); return this; }
    ceil() { this.x = Math.ceil(this.x); this.y = Math.ceil(this.y); return this; }
    round() { this.x = Math.round(this.x); this.y = Math.round(this.y); return this; }

    // Utils
    equals(v) { return this.x === v.x && this.y === v.y; }
    isZero() { return this.x === 0 && this.y === 0; }
    toString() { return `(${this.x.toFixed(2)}, ${this.y.toFixed(2)})`; }
    toArray() { return [this.x, this.y]; }
}

// Pool de vetores para evitar GC
export class Vector2Pool {
    constructor(size = 100) {
        this.pool = [];
        this.active = new Set();
        for (let i = 0; i < size; i++) this.pool.push(new Vector2());
    }
    acquire(x = 0, y = 0) {
        const v = this.pool.pop() || new Vector2();
        v.set(x, y);
        this.active.add(v);
        return v;
    }
    release(v) {
        if (this.active.delete(v)) this.pool.push(v);
    }
    releaseAll() {
        for (const v of this.active) this.pool.push(v);
        this.active.clear();
    }
}

// Instância global
export const vecPool = new Vector2Pool(200);