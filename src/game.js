const WORLD_WIDTH = 960;
const WORLD_HEIGHT = 540;
const MAX_DELTA = 1 / 30;
const SHIP_SPEED = 210;

export class Game {
  #canvas;
  #context;
  #status;
  #keys = new Set();
  #ship = { x: WORLD_WIDTH / 2, y: 330 };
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
    this.#ship.x = Math.max(235, Math.min(WORLD_WIDTH - 235, this.#ship.x));
    this.#ship.y = Math.max(145, Math.min(WORLD_HEIGHT - 145, this.#ship.y));

    if (horizontal || vertical) this.#status.textContent = "Exploring wreck";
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
    this.#drawSeabed(context);
    this.#drawShip(context);
    this.#drawParticles(context);
  }

  #drawSea(context) {
    const gradient = context.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    gradient.addColorStop(0, "#287c87");
    gradient.addColorStop(0.34, "#175765");
    gradient.addColorStop(0.72, "#103b4b");
    gradient.addColorStop(1, "#092635");
    context.fillStyle = gradient;
    context.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    for (let index = 0; index < 7; index += 1) {
      const x = 40 + index * 150;
      const sway = Math.sin(this.#elapsed * 0.18 + index) * 24;
      const width = 55 + (index % 3) * 23;
      const ray = context.createLinearGradient(0, 0, 0, 410);
      ray.addColorStop(0, "rgba(191, 237, 214, 0.16)");
      ray.addColorStop(1, "rgba(191, 237, 214, 0)");
      context.fillStyle = ray;
      context.beginPath();
      context.moveTo(x - width / 2 + sway, 0);
      context.lineTo(x + width / 2 + sway, 0);
      context.lineTo(x + width * 1.7 + sway, 410);
      context.lineTo(x - width * 1.7 + sway, 410);
      context.closePath();
      context.fill();
    }

    context.lineWidth = 1;
    for (let index = 0; index < 28; index += 1) {
      const x = (index * 173 + 23) % WORLD_WIDTH;
      const y = 30 + (index * 53) % 270;
      const drift = Math.sin(this.#elapsed * 0.42 + index) * 11;
      const length = 26 + (index % 5) * 12;
      context.strokeStyle = `rgba(198, 235, 208, ${0.08 + (index % 3) * 0.025})`;
      context.beginPath();
      context.moveTo(x + drift, y);
      context.quadraticCurveTo(x + length / 2 + drift, y - 5, x + length + drift, y);
      context.stroke();
    }
  }

  #drawSeabed(context) {
    const sand = context.createLinearGradient(0, 430, 0, WORLD_HEIGHT);
    sand.addColorStop(0, "#263f3d");
    sand.addColorStop(1, "#172e2f");
    context.fillStyle = sand;
    context.beginPath();
    context.moveTo(0, 475);
    context.quadraticCurveTo(130, 433, 255, 472);
    context.quadraticCurveTo(440, 510, 588, 462);
    context.quadraticCurveTo(762, 420, WORLD_WIDTH, 476);
    context.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    context.lineTo(0, WORLD_HEIGHT);
    context.closePath();
    context.fill();

    context.strokeStyle = "rgba(190, 178, 126, 0.14)";
    context.lineWidth = 2;
    for (let index = 0; index < 8; index += 1) {
      const y = 488 + index * 8;
      context.beginPath();
      context.moveTo(index * 125 - 30, y);
      context.quadraticCurveTo(index * 125 + 35, y - 9, index * 125 + 95, y);
      context.stroke();
    }

    this.#drawKelp(context, 82, 475, 0.85);
    this.#drawKelp(context, 160, 482, 0.58);
    this.#drawKelp(context, 826, 469, 1.05);
    this.#drawKelp(context, 884, 480, 0.7);
    this.#drawCoral(context, 286, 482);
    this.#drawCoral(context, 700, 476);

    context.fillStyle = "#ad9562";
    for (let index = 0; index < 24; index += 1) {
      const x = (index * 131 + 41) % WORLD_WIDTH;
      const y = 475 + (index * 17) % 61;
      context.beginPath();
      context.ellipse(x, y, 2 + index % 3, 1.5, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  #drawKelp(context, x, baseY, scale) {
    context.save();
    context.translate(x, baseY);
    context.scale(scale, scale);
    for (let frond = 0; frond < 4; frond += 1) {
      const sway = Math.sin(this.#elapsed * 0.6 + x + frond) * 12;
      context.strokeStyle = frond % 2 ? "#315b4c" : "#3d7059";
      context.lineWidth = 5 - frond * 0.5;
      context.beginPath();
      context.moveTo(frond * 5 - 8, 0);
      context.bezierCurveTo(
        frond * 7 - 22 + sway,
        -25,
        frond * 8 + 9 - sway,
        -48,
        frond * 6 - 5 + sway,
        -82 - frond * 6,
      );
      context.stroke();
      context.fillStyle = "#47765a";
      context.beginPath();
      context.ellipse(frond * 6 - 8 + sway, -52 - frond * 5, 4, 11, -0.45, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  #drawCoral(context, x, baseY) {
    context.save();
    context.translate(x, baseY);
    context.strokeStyle = "#a85c53";
    context.lineWidth = 6;
    context.lineCap = "round";
    for (let branch = -1; branch <= 1; branch += 1) {
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(branch * 15, -20);
      context.lineTo(branch * 12, -39 - Math.abs(branch) * 6);
      context.moveTo(branch * 15, -20);
      context.lineTo(branch * 27, -31);
      context.stroke();
    }
    context.restore();
  }

  #drawShip(context) {
    context.save();
    context.translate(this.#ship.x, this.#ship.y);

    context.fillStyle = "rgba(1, 13, 20, 0.38)";
    context.beginPath();
    context.ellipse(0, 72, 233, 29, 0, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "#392a27";
    context.beginPath();
    context.moveTo(-218, -26);
    context.lineTo(188, -26);
    context.lineTo(216, -3);
    context.lineTo(176, 48);
    context.quadraticCurveTo(8, 91, -156, 54);
    context.lineTo(-203, 20);
    context.closePath();
    context.fill();
    context.strokeStyle = "#a77848";
    context.lineWidth = 5;
    context.stroke();

    const hullPlanks = ["#654431", "#704b32", "#5b3b2c", "#795135", "#49362b"];
    for (let plank = 0; plank < hullPlanks.length; plank += 1) {
      const y = plank * 12 - 5;
      context.strokeStyle = hullPlanks[plank];
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(-199 + plank * 5, y);
      context.quadraticCurveTo(0, y + 11 + plank * 2, 190 - plank * 6, y + 1);
      context.stroke();
      context.strokeStyle = "rgba(219, 177, 111, 0.2)";
      context.lineWidth = 1;
      context.stroke();
    }

    context.fillStyle = "#89613b";
    context.beginPath();
    context.moveTo(-194, -34);
    context.lineTo(164, -34);
    context.lineTo(143, 7);
    context.lineTo(-174, 7);
    context.closePath();
    context.fill();
    for (let plank = 0; plank < 9; plank += 1) {
      const x = -174 + plank * 39;
      context.strokeStyle = plank % 2 ? "#b1844f" : "#745033";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x, -31);
      context.lineTo(x + 9, 5);
      context.stroke();
    }

    context.strokeStyle = "#d2a66a";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-201, -36);
    context.lineTo(169, -36);
    context.moveTo(-187, -24);
    context.lineTo(178, -24);
    context.stroke();
    context.strokeStyle = "#b18b5b";
    context.lineWidth = 2;
    for (let post = 0; post < 15; post += 1) {
      const x = -184 + post * 25;
      context.beginPath();
      context.moveTo(x, -35);
      context.lineTo(x + 1, -20);
      context.stroke();
    }

    context.fillStyle = "#735039";
    context.beginPath();
    context.rect(88, -91, 78, 58);
    context.fill();
    context.strokeStyle = "#bb925b";
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = "#95714a";
    context.fillRect(96, -82, 62, 10);
    context.fillRect(96, -65, 62, 10);
    context.fillStyle = "#192d31";
    for (let window = 0; window < 3; window += 1) {
      context.beginPath();
      context.arc(106 + window * 23, -43, 5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#d9b676";
      context.lineWidth = 2;
      context.stroke();
    }

    context.strokeStyle = "#67462f";
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(-99, -29);
    context.lineTo(-106, -133);
    context.lineTo(-32, -27);
    context.moveTo(0, -30);
    context.lineTo(8, -113);
    context.lineTo(65, -29);
    context.moveTo(-106, -133);
    context.lineTo(-153, -156);
    context.moveTo(8, -113);
    context.lineTo(55, -139);
    context.stroke();
    context.strokeStyle = "#bb9661";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(-106, -130);
    context.quadraticCurveTo(-60, -108, -31, -31);
    context.moveTo(8, -110);
    context.quadraticCurveTo(45, -82, 64, -31);
    context.stroke();
    context.fillStyle = "#b7a071";
    context.beginPath();
    context.moveTo(-145, -127);
    context.lineTo(-112, -118);
    context.lineTo(-126, -91);
    context.closePath();
    context.fill();

    context.fillStyle = "#273d3d";
    for (let port = 0; port < 6; port += 1) {
      const x = -157 + port * 54;
      context.beginPath();
      context.ellipse(x, 16 + Math.abs(port - 2.5) * 2, 8, 6, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#9b7149";
      context.lineWidth = 2;
      context.stroke();
    }

    context.fillStyle = "#c3a264";
    context.beginPath();
    context.arc(-171, -14, 13, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#725234";
    context.lineWidth = 2;
    context.stroke();
    context.strokeStyle = "#5a492f";
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = (Math.PI * 2 * ray) / 8;
      context.beginPath();
      context.moveTo(-171 + Math.cos(angle) * 4, -14 + Math.sin(angle) * 4);
      context.lineTo(-171 + Math.cos(angle) * 10, -14 + Math.sin(angle) * 10);
      context.stroke();
    }

    context.fillStyle = "#49362b";
    context.fillRect(-66, -28, 45, 29);
    context.fillRect(23, -24, 34, 25);
    context.strokeStyle = "#bd9053";
    context.lineWidth = 3;
    context.strokeRect(-66, -28, 45, 29);
    context.strokeRect(23, -24, 34, 25);
    context.beginPath();
    context.moveTo(-44, -28);
    context.lineTo(-44, 1);
    context.moveTo(40, -24);
    context.lineTo(40, 1);
    context.stroke();

    context.fillStyle = "#be8751";
    for (let barrel = 0; barrel < 3; barrel += 1) {
      const x = -6 + barrel * 29;
      context.beginPath();
      context.ellipse(x, -4, 10, 13, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#46382b";
      context.lineWidth = 2;
      context.stroke();
      context.beginPath();
      context.moveTo(x - 9, -8);
      context.lineTo(x + 9, -8);
      context.moveTo(x - 9, 1);
      context.lineTo(x + 9, 1);
      context.stroke();
    }

    context.strokeStyle = "#9c6b48";
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-211, -31);
    context.lineTo(-262, -57);
    context.moveTo(-249, -50);
    context.lineTo(-263, -38);
    context.stroke();

    context.fillStyle = "#3e6952";
    context.beginPath();
    context.ellipse(-112, -35, 10, 23, -0.55, 0, Math.PI * 2);
    context.ellipse(67, -35, 8, 19, 0.45, 0, Math.PI * 2);
    context.ellipse(151, -34, 11, 25, -0.3, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = "rgba(17, 70, 76, 0.16)";
    context.fillRect(-222, -160, 475, 260);
    context.strokeStyle = "rgba(188, 213, 177, 0.28)";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(-214, -12);
    context.quadraticCurveTo(0, 22, 202, -12);
    context.stroke();

    context.restore();
  }

  #drawParticles(context) {
    for (let index = 0; index < 68; index += 1) {
      const phase = this.#elapsed * (7 + (index % 4) * 1.5);
      const x = (index * 137 + 40 + Math.sin(phase * 0.35 + index) * 13) % WORLD_WIDTH;
      const y = WORLD_HEIGHT - ((index * 83 + phase * 13) % WORLD_HEIGHT);
      const radius = 1 + (index % 3) * 0.55;
      context.fillStyle = index % 5 === 0 ? "rgba(217, 220, 164, 0.42)" : "rgba(195, 224, 215, 0.35)";
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    }

    for (let bubble = 0; bubble < 9; bubble += 1) {
      const phase = this.#elapsed * (12 + bubble);
      const x = (bubble * 113 + 72 + Math.sin(phase * 0.3) * 18) % WORLD_WIDTH;
      const y = WORLD_HEIGHT - ((bubble * 71 + phase * 10) % WORLD_HEIGHT);
      context.strokeStyle = "rgba(203, 235, 229, 0.38)";
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(x, y, 2 + (bubble % 3), 0, Math.PI * 2);
      context.stroke();
    }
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
      this.#status.textContent = "Ready to dive";
      this.#frame = requestAnimationFrame(this.#loop);
    }
  };
}
