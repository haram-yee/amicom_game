/**
 * 아주대 미니게임 천국 - Core Engine
 * All games are optimized for mouse/touch click interactions.
 */

(() => {
    // --- Configuration & Constants ---
    const WIDTH = 960;
    const HEIGHT = 540;

    // --- Utilities ---
    const $ = (s) => document.querySelector(s);
    const rand = (min, max) => Math.random() * (max - min) + min;
    const randi = (min, max) => Math.floor(rand(min, max + 1));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const now = () => performance.now();

    // Audio Engine
    const SFX = (() => {
        let ctx = null;
        const ensure = () => {
            if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
            return ctx;
        };
        const play = (freq, type, duration, vol = 0.1) => {
            try {
                const c = ensure();
                const o = c.createOscillator();
                const g = c.createGain();
                o.type = type;
                o.frequency.setValueAtTime(freq, c.currentTime);
                g.gain.setValueAtTime(vol, c.currentTime);
                g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + duration);
                o.connect(g);
                g.connect(c.destination);
                o.start();
                o.stop(c.currentTime + duration);
            } catch (e) {}
        };
        return {
            click: () => play(800, 'square', 0.1, 0.05),
            hit: () => play(400, 'triangle', 0.2, 0.1),
            hurt: () => play(150, 'sawtooth', 0.3, 0.1),
            jump: () => play(600, 'sine', 0.15, 0.08),
            shoot: () => play(1200, 'square', 0.05, 0.03),
            explosion: () => play(100, 'sawtooth', 0.5, 0.1)
        };
    })();

    // --- State Management ---
    const state = {
        screen: 'home',
        game: null,
        currentKey: null,
        score: 0,
        highScores: {}
    };

    // --- UI Elements ---
    const screenHome = $('#screenHome');
    const screenGame = $('#screenGame');
    const headerActions = $('#headerActions');
    const hudGameTitle = $('#hudGameTitle');
    const currentScoreText = $('#currentScore');
    const hudExtra = $('#hudExtra');
    const modalScore = $('#modalScore');
    const finalScoreText = $('#finalScore');
    const moleGrid = $('#moleGrid');
    const canvas = $('#gameCanvas');
    const ctx = canvas.getContext('2d');

    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    // --- Core Functions ---
    function setScreen(s) {
        state.screen = s;
        screenHome.classList.toggle('active', s === 'home');
        screenGame.classList.toggle('active', s === 'game');
        headerActions.classList.toggle('hidden', s === 'home');
        if (s === 'home') stopGame();
    }

    function updateHUD(score, extra = '') {
        state.score = score;
        currentScoreText.textContent = score;
        hudExtra.textContent = extra;
    }

    function showGameOver(score, msg = "훌륭한 실력이네요!") {
        finalScoreText.textContent = score;
        $('#modalMsg').textContent = msg;
        modalScore.style.display = 'flex';
    }

    function hideGameOver() {
        modalScore.style.display = 'none';
    }

    function startGame(key) {
        hideGameOver();
        stopGame();
        state.currentKey = key;
        state.score = 0;
        updateHUD(0);
        setScreen('game');

        const config = {
            canvas, ctx, 
            onEnd: (score, msg) => {
                showGameOver(score, msg);
                SFX.hurt();
            },
            onScore: (s, extra) => updateHUD(s, extra)
        };

        if (key === 'mole') {
            hudGameTitle.textContent = '두더지 잡기';
            moleGrid.classList.remove('hidden');
            state.game = new MoleGame(config);
        } else if (key === 'dino') {
            hudGameTitle.textContent = '공룡 게임';
            moleGrid.classList.add('hidden');
            state.game = new DinoGame(config);
        } else if (key === 'asteroids') {
            hudGameTitle.textContent = '소행성 격파';
            moleGrid.classList.add('hidden');
            state.game = new AsteroidsGame(config);
        } else if (key === 'duck') {
            hudGameTitle.textContent = '덕 헌트';
            moleGrid.classList.add('hidden');
            state.game = new DuckHuntGame(config);
        }

        if (state.game) state.game.start();
    }

    function stopGame() {
        if (state.game) state.game.stop();
        state.game = null;
        moleGrid.classList.add('hidden');
    }

    // --- Game: 1) Mole Game ---
    class MoleGame {
        constructor({ onEnd, onScore }) {
            this.onEnd = onEnd;
            this.onScore = onScore;
            this.score = 0;
            this.active = false;
            this.holes = Array.from($('.mole-grid').children);
            this.molesLeft = 20;
            this.bombsLeft = 5;
            this.timer = null;
            this.speed = 3600; // 9x slower than 400ms
        }

        start() {
            this.active = true;
            this.score = 0;
            this.molesLeft = 20;
            this.bombsLeft = 5;
            this.speed = 3600; 
            this.spawn();
            this.updateHud();
        }

        stop() {
            this.active = false;
            clearTimeout(this.timer);
            this.holes.forEach(h => h.querySelector('.mole').classList.remove('up', 'bomb'));
        }

        updateHud() {
            this.onScore(this.score, `두더지: ${this.molesLeft}`);
        }

        spawn() {
            if (!this.active) return;
            
            const idx = randi(0, 8);
            const hole = this.holes[idx];
            const mole = hole.querySelector('.mole');

            if (mole.classList.contains('up')) {
                this.timer = setTimeout(() => this.spawn(), 500);
                return;
            }

            const isBomb = Math.random() < 0.2 && this.bombsLeft > 0;
            if (isBomb) this.bombsLeft--;

            mole.classList.add('up');
            if (isBomb) mole.classList.add('bomb');

            const upTime = rand(1800, this.speed);
            
            setTimeout(() => {
                mole.classList.remove('up', 'bomb');
            }, upTime);

            // Very slow speed up
            this.speed = Math.max(1000, this.speed * 0.99);

            const nextSpawn = rand(1000, this.speed);
            this.timer = setTimeout(() => {
                if (this.molesLeft + this.bombsLeft > 0) {
                    this.spawn();
                } else {
                    const checkEnd = () => {
                        if (!document.querySelector('.mole.up')) {
                            this.onEnd(this.score, "모든 두더지가 지나갔습니다!");
                        } else {
                            this.timer = setTimeout(checkEnd, 500);
                        }
                    };
                    checkEnd();
                }
            }, nextSpawn);

            if (!isBomb) this.molesLeft--;
        }

        handleHoleClick(e) {
            if (!this.active) return;
            const hole = e.currentTarget;
            const mole = hole.querySelector('.mole');
            if (mole.classList.contains('up')) {
                if (mole.classList.contains('bomb')) {
                    this.score = Math.max(0, this.score - 50);
                    SFX.explosion();
                } else {
                    this.score += 10;
                    SFX.click();
                }
                mole.classList.remove('up', 'bomb');
                this.updateHud();
            }
        }
    }

    // --- Game: 2) Dino Game ---
    class DinoGame {
        constructor({ ctx, onEnd, onScore }) {
            this.ctx = ctx;
            this.onEnd = onEnd;
            this.onScore = onScore;
            this.score = 0;
            this.active = false;
            this.raf = null;
            
            this.dino = { x: 50, y: HEIGHT - 64, w: 44, h: 44, vy: 0, jumping: false };
            this.gravity = 0.8;
            this.obstacles = [];
            this.speed = 6;
            this.spawnTimer = 0;
            
            this.lastT = 0;
            this.dinoImg = new Image();
            this.dinoImg.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAOEAAADhCAMAAAAJbSJIAAAAY1BMVEX///9TU1NJSUlOTk5FRUXx8fHc3NyBgYHGxsZKSkqxsbG0tLRNTU3f399RUVFDQ0OWlpY7Ozv4+Pg5OTkzMzNiYmJ3d3dra2t9fX1YWFheXl6rq6vq6uqenp6FhYXk5OSSkpIICVG/AAAERElEQVR4nO2dfXuyIBSHF5rlSzpra21tte//KR8B2yhFPOoEfH73dfVPzHbupJTDgZ6eAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADCYLRnbEVMJQ0YiDG1HTGVFJbcdMRUY/oeGge2I+7MW0A3lcbaj70H0UlSEZMNVWIRh+BLZjt9MNEBO0fTNMA/yIMgXbFjHm8bLNdyJp1K2XMP6HMIQhm5xZ3gVTy3YMD9uOG/9rxe+Ga4CQW8/Dw3JwNAFYAhD2/GbgSEMbcdvBoYwtB2/GRjC0Hb8ZmAIQ9vxmzEZ2o5vPDC0Hd94YGg7vvHAcNPgy3bIREyGwSPsZDtkIuQrfrCxHTIRGPpvuNMZ5rqavfk/h9skTdOEfgscJRXpV6YRfEvbSeavuzyFcRyXKfm4pGTVgRpBpzrjhk/4MbphyrpmQmE4JzDU0V2Q4LHhruaq+xb13vCdV01yOgV9NnztV0sCwzmB4QO+GsaLN6zG4lmW6cffUSn+oKJv0VoeZD/j+tJuanvzW4iW6Q1HJe8LZwz1Xcvr6QkYCpZveCUb5vLezjHD1cdFJG3V5u2peuJypKwTEW/W8RpxcscMZQKXqc1JSC38lS9Uv03OGQoytTnpvwIGhrYwGfZfW+CpIWGdVpuhyAIfXDPMeeKWp3v540L+krkz5K+TnD8dM1zFjCd7BWyYoINji6mB4ZzAEIYwtA8MYeiBYfcUywIMT4ySBvXRUDJwkOST4bBB0v9pmPEda8qjbaNHpjOMz3sntw+a7nM4oOhhFs4lz99OcSL7T9TNy1rUV2wnOJOuGkq0lYYwVHD1cyiBof+GUcl4InGoXFYdy4rEtkUX67PI4A4V/BLpXw9W3D0NHE/Vu5n5wFBDH86eBIb+GzLyxLY4wHJhEAVenLC5fBAMRYHD8Wo7cCKEmUOP9sxVIaQZYegoMFTwbnduyangdRQtmnFjNYJlwyoaJsvomHwwwzOFenSz2uS2iWesMUxK2q8I9CIOD3rD3n3tFm58F28jdXPbLlhnSNi/lELHrymIM0Pg/hzSDZMy/As6zuGazDjDPf0fkqOaEr0h0xj6xp2h6C71ZviyM7JlGQZyYd5eNKg55MUYZs1mmZ1bsmEEQxL77y/J84z1mrMarku5uCorZkzbScM8FsneZvPEhoe6rLUcabhOlF0cDFdSYZi/iaLhlmz2xL1UZqST5Dzy+r4r4x8OhndLGAYXXbOj3zS7W3evMPUHaWhYEOWc4ef38w/fhm8tPw0pwHAphseruCNtNteG6g3rI9oGR6ivh2JUUTab66WX6qDjkffC7Z/m6nVPU4+t2kVes7+e0FDHyabu0j3GH2Z4fH1vaaBEZYL/8ltNaZhjjw6NzjjesB0lmVOeCce18RuCsU5Cjva0q/OmNFTSrWxsbYObhkqmeazhP67oTGX2NsCbAAAAAElFTkSuQmCC';
        }

        start() {
            this.active = true;
            this.score = 0;
            this.speed = 6;
            this.obstacles = [];
            this.dino.y = HEIGHT - 64;
            this.dino.vy = 0;
            this.lastT = now();
            this.loop();
            this.boundMove = (e) => this.jump();
            canvas.addEventListener('mousedown', this.boundMove);
        }

        stop() {
            this.active = false;
            cancelAnimationFrame(this.raf);
            canvas.removeEventListener('mousedown', this.boundMove);
        }

        jump() {
            if (this.dino.y >= HEIGHT - 64) {
                this.dino.vy = -16;
                SFX.jump();
            }
        }

        loop() {
            if (!this.active) return;
            const t = now();
            this.lastT = t;

            this.update();
            this.draw();
            this.raf = requestAnimationFrame(() => this.loop());
        }

        update() {
            this.score++;
            this.speed += 0.001;
            
            // Physics
            this.dino.vy += this.gravity;
            this.dino.y += this.dino.vy;
            if (this.dino.y > HEIGHT - 64) {
                this.dino.y = HEIGHT - 64;
                this.dino.vy = 0;
            }

            // Obstacles
            this.spawnTimer--;
            if (this.spawnTimer <= 0) {
                const type = Math.random();
                if (type < 0.2 && this.score > 500) {
                    this.obstacles.push({ type: 'bird', x: WIDTH, y: HEIGHT - rand(80, 150), w: 40, h: 30, flap: 0 });
                } else if (type < 0.4) {
                    const count = randi(2, 3);
                    for (let i = 0; i < count; i++) {
                        this.obstacles.push({ type: 'tree', x: WIDTH + (i * 25), y: HEIGHT - 60, w: 20, h: 30 + rand(0, 20) });
                    }
                } else {
                    this.obstacles.push({ type: 'tree', x: WIDTH, y: HEIGHT - 60, w: 20, h: 30 + rand(0, 20) });
                }
                this.spawnTimer = rand(50, 100) / (this.speed / 6);
            }

            for (let i = this.obstacles.length - 1; i >= 0; i--) {
                const o = this.obstacles[i];
                o.x -= this.speed;
                if (o.type === 'bird') {
                    o.flap += 0.2;
                }
                
                const hitX = this.dino.x + 5, hitY = this.dino.y + 5, hitW = this.dino.w - 10, hitH = this.dino.h - 10;
                if (hitX < o.x + o.w && hitX + hitW > o.x &&
                    hitY < o.y + o.h && hitY + hitH > o.y) {
                    this.active = false;
                    this.onEnd(this.score, "장애물에 부딪혔습니다!");
                }

                if (o.x + o.w < -100) this.obstacles.splice(i, 1);
            }

            this.onScore(this.score, `SPEED: ${this.speed.toFixed(1)}`);
        }

        draw() {
            this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
            
            this.ctx.strokeStyle = '#333';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.moveTo(0, HEIGHT - 20);
            this.ctx.lineTo(WIDTH, HEIGHT - 20);
            this.ctx.stroke();

            // Invert colors for Dino to match dark background and make it visible
            this.ctx.save();
            this.ctx.filter = 'invert(1)'; 
            this.ctx.drawImage(this.dinoImg, this.dino.x, this.dino.y, this.dino.w, this.dino.h);
            this.ctx.restore();

            this.obstacles.forEach(o => {
                if (o.type === 'tree') {
                    this.ctx.fillStyle = '#ff3e3e';
                    this.ctx.fillRect(o.x + 7, o.y, 6, o.h);
                    this.ctx.fillRect(o.x, o.y + 10, 14, 5);
                    this.ctx.fillRect(o.x, o.y + 5, 4, 5);
                    this.ctx.fillRect(o.x + 16, o.y + 5, 4, 5);
                } else if (o.type === 'bird') {
                    this.ctx.fillStyle = '#00ffaa';
                    const bx = o.x, by = o.y;
                    this.ctx.fillRect(bx + 10, by + 10, 20, 10);
                    this.ctx.fillRect(bx + 30, by + 5, 10, 5);
                    const wingY = Math.sin(o.flap) > 0 ? -10 : 10;
                    this.ctx.fillRect(bx + 15, by + 10 + wingY, 10, 5);
                }
            });
        }
    }

    // --- Game: 3) Asteroids Game ---
    class AsteroidsGame {
        constructor({ ctx, onEnd, onScore }) {
            this.ctx = ctx;
            this.onEnd = onEnd;
            this.onScore = onScore;
            this.active = false;
            this.raf = null;
            this.ship = { x: WIDTH / 2, y: HEIGHT / 2, angle: 0 };
            this.bullets = [];
            this.asteroids = [];
            this.score = 0;
            this.hp = 3;
            this.mouse = { x: 0, y: 0 };
            this.particles = [];
        }

        start() {
            this.active = true;
            this.score = 0;
            this.hp = 3;
            this.bullets = [];
            this.asteroids = [];
            this.particles = [];
            this.loop();
            this.boundMove = (e) => this.updateMouse(e);
            this.boundShoot = () => this.shoot();
            canvas.addEventListener('mousemove', this.boundMove);
            canvas.addEventListener('click', this.boundShoot);
        }

        stop() {
            this.active = false;
            cancelAnimationFrame(this.raf);
            canvas.removeEventListener('mousemove', this.boundMove);
            canvas.removeEventListener('click', this.boundShoot);
        }

        updateMouse(e) {
            const rect = canvas.getBoundingClientRect();
            this.mouse.x = (e.clientX - rect.left) * (WIDTH / rect.width);
            this.mouse.y = (e.clientY - rect.top) * (HEIGHT / rect.height);
            this.ship.angle = Math.atan2(this.mouse.y - this.ship.y, this.mouse.x - this.ship.x);
        }

        shoot() {
            if (!this.active) return;
            this.bullets.push({
                x: this.ship.x + Math.cos(this.ship.angle) * 20,
                y: this.ship.y + Math.sin(this.ship.angle) * 20,
                vx: Math.cos(this.ship.angle) * 12,
                vy: Math.sin(this.ship.angle) * 12,
                life: 60
            });
            SFX.shoot();
        }

        loop() {
            if (!this.active) return;
            this.update();
            this.draw();
            this.raf = requestAnimationFrame(() => this.loop());
        }

        update() {
            // Speed Multiplier: 1.1x per 100 points, max 2x
            const speedMult = Math.min(2, Math.pow(1.1, Math.floor(this.score / 100)));

            if (Math.random() < 0.013) {
                const side = randi(0, 3);
                let x, y;
                if (side === 0) { x = rand(0, WIDTH); y = -50; }
                else if (side === 1) { x = WIDTH + 50; y = rand(0, HEIGHT); }
                else if (side === 2) { x = rand(0, WIDTH); y = HEIGHT + 50; }
                else { x = -50; y = rand(0, HEIGHT); }
                
                const angle = Math.atan2(this.ship.y - y, this.ship.x - x);
                const speed = rand(0.75, 2) * speedMult;
                this.asteroids.push({
                    x, y,
                    vx: Math.cos(angle) * speed,
                    vy: Math.sin(angle) * speed,
                    r: rand(30, 70),
                    rot: 0,
                    vrot: rand(-0.05, 0.05)
                });
            }

            for (let i = this.bullets.length - 1; i >= 0; i--) {
                const b = this.bullets[i];
                b.x += b.vx; b.y += b.vy; b.life--;
                if (b.life <= 0) this.bullets.splice(i, 1);
            }

            for (let i = this.particles.length - 1; i >= 0; i--) {
                const p = this.particles[i];
                p.x += p.vx; p.y += p.vy; p.life -= 0.02;
                if (p.life <= 0) this.particles.splice(i, 1);
            }

            for (let i = this.asteroids.length - 1; i >= 0; i--) {
                const a = this.asteroids[i];
                a.x += a.vx; a.y += a.vy; a.rot += a.vrot;

                const dist = Math.hypot(this.ship.x - a.x, this.ship.y - a.y);
                if (dist < a.r + 15) {
                    this.hp--;
                    this.createExplosion(a.x, a.y, '#ff3e3e');
                    this.asteroids.splice(i, 1);
                    SFX.hurt();
                    if (this.hp <= 0) {
                        this.active = false;
                        this.onEnd(this.score, "기지가 함락되었습니다!");
                    }
                    continue;
                }

                for (let j = this.bullets.length - 1; j >= 0; j--) {
                    const b = this.bullets[j];
                    const bDist = Math.hypot(b.x - a.x, b.y - a.y);
                    if (bDist < a.r) {
                        this.score += 50;
                        this.createExplosion(a.x, a.y, '#fff');
                        this.asteroids.splice(i, 1);
                        this.bullets.splice(j, 1);
                        SFX.explosion();
                        break;
                    }
                }
            }
            this.onScore(this.score, `HP: ${"❤️".repeat(this.hp)} SPEED: x${speedMult.toFixed(1)}`);
        }

        createExplosion(x, y, color) {
            for (let i = 0; i < 10; i++) {
                this.particles.push({
                    x, y,
                    vx: rand(-3, 3),
                    vy: rand(-3, 3),
                    life: 1,
                    color
                });
            }
        }

        draw() {
            this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
            
            this.particles.forEach(p => {
                this.ctx.globalAlpha = p.life;
                this.ctx.fillStyle = p.color;
                this.ctx.fillRect(p.x, p.y, 3, 3);
            });
            this.ctx.globalAlpha = 1;

            this.ctx.save();
            this.ctx.translate(this.ship.x, this.ship.y);
            this.ctx.rotate(this.ship.angle);
            this.ctx.fillStyle = '#0d1117';
            this.ctx.strokeStyle = '#00ffaa';
            this.ctx.lineWidth = 3;
            this.ctx.beginPath();
            this.ctx.arc(0, 0, 15, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();
            this.ctx.fillStyle = '#00ffaa';
            this.ctx.fillRect(5, -4, 20, 8);
            this.ctx.restore();

            this.ctx.fillStyle = '#fff';
            this.bullets.forEach(b => {
                this.ctx.beginPath();
                this.ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.shadowBlur = 10;
                this.ctx.shadowColor = '#00ffaa';
            });
            this.ctx.shadowBlur = 0;

            this.ctx.strokeStyle = '#8b949e';
            this.ctx.lineWidth = 2;
            this.asteroids.forEach(a => {
                this.ctx.save();
                this.ctx.translate(a.x, a.y);
                this.ctx.rotate(a.rot);
                this.ctx.beginPath();
                for (let k = 0; k < 8; k++) {
                    const angle = (k / 8) * Math.PI * 2;
                    const pr = a.r * (0.9 + Math.sin(k * 123.45) * 0.1);
                    const px = Math.cos(angle) * pr;
                    const py = Math.sin(angle) * pr;
                    if (k === 0) this.ctx.moveTo(px, py); else this.ctx.lineTo(px, py);
                }
                this.ctx.closePath();
                this.ctx.stroke();
                this.ctx.restore();
            });
        }
    }

    // --- Game: 4) Duck Hunt ---
    class DuckHuntGame {
        constructor({ ctx, onEnd, onScore }) {
            this.ctx = ctx;
            this.onEnd = onEnd;
            this.onScore = onScore;
            this.active = false;
            this.raf = null;
            this.ducks = [];
            this.score = 0;
            this.lives = 3;
            this.lastT = 0;
            this.hits = [];
        }

        start() {
            this.active = true;
            this.score = 0;
            this.lives = 3;
            this.ducks = [];
            this.hits = [];
            this.lastT = now();
            this.loop();
            this.boundShoot = (e) => this.shoot(e);
            canvas.addEventListener('click', this.boundShoot);
        }

        stop() {
            this.active = false;
            cancelAnimationFrame(this.raf);
            canvas.removeEventListener('click', this.boundShoot);
        }

        shoot(e) {
            if (!this.active) return;
            const rect = canvas.getBoundingClientRect();
            const x = (e.clientX - rect.left) * (WIDTH / rect.width);
            const y = (e.clientY - rect.top) * (HEIGHT / rect.height);
            SFX.shoot();

            for (let i = this.ducks.length - 1; i >= 0; i--) {
                const d = this.ducks[i];
                const dist = Math.hypot(x - d.x, y - d.y);
                if (dist < 93.5) {
                    this.score += 100;
                    this.hits.push({ x: d.x, y: d.y, life: 30 });
                    this.ducks.splice(i, 1);
                    SFX.hit();
                    break;
                }
            }
        }

        loop() {
            if (!this.active) return;
            const t = now();
            this.lastT = t;
            this.update();
            this.draw();
            this.raf = requestAnimationFrame(() => this.loop());
        }

        update() {
            // Limit to 3 ducks on screen, lower frequency
            if (this.ducks.length < 3 && Math.random() < 0.02) {
                const fromLeft = Math.random() < 0.5;
                this.ducks.push({
                    x: fromLeft ? -100 : WIDTH + 100,
                    y: rand(50, HEIGHT - 180),
                    vx: rand(2, 5) * (fromLeft ? 1 : -1), // Slower speed
                    vy: rand(-1, 1),
                    t: 0,
                    flap: 0
                });
            }

            for (let i = this.ducks.length - 1; i >= 0; i--) {
                const d = this.ducks[i];
                d.x += d.vx;
                d.y += d.vy + Math.sin(d.t * 0.1) * 3;
                d.t++;
                d.flap = Math.sin(d.t * 0.4);

                if ((d.vx > 0 && d.x > WIDTH + 150) || (d.vx < 0 && d.x < -150)) {
                    this.ducks.splice(i, 1);
                    this.lives--;
                    SFX.hurt();
                    if (this.lives <= 0) {
                        this.active = false;
                        this.onEnd(this.score, "모든 생명을 잃었습니다!");
                    }
                }
            }

            for (let i = this.hits.length - 1; i >= 0; i--) {
                this.hits[i].life--;
                if (this.hits[i].life <= 0) this.hits.splice(i, 1);
            }

            this.onScore(this.score, `LIVES: ${"❤️".repeat(this.lives)}`);
        }

        draw() {
            this.ctx.clearRect(0, 0, WIDTH, HEIGHT);
            const grad = this.ctx.createLinearGradient(0, 0, 0, HEIGHT);
            grad.addColorStop(0, '#0d1b2d');
            grad.addColorStop(1, '#1a1f26');
            this.ctx.fillStyle = grad;
            this.ctx.fillRect(0, 0, WIDTH, HEIGHT);

            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
            for(let i=0; i<5; i++) {
                this.ctx.beginPath();
                this.ctx.ellipse(100 + i*200, 100 + (i%2)*50, 60, 20, 0, 0, Math.PI*2);
                this.ctx.fill();
            }

            this.ducks.forEach(d => {
                this.ctx.save();
                this.ctx.translate(d.x, d.y);
                if (d.vx < 0) this.ctx.scale(-1.7, 1.7);
                else this.ctx.scale(1.7, 1.7);
                this.ctx.fillStyle = '#8b5a2b';
                this.ctx.fillRect(-20, -12, 40, 24);
                this.ctx.fillRect(-24, -8, 48, 16);
                this.ctx.fillStyle = '#2e7d32';
                this.ctx.fillRect(12, -24, 20, 20);
                this.ctx.fillRect(16, -28, 12, 28);
                this.ctx.fillStyle = '#fff';
                this.ctx.fillRect(24, -20, 4, 4);
                this.ctx.fillStyle = '#ffb300';
                this.ctx.fillRect(28, -16, 12, 8);
                this.ctx.fillStyle = '#5d4037';
                const wingY = d.flap > 0 ? -20 : 4;
                this.ctx.fillRect(-10, wingY, 20, 16);
                this.ctx.restore();
            });

            this.hits.forEach(h => {
                this.ctx.fillStyle = '#fff';
                this.ctx.font = 'bold 24px ' + getComputedStyle(document.body).getPropertyValue('--font-pixel');
                this.ctx.fillText('HIT!', h.x, h.y - (30 - h.life));
            });

            this.ctx.fillStyle = '#1b5e20';
            this.ctx.fillRect(0, HEIGHT - 80, WIDTH, 80);
            this.ctx.fillStyle = '#2e7d32';
            for(let i=0; i<WIDTH; i+=20) {
                this.ctx.beginPath();
                this.ctx.moveTo(i, HEIGHT - 80);
                this.ctx.lineTo(i+10, HEIGHT - 110);
                this.ctx.lineTo(i+20, HEIGHT - 80);
                this.ctx.fill();
            }
        }
    }

    // --- Event Listeners ---
    document.querySelectorAll('.game-card').forEach(card => {
        card.addEventListener('click', () => startGame(card.dataset.game));
    });

    $('#btnBackToMenu').addEventListener('click', () => setScreen('home'));
    $('#btnHome').addEventListener('click', () => { hideGameOver(); setScreen('home'); });
    $('#btnRestart').addEventListener('click', () => startGame(state.currentKey));

    $('.mole-grid').querySelectorAll('.hole').forEach(hole => {
        hole.addEventListener('click', (e) => {
            if (state.game instanceof MoleGame) state.game.handleHoleClick(e);
        });
    });

    setScreen('home');
})();
