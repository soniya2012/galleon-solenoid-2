const WORLD_WIDTH = 960;
const WORLD_HEIGHT = 540;
const MAX_DELTA = 1 / 30;
const SHIP_SPEED = 210;

export class Game {
  #canvas;
  #context;
  #status;
  #keys = new Set();
  #ship = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
  #lastTime = 0;
  #elapsed = 0;
  #frame = 0;
  #resizeObserver;

  constructor(canvas, status) {
    this.#canvas = canvas;
    this.#context = canvas.getContext("2d");
    this.#status = status;

    if (!this.#context) {
      throw new Error("This browser could not create a 2D canvas context.");
    }

    this.#resizeObserver = new ResizeObserver(() => this.#resize());
    this.#resizeObserver.observe(canvas);
    window.addEventListener("keydown", this.#onKeyDown);
    window.addEventListener("keyup", this.#onKeyUp);
    window.addEventListener("blur", this.#clearKeys);
    document.addEventListener("visibilitychange", this.#onVisibilityChange);
    this.#resize();
  }

  start() {
    this.#frame = requestAnimationFrame(this.#loop);
  }

  #loop = (time) => {
    const delta = this.#lastTime === 0 ? 0 : Math.min((time - this.#lastTime) / 1000, MAX_DELTA);
    this.#lastTime = time;
    this.#elapsed += delta;

    this.#update(delta);
    this.#render();
    this.#frame = requestAnimationFrame(this.#loop);
  };

  #update(delta) {
    let horizontal = 0;
    let vertical = 0;

    if (this.#keys.has("ArrowLeft") || this.#keys.has("a")) horizontal -= 1;
    if (this.#keys.has("ArrowRight") || this.#keys.has("d")) horizontal += 1;
    if (this.#keys.has("ArrowUp") || this.#keys.has("w")) vertical -= 1;
    if (this.#keys.has("ArrowDown") || this.#keys.has("s")) vertical += 1;

    const magnitude = Math.hypot(horizontal, vertical) || 1;
    this.#ship.x += (horizontal / magnitude) * SHIP_SPEED * delta;
    this.#ship.y += (vertical / magnitude) * SHIP_SPEED * delta;
    this.#ship.x = Math.max(55, Math.min(WORLD_WIDTH - 55, this.#ship.x));
    this.#ship.y = Math.max(75, Math.min(WORLD_HEIGHT - 45, this.#ship.y));

    if (horizontal || vertical) this.#status.textContent = "Under way";
  }

  #render() {
    const context = this.#context;
    context.setTransform(
      this.#canvas.width / WORLD_WIDTH,
      0,
      0,
      this.#canvas.height / WORLD_HEIGHT,
      0,
      0,
    );

    this.#drawSea(context);
    this.#drawShip(context);
  }

  #drawSea(context) {
    const gradient = context.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    gradient.addColorStop(0, "#174d5d");
    gradient.addColorStop(0.52, "#176075");
    gradient.addColorStop(1, "#103b52");
    context.fillStyle = gradient;
    context.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    context.lineWidth = 1;
    for (let index = 0; index < 34; index += 1) {
      const x = (index * 173 + 23) % WORLD_WIDTH;
      const y = (index * 97 + 42) % WORLD_HEIGHT;
      const drift = Math.sin(this.#elapsed * 0.65 + index) * 8;
      const length = 22 + (index % 5) * 8;
      context.strokeStyle = `rgba(183, 220, 205, ${0.07 + (index % 3) * 0.025})`;
      context.beginPath();
      context.moveTo(x + drift, y);
      context.quadraticCurveTo(x + length / 2 + drift, y - 3, x + length + drift, y);
      context.stroke();
    }
  }

  #drawShip(context) {
    context.save();
    context.translate(this.#ship.x, this.#ship.y);

    context.fillStyle = "rgba(5, 21, 30, 0.24)";
    context.beginPath();
    context.ellipse(4, 27, 48, 11, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#623f2d";
    context.beginPath();
    context.moveTo(-47, -5);
    context.lineTo(42, -5);
    context.lineTo(29, 20);
    context.quadraticCurveTo(0, 35, -31, 18);
    context.closePath();
    context.fill();
    context.strokeStyle = "#d7a96a";
    context.lineWidth = 2;
    context.stroke();

    context.strokeStyle = "#e2bf86";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(-13, -5);
    context.lineTo(-13, -61);
    context.moveTo(15, -5);
    context.lineTo(15, -49);
    context.stroke();

    context.fillStyle = "#f0e4c8";
    context.beginPath();
    context.moveTo(-10, -57);
    context.lineTo(-10, -12);
    context.lineTo(-40, -12);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-7, -52);
    context.lineTo(12, -43);
    context.lineTo(12, -12);
    context.lineTo(-7, -12);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(18, -46);
    context.lineTo(18, -12);
    context.lineTo(39, -12);
    context.closePath();
    context.fill();

    context.fillStyle = "#d7794f";
    context.beginPath();
    context.moveTo(-12, -68);
    context.lineTo(5, -61);
    context.lineTo(-12, -54);
    context.closePath();
    context.fill();

    context.restore();
  }

  #resize() {
    const bounds = this.#canvas.getBoundingClientRect();
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.#canvas.width = Math.round(bounds.width * pixelRatio);
    this.#canvas.height = Math.round(bounds.height * pixelRatio);
    this.#render();
  }

  #onKeyDown = (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(key)) {
      event.preventDefault();
    }
    this.#keys.add(key);
  };

  #onKeyUp = (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    this.#keys.delete(key);
  };

  #clearKeys = () => this.#keys.clear();

  #onVisibilityChange = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.#frame);
      this.#lastTime = 0;
      this.#clearKeys();
      this.#status.textContent = "Paused";
    } else {
      this.#status.textContent = "Ready to sail";
      this.#frame = requestAnimationFrame(this.#loop);
    }
  };
}
