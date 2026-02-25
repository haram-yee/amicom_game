/**
 * T-Rex runner
 * @see https://github.com/wayou/t-rex-runner
 */

document.addEventListener('DOMContentLoaded', () => {
  const dinoGame = {
    init(app) {
      this.app = app; // Reference to the main app
      this.container = document.getElementById('dinoContainer');
      this.canvas = document.getElementById('dino-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.ground = document.getElementById('dino-ground');

      this.dimensions = {
        WIDTH: 960,
        HEIGHT: 540,
      };

      this.spritePos = {};
      this.spriteImage = new Image();
      this.spriteImage.src = 'https://raw.githubusercontent.com/wayou/t-rex-runner/master/assets/default_100_percent/100-percent-sprite.png';

      this.tRex = null;
      this.horizon = null;
      this.obstacles = [];

      this.runningTime = 0;
      this.msPerFrame = 1000 / 60;
      this.currentSpeed = this.config.SPEED;

      this.activated = false;
      this.playing = false;
      this.crashed = false;
      this.paused = false;

      this.loadImages();
    },

    loadImages() {
      this.spriteImage.onload = () => {
        this.spritePos.TREX = { x: 848, y: 2 };
        this.spritePos.CACTUS_SMALL = { x: 446, y: 2 };
        this.spritePos.CACTUS_LARGE = { x: 652, y: 2 };
        this.spritePos.PTERODACTYL = { x: 260, y: 2 };
        this.spritePos.RESTART = { x: 2, y: 2 };
        this.spritePos.TEXT_SPRITE = { x: 1294, y: 2 };
        this.spritePos.CLOUD = { x: 166, y: 2 };
        this.spritePos.HORIZON = { x: 2, y: 104 };

        this.initGame();
      };
    },

    initGame() {
        this.canvas.width = this.dimensions.WIDTH;
        this.canvas.height = this.dimensions.HEIGHT;

        this.horizon = new Horizon(this.canvas, this.spritePos, this.dimensions, this.config.GAP_COEFFICIENT);
        this.tRex = new Trex(this.canvas, this.spritePos.TREX);

        this.ctx.fillStyle = '#f7f7f7';
        this.ctx.fill();
        this.horizon.draw();

        this.startListening();
    },

    startListening() {
        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        document.addEventListener('keyup', (e) => this.onKeyUp(e));
        this.container.addEventListener('click', () => this.onJump());
    },

    onKeyDown(e) {
        if (this.crashed) return;
        if (e.code === 'Space' || e.code === 'ArrowUp') {
            this.onJump();
        }
    },

    onKeyUp(e) {
        if (this.crashed) return;
        if (e.code === 'Space' || e.code === 'ArrowUp') {
            this.tRex.endJump();
        }
    },

    onJump() {
        if (!this.playing) {
            this.setPlayStatus(true);
            this.update();
        }
        if (this.tRex.status === 'RUNNING') {
            this.tRex.startJump(this.currentSpeed);
        }
    },

    update() {
        if (!this.playing) return;

        const now = Date.now();
        const deltaTime = now - (this.time || now);
        this.time = now;

        this.runningTime += deltaTime;
        const obstacles = this.obstacles;

        this.clearCanvas();
        this.horizon.update(deltaTime, this.currentSpeed);
        this.tRex.update(deltaTime);

        // Check for collisions
        // ... (to be implemented)

        this.updateObstacles(deltaTime);

        requestAnimationFrame(this.update.bind(this));
    },
    
    updateObstacles(deltaTime) {
        const updatedObstacles = [];
        for (let i = 0; i < this.obstacles.length; i++) {
            const obstacle = this.obstacles[i];
            obstacle.update(deltaTime, this.currentSpeed);

            if (!obstacle.remove) {
                updatedObstacles.push(obstacle);
            }
        }
        this.obstacles = updatedObstacles;

        if (this.obstacles.length > 0) {
            const lastObstacle = this.obstacles[this.obstacles.length - 1];
            if (lastObstacle && !lastObstacle.followingObstacleCreated && lastObstacle.isVisible() && (lastObstacle.xPos + lastObstacle.width + lastObstacle.gap) < this.dimensions.WIDTH) {
                this.addNewObstacle();
                lastObstacle.followingObstacleCreated = true;
            }
        } else {
            this.addNewObstacle();
        }
    },

    addNewObstacle() {
        const obstacleTypeIndex = Math.random() > 0.5 ? 1 : 0; // 0 for cactus, 1 for pterodactyl
        const obstacleType = Obstacle.types[obstacleTypeIndex];
        this.obstacles.push(new Obstacle(this.canvas, obstacleType, this.spritePos[obstacleType.type], this.dimensions, this.config.GAP_COEFFICIENT, this.currentSpeed, obstacleType.width));
    },

    clearCanvas() {
        this.ctx.clearRect(0, 0, this.dimensions.WIDTH, this.dimensions.HEIGHT);
    },

    setPlayStatus(playing) {
        this.playing = playing;
    },

    config: {
        SPEED: 6,
        GAP_COEFFICIENT: 0.6,
        MAX_OBSTACLES: 10,
    },
  };

  // Make dinoGame globally accessible for the main app
  window.dinoGame = dinoGame;
});

class Horizon {
    constructor(canvas, spritePos, dimensions, gapCoefficient) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.spritePos = spritePos;
        this.dimensions = dimensions;
        this.gapCoefficient = gapCoefficient;
        this.sourceX = this.spritePos.HORIZON.x;
        this.sourceY = this.spritePos.HORIZON.y;
        this.sourceDimensions = { width: 1200, height: 24 };
        this.xPos = [0, this.sourceDimensions.width];
        this.yPos = this.dimensions.HEIGHT - this.sourceDimensions.height;
    }

    update(deltaTime, speed) {
        this.xPos[0] -= speed;
        this.xPos[1] -= speed;

        if (this.xPos[0] <= -this.sourceDimensions.width) {
            this.xPos[0] += this.sourceDimensions.width * 2;
        }
        if (this.xPos[1] <= -this.sourceDimensions.width) {
            this.xPos[1] += this.sourceDimensions.width * 2;
        }
        this.draw();
    }

    draw() {
        this.ctx.drawImage(dinoGame.spriteImage, this.sourceX, this.sourceY, 
            this.sourceDimensions.width, this.sourceDimensions.height, 
            this.xPos[0], this.yPos, this.sourceDimensions.width, this.sourceDimensions.height);
        this.ctx.drawImage(dinoGame.spriteImage, this.sourceX, this.sourceY, 
            this.sourceDimensions.width, this.sourceDimensions.height, 
            this.xPos[1], this.yPos, this.sourceDimensions.width, this.sourceDimensions.height);
    }
}

