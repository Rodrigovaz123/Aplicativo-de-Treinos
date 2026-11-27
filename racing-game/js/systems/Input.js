// Sistema de input unificado (teclado + touch)

export class Input {
    constructor() {
        // Estado das teclas
        this.keys = new Map();
        this.keysPrev = new Map();

        // Estado touch
        this.touchState = {
            up: false,
            down: false,
            left: false,
            right: false,
            boost: false,
        };

        // Touch ativo (para mostrar/esconder controles)
        this.touchActive = false;

        // Callbacks
        this.onKeyDown = this.onKeyDown.bind(this);
        this.onKeyUp = this.onKeyUp.bind(this);
        this.onTouchStart = this.onTouchStart.bind(this);
        this.onTouchEnd = this.onTouchEnd.bind(this);
        this.onTouchMove = this.onTouchMove.bind(this);
        this.onContextMenu = this.onContextMenu.bind(this);

        this.init();
    }

    init() {
        window.addEventListener('keydown', this.onKeyDown);
        window.addEventListener('keyup', this.onKeyUp);
        window.addEventListener('touchstart', this.onTouchStart, { passive: false });
        window.addEventListener('touchend', this.onTouchEnd, { passive: false });
        window.addEventListener('touchmove', this.onTouchMove, { passive: false });
        window.addEventListener('contextmenu', this.onContextMenu);

        // Detectar touch capability
        if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
            this.touchActive = true;
            document.getElementById('touchControls')?.classList.remove('hidden');
        }
    }

    destroy() {
        window.removeEventListener('keydown', this.onKeyDown);
        window.removeEventListener('keyup', this.onKeyUp);
        window.removeEventListener('touchstart', this.onTouchStart);
        window.removeEventListener('touchend', this.onTouchEnd);
        window.removeEventListener('touchmove', this.onTouchMove);
        window.removeEventListener('contextmenu', this.onContextMenu);
    }

    // Keyboard
    onKeyDown(e) {
        // Prevenir scroll com setas/espaço
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.code)) {
            e.preventDefault();
        }
        this.keys.set(e.code, true);
    }

    onKeyUp(e) {
        this.keys.set(e.code, false);
    }

    // Touch
    onTouchStart(e) {
        e.preventDefault();
        for (const touch of e.changedTouches) {
            const target = document.elementFromPoint(touch.clientX, touch.clientY);
            if (target && target.dataset.dir) {
                this.touchState[target.dataset.dir] = true;
                target.classList.add('pressed');
            } else if (target && target.dataset.action === 'boost') {
                this.touchState.boost = true;
                target.classList.add('pressed');
            }
        }
    }

    onTouchEnd(e) {
        e.preventDefault();
        for (const touch of e.changedTouches) {
            const target = document.elementFromPoint(touch.clientX, touch.clientY);
            if (target && target.dataset.dir) {
                this.touchState[target.dataset.dir] = false;
                target.classList.remove('pressed');
            } else if (target && target.dataset.action === 'boost') {
                this.touchState.boost = false;
                target.classList.remove('pressed');
            }
        }
        // Limpar todos se touch fora dos botões
        if (e.touches.length === 0) {
            this.resetTouchState();
        }
    }

    onTouchMove(e) {
        e.preventDefault();
        // Atualizar estado baseado na posição do toque
        this.resetTouchState();
        for (const touch of e.touches) {
            const target = document.elementFromPoint(touch.clientX, touch.clientY);
            if (target && target.dataset.dir) {
                this.touchState[target.dataset.dir] = true;
                target.classList.add('pressed');
            } else if (target && target.dataset.action === 'boost') {
                this.touchState.boost = true;
                target.classList.add('pressed');
            }
        }
    }

    onContextMenu(e) {
        // Prevenir menu de contexto no canvas
        if (e.target.id === 'gameCanvas' || e.target.closest('.touch-btn')) {
            e.preventDefault();
        }
    }

    resetTouchState() {
        this.touchState.up = false;
        this.touchState.down = false;
        this.touchState.left = false;
        this.touchState.right = false;
        this.touchState.boost = false;
        document.querySelectorAll('.touch-btn').forEach(btn => btn.classList.remove('pressed'));
    }

    // Update - chamado uma vez por frame
    update() {
        // Copiar estado anterior
        this.keysPrev.clear();
        for (const [key, value] of this.keys) {
            this.keysPrev.set(key, value);
        }
    }

    // Helpers
    isDown(code) { return this.keys.get(code) === true; }
    isUp(code) { return this.keys.get(code) !== true; }
    wasPressed(code) { return this.keys.get(code) === true && this.keysPrev.get(code) !== true; }
    wasReleased(code) { return this.keys.get(code) !== true && this.keysPrev.get(code) === true; }

    // Direções unificadas (teclado + touch)
    getAxisX() {
        let x = 0;
        if (this.isDown('ArrowLeft') || this.isDown('KeyA') || this.touchState.left) x -= 1;
        if (this.isDown('ArrowRight') || this.isDown('KeyD') || this.touchState.right) x += 1;
        return x;
    }

    getAxisY() {
        let y = 0;
        if (this.isDown('ArrowUp') || this.isDown('KeyW') || this.touchState.up) y -= 1;
        if (this.isDown('ArrowDown') || this.isDown('KeyS') || this.touchState.down) y += 1;
        return y;
    }

    isAccelerating() {
        return this.getAxisY() < 0;
    }

    isBraking() {
        return this.getAxisY() > 0;
    }

    isTurningLeft() {
        return this.getAxisX() < 0;
    }

    isTurningRight() {
        return this.getAxisX() > 0;
    }

    isBoostPressed() {
        return this.wasPressed('Space') || (this.touchState.boost && !this._boostPrev);
    }

    // Para detectar edge do boost no touch
    _boostPrev = false;

    updateBoostEdge() {
        const current = this.touchState.boost;
        const pressed = current && !this._boostPrev;
        this._boostPrev = current;
        return pressed;
    }
}

// Instância singleton
export const input = new Input();