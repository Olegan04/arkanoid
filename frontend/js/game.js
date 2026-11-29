class Game {
    constructor(canvas, options) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.options = options;
        this.width = canvas.width;
        this.height = canvas.height;

        this.state = 'idle';
        this.countdownTime = 0;
        this.isTimerRunning = false;
        
        this.score = 0;
        this.lives = options.lives;
        this.remainingMs = options.totalMs;
        this.lastFrameTime = null;
        this.rafId = null;
        
        this.keys = { 
            left: false, 
            right: false,
            keyLeft: options.keyLeft || 'ArrowLeft',
            keyRight: options.keyRight || 'ArrowRight'
        };

        this._loop = this._loop.bind(this);
        this._init();
        this._render();
    }

    _init() {
        this.paddle = { w: 120, h: 14, x: (this.width - 120) / 2, y: this.height - 40, speed: 520 };
        this._createBricks();
        this._resetBall();
    }

    _createBricks() {
        this.bricks = [];
        const cols = 10, padding = 6, topOffset = 40, sideMargin = 20;
        const totalW = this.width - sideMargin * 2;
        const unitW = (totalW - padding * (cols - 1)) / cols;
        const rows = 5;
        const rowHeights = [28, 24, 22, 28, 26];
        let y = topOffset;

        for (let r = 0; r < rows; r++) {
            const h = rowHeights[r];
            let c = 0;
            while (c < cols) {
                const span = (Math.random() < 0.15 && c < cols - 1) ? 2 : 1;
                const w = unitW * span + padding * (span - 1);
                const x = sideMargin + c * (unitW + padding);
                const color = `hsl(${(r * 60) % 360} 70% 55%)`;
                this.bricks.push({ x, y, w, h, color, dead: false });
                c += span;
            }
            y += h + padding;
        }
    }

    _resetBall() {
        this.ball = {
            x: this.paddle.x + this.paddle.w / 2, y: this.paddle.y - 20,
            r: 8, dx: 0, dy: 0, speed: 340, attached: true, prevY: this.paddle.y - 20,
        };
        this.isTimerRunning = false;
    }

    _launchBall() {
        if (!this.ball.attached) return;
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
        this.ball.dx = Math.cos(angle) * this.ball.speed;
        this.ball.dy = Math.sin(angle) * this.ball.speed;
        this.ball.attached = false;
        this.isTimerRunning = true;
    }

    start() {
        this.state = 'playing';
        this.lastFrameTime = null;
        this.rafId = requestAnimationFrame(this._loop);
    }

    pause() {
        if (this.state === 'playing') {
            this.state = 'paused';
            if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
        } else if (this.state === 'paused') {
            this.state = 'countdown';
            this.countdownTime = 3.0; 
            this.lastFrameTime = null;
            this.rafId = requestAnimationFrame(this._loop);
        }
    }

    isPaused() { return this.state === 'paused'; }
    destroy() { this.state = 'ended'; if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; } }

    handleKeyDown(e) {
        if (e.code === this.keys.keyLeft) { this.keys.left = true; e.preventDefault(); }
        if (e.code === this.keys.keyRight) { this.keys.right = true; e.preventDefault(); }
        if (e.code === 'Space' && this.ball.attached && this.state === 'playing') {
            e.preventDefault(); this._launchBall();
        }
    }

    handleKeyUp(e) {
        if (e.code === this.keys.keyLeft) this.keys.left = false;
        if (e.code === this.keys.keyRight) this.keys.right = false;
    }

    setKeys({ left, right }) {
        if (left)  this.keys.keyLeft  = left;
        if (right) this.keys.keyRight = right;
        this.keys.left = false; 
        this.keys.right = false;
    }

    _loop(ts) {
        if (this.state !== 'playing' && this.state !== 'countdown') {
            this.lastFrameTime = null; return;
        }
        
        if (this.lastFrameTime === null) this.lastFrameTime = ts;
        let dt = (ts - this.lastFrameTime) / 1000;
        this.lastFrameTime = ts;
        if (dt > 0.1) dt = 0.1;

        if (this.state === 'countdown') {
            this.countdownTime -= dt;
            if (this.countdownTime <= 0) this.state = 'playing';
            this._render();
            this.rafId = requestAnimationFrame(this._loop);
            return;
        }

        if (this.isTimerRunning && !this.options.isTest) {
            this.remainingMs -= dt * 1000;
            if (this.remainingMs <= 0) {
                this.remainingMs = 0;
                this._end('lose', 'Время вышло');
                return;
            }
        }

        this._update(dt);
        if (this.state !== 'playing') return;

        this._render();
        this.options.onTick?.({ score: this.score, lives: this.lives, remainingMs: this.remainingMs });
        this.rafId = requestAnimationFrame(this._loop);
    }

    _update(dt) {
        const p = this.paddle;
        const b = this.ball;

        if (this.keys.left)  p.x -= p.speed * dt;
        if (this.keys.right) p.x += p.speed * dt;
        p.x = Math.max(0, Math.min(this.width - p.w, p.x));

        if (b.attached) {
            b.x = p.x + p.w / 2;
            b.y = p.y - b.r - 2;
            return;
        }

        b.prevY = b.y;
        b.x += b.dx * dt;
        b.y += b.dy * dt;

        if (b.x - b.r < 0) { b.x = b.r; b.dx = Math.abs(b.dx); }
        if (b.x + b.r > this.width) { b.x = this.width - b.r; b.dx = -Math.abs(b.dx); }
        if (b.y - b.r < 0) { b.y = b.r; b.dy = Math.abs(b.dy); }

        if (b.dy > 0 && b.y + b.r >= p.y && b.y - b.r <= p.y + p.h && b.x >= p.x - b.r && b.x <= p.x + p.w + b.r) {
            const hit = (b.x - (p.x + p.w / 2)) / (p.w / 2);
            const maxAngle = Math.PI / 3;
            const angle = Math.max(-maxAngle, Math.min(maxAngle, hit * maxAngle));
            const speed = Math.hypot(b.dx, b.dy);
            b.dx = Math.sin(angle) * speed;
            b.dy = -Math.cos(angle) * speed;
            b.y = p.y - b.r - 1;
        }

        for (const brick of this.bricks) {
            if (brick.dead) continue;
            const cx = Math.max(brick.x, Math.min(b.x, brick.x + brick.w));
            const cy = Math.max(brick.y, Math.min(b.y, brick.y + brick.h));
            const ddx = b.x - cx;
            const ddy = b.y - cy;
            if (ddx * ddx + ddy * ddy >= b.r * b.r) continue;

            const hitFromBelow = b.dy < 0 && b.prevY + b.r > brick.y + brick.h;
            const hitBottomHalf = cy > brick.y + brick.h * 0.5;

            if (hitFromBelow && hitBottomHalf) {
                brick.dead = true;
                this.score += 10;
                b.dy = -b.dy;
                b.y = brick.y + brick.h + b.r + 1;
            } else {
                const overlapL = b.x + b.r - brick.x;
                const overlapR = brick.x + brick.w - (b.x - b.r);
                const overlapT = b.y + b.r - brick.y;
                const overlapB = brick.y + brick.h - (b.y - b.r);
                const m = Math.min(overlapL, overlapR, overlapT, overlapB);
                if (m === overlapL)      { b.x = brick.x - b.r - 1;          b.dx = -Math.abs(b.dx); }
                else if (m === overlapR) { b.x = brick.x + brick.w + b.r + 1; b.dx =  Math.abs(b.dx); }
                else if (m === overlapT) { b.y = brick.y - b.r - 1;          b.dy = -Math.abs(b.dy); }
                else                     { b.y = brick.y + brick.h + b.r + 1; b.dy =  Math.abs(b.dy); }
            }
            break;
        }

        if (b.y - b.r > this.height) {
            if (this.options.isTest) {
                this._resetBall(); return;
            }
            this.lives -= 1;
            if (this.lives <= 0) { this._end('lose', 'Все попытки потеряны'); return; }
            this._resetBall(); return;
        }

        if (this.bricks.every(br => br.dead)) {
            if (this.options.isTest) {
                this._createBricks();
                this._resetBall();
                return;
            }
            this._end('win', 'Все плиты уничтожены');
        }
    }

    _render() {
        const ctx = this.ctx;
        ctx.fillStyle = '#0b1020';
        ctx.fillRect(0, 0, this.width, this.height);

        for (const br of this.bricks) {
            if (br.dead) continue;
            ctx.fillStyle = br.color;
            ctx.fillRect(br.x, br.y, br.w, br.h);
            ctx.strokeStyle = 'rgba(255,255,255,0.25)';
            ctx.strokeRect(br.x + 0.5, br.y + 0.5, br.w - 1, br.h - 1);
        }

        ctx.fillStyle = '#61dafb';
        ctx.fillRect(this.paddle.x, this.paddle.y, this.paddle.w, this.paddle.h);

        ctx.beginPath();
        ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();

        if (this.ball.attached && this.state === 'playing') {
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.font = '14px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Пробел или клик — запуск шарика', this.width / 2, this.paddle.y - 40);
        }

        if (this.state === 'paused') {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(0, 0, this.width, this.height);
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 32px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('ПАУЗА', this.width / 2, this.height / 2);
            ctx.font = '16px sans-serif';
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.fillText('Нажмите «Выйти», чтобы завершить игру', this.width / 2, this.height / 2 + 40);
        }

        if (this.state === 'countdown') {
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillRect(0, 0, this.width, this.height);
            ctx.fillStyle = '#61dafb';
            ctx.font = 'bold 72px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const number = Math.ceil(this.countdownTime);
            ctx.fillText(number > 0 ? number : 'GO!', this.width / 2, this.height / 2);
        }
    }

    _end(kind, reason) {
        this.state = 'ended';
        if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = null; }
        const elapsedMs = this.options.totalMs - this.remainingMs;
        const lives_spent = this.options.lives - this.lives;

        this.options.onEnd?.({ 
            result: kind, 
            reason, 
            score: this.score, 
            lives_spent: lives_spent,
            elapsedMs 
        });

    }
}