class Trex {
    constructor(canvas, spritePos) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.spritePos = spritePos;
        this.x = 0;
        this.y = this.canvas.height - this.groundY - this.config.HEIGHT;
        this.groundY = 47; // From sprite
        this.status = 'RUNNING'; // RUNNING, JUMPING, DUCKING, CRASHED
        this.jumpVelocity = 0;
        this.config = {
            HEIGHT: 47,
            WIDTH: 44,
            GRAVITY: 0.6,
            INITIAL_JUMP_VELOCITY: -10,
            MAX_JUMP_HEIGHT: 30,
        };
        this.currentFrame = 0;
        this.xPos = 25;
        this.yPos = this.canvas.height - this.config.HEIGHT - this.groundY;
        this.draw(0, 0);
    }

    update(deltaTime) {
        if (this.status === 'JUMPING') {
            this.yPos += this.jumpVelocity;
            this.jumpVelocity += this.config.GRAVITY;

            if (this.yPos > this.canvas.height - this.config.HEIGHT - this.groundY) {
                this.yPos = this.canvas.height - this.config.HEIGHT - this.groundY;
                this.status = 'RUNNING';
            }
        }
        this.draw();
    }

    draw() {
        let sX = this.spritePos.x;
        if (this.status === 'RUNNING') {
             sX += this.currentFrame % 2 === 0 ? 44 : 88; // Simple animation
        }
        this.ctx.drawImage(dinoGame.spriteImage, sX, this.spritePos.y, 44, 47, this.xPos, this.yPos, 44, 47);
        this.currentFrame++;
    }

    startJump() {
        if (this.status !== 'JUMPING') {
            this.status = 'JUMPING';
            this.jumpVelocity = this.config.INITIAL_JUMP_VELOCITY;
        }
    }

    endJump() {
        if (this.jumpVelocity < -4) { // Quick tap vs long press
            this.jumpVelocity = -4;
        }
    }
}

class Obstacle {
    constructor(canvas, type, spritePos, dimensions, gapCoefficient, speed, width) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.type = type;
        this.spritePos = spritePos;
        this.dimensions = dimensions;
        this.gapCoefficient = gapCoefficient;
        this.width = width;
        this.xPos = this.dimensions.WIDTH;
        this.yPos = 0; // Will be set in draw
        this.remove = false;
        this.gap = this.getGap(gapCoefficient, speed);
        this.followingObstacleCreated = false;
        this.init();
    }

    init() {
        this.yPos = this.type.yPos;
        this.draw();
    }

    update(deltaTime, speed) {
        this.xPos -= speed;
        if (this.xPos < -this.width) {
            this.remove = true;
        }
        this.draw();
    }

    draw() {
        this.ctx.drawImage(dinoGame.spriteImage, this.spritePos.x, this.spritePos.y, this.type.width, this.type.height, this.xPos, this.yPos, this.type.width, this.type.height);
    }

    getGap(gapCoefficient, speed) {
        const minGap = Math.round(this.width * speed + this.type.minGap * gapCoefficient);
        const maxGap = Math.round(minGap * 1.5);
        return Math.floor(Math.random() * (maxGap - minGap + 1)) + minGap;
    }
    isVisible() {
        return this.xPos + this.width > 0;
    }

    static types = [
        { // CACTUS_SMALL
            type: 'CACTUS_SMALL',
            width: 17,
            height: 35,
            yPos: 155,
            minGap: 120,
        },
        { // CACTUS_LARGE
            type: 'CACTUS_LARGE',
            width: 25,
            height: 50,
            yPos: 140,
            minGap: 120,
        }
    ];
}

