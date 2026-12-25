const WORLD_WIDTH = 960;
const WORLD_HEIGHT = 540;
const MAX_DELTA = 1 / 30;
const CONTROL_STATES = new Map([
  ["power", { activeLabel: "ENERGIZED", idleLabel: "STANDBY" }],
  ["polarity", { activeLabel: "NORTH → SOUTH", idleLabel: "SOUTH → NORTH" }],
  ["containment", { activeLabel: "FIELD STABLE", idleLabel: "FIELD OFF" }],
]);

export class Game {
  #canvas;
  #context;
  #status;
  #buttons = new Map();
  #coilPowered = false;
  #positivePolarity = true;
  #containmentEnabled = true;
  #lastTime = 0;
  #elapsed = 0;
  #frame = 0;
  #resizeObserver;

  constructor(canvas, status, buttons) {
    this.#canvas = canvas;
    this.#context = canvas.getContext("2d");
    this.#status = status;

    if (!this.#context) {
      throw new Error("This browser could not create a 2D canvas context.");
    }

    for (const button of buttons) {
      const control = button.dataset.control;
      if (!CONTROL_STATES.has(control)) {
        throw new Error(`Unknown solenoid control: ${control}`);
      }
      if (!button.querySelector(".station-state")) {
        throw new Error(`The ${control} station requires a state indicator.`);
      }
      this.#buttons.set(control, button);
      button.addEventListener("click", () => this.#activateControl(control));
    }

    for (const control of CONTROL_STATES.keys()) {
      if (!this.#buttons.has(control)) {
        throw new Error(`The ${control} station button is missing.`);
      }
    }

    this.#syncControls();
    this.#resizeObserver = new ResizeObserver(() => this.#resize());
    this.#resizeObserver.observe(canvas);
    window.addEventListener("keydown", this.#onKeyDown);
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
    this.#render();
    this.#frame = requestAnimationFrame(this.#loop);
  };

  #activateControl(control) {
    switch (control) {
      case "power":
        this.#coilPowered = !this.#coilPowered;
        this.#status.textContent = this.#coilPowered ? "Primary coil energized" : "Coil power offline";
        break;
      case "polarity":
        this.#positivePolarity = !this.#positivePolarity;
        this.#status.textContent = `Polarity reversed: ${this.#positivePolarity ? "north to south" : "south to north"}`;
        break;
      case "containment":
        this.#containmentEnabled = !this.#containmentEnabled;
        this.#status.textContent = this.#containmentEnabled ? "Containment field stable" : "Containment field offline";
        break;
      default:
        throw new Error(`Unknown solenoid control: ${control}`);
    }

    this.#syncControls();
  }

  #syncControls() {
    for (const [control, button] of this.#buttons) {
      const active = control === "power"
        ? this.#coilPowered
        : control === "polarity"
          ? this.#positivePolarity
          : this.#containmentEnabled;
      const state = CONTROL_STATES.get(control);
      button.setAttribute("aria-pressed", String(active));
      button.querySelector(".station-state").textContent = active ? state.activeLabel : state.idleLabel;
    }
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

    this.#drawRoom(context);
  }

  #drawRoom(context) {
    const wall = context.createLinearGradient(0, 0, 0, 420);
    wall.addColorStop(0, "#243039");
    wall.addColorStop(0.62, "#17232c");
    wall.addColorStop(1, "#101a21");
    context.fillStyle = wall;
    context.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    context.fillStyle = "#202d34";
    context.fillRect(0, 0, WORLD_WIDTH, 20);
    context.fillStyle = "#111b20";
    context.fillRect(0, 371, WORLD_WIDTH, 169);
    context.strokeStyle = "rgba(135, 166, 164, 0.15)";
    context.lineWidth = 2;
    for (let x = 18; x < WORLD_WIDTH; x += 64) {
      context.beginPath();
      context.moveTo(x, 24);
      context.lineTo(x, 366);
      context.stroke();
    }

    this.#drawCeilingPipes(context);
    this.#drawFloor(context);
    this.#drawPorthole(context, 137, 174);
    this.#drawGear(context, 819, 162);
    this.#drawReadout(context);
    this.#drawMagnet(context);
    this.#drawConsole(context, 52, 343, "FIELD CONTROL", "#4fd9d1", this.#coilPowered);
    this.#drawConsole(context, 658, 343, "CONTAINMENT", "#f0b45f", this.#containmentEnabled);
    this.#drawDust(context);
  }

  #drawCeilingPipes(context) {
    context.lineCap = "round";
    context.strokeStyle = "#394950";
    context.lineWidth = 17;
    context.beginPath();
    context.moveTo(0, 48);
    context.lineTo(960, 48);
    context.moveTo(45, 20);
    context.lineTo(45, 91);
    context.moveTo(912, 20);
    context.lineTo(912, 104);
    context.stroke();
    context.strokeStyle = "#77877e";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(0, 43);
    context.lineTo(960, 43);
    context.stroke();

    for (let x = 82; x < WORLD_WIDTH; x += 156) {
      context.fillStyle = "#0d171c";
      context.fillRect(x, 26, 38, 45);
      context.fillStyle = "#35454a";
      context.fillRect(x + 4, 31, 30, 35);
      context.fillStyle = "#c09a58";
      context.fillRect(x + 9, 36, 20, 3);
    }
  }

  #drawFloor(context) {
    const floor = context.createLinearGradient(0, 374, 0, WORLD_HEIGHT);
    floor.addColorStop(0, "#28363a");
    floor.addColorStop(1, "#111a1e");
    context.fillStyle = floor;
    context.beginPath();
    context.moveTo(0, 375);
    context.lineTo(WORLD_WIDTH, 375);
    context.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    context.lineTo(0, WORLD_HEIGHT);
    context.closePath();
    context.fill();

    context.strokeStyle = "rgba(141, 160, 146, 0.13)";
    context.lineWidth = 1;
    for (let x = -180; x <= 1100; x += 120) {
      context.beginPath();
      context.moveTo(480 + (x - 480) * 0.18, 375);
      context.lineTo(x, WORLD_HEIGHT);
      context.stroke();
    }
    for (let y = 411; y < WORLD_HEIGHT; y += 37) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(WORLD_WIDTH, y);
      context.stroke();
    }

    context.save();
    context.globalAlpha = 0.45;
    for (let stripe = 0; stripe < 18; stripe += 1) {
      const x = stripe * 62 - 20;
      context.fillStyle = stripe % 2 ? "#bd8d43" : "#273235";
      context.beginPath();
      context.moveTo(x, 431);
      context.lineTo(x + 35, 431);
      context.lineTo(x + 18, 456);
      context.lineTo(x - 17, 456);
      context.closePath();
      context.fill();
    }
    context.restore();
  }

  #drawPorthole(context, x, y) {
    context.save();
    context.shadowColor = "rgba(69, 208, 207, 0.24)";
    context.shadowBlur = 20;
    context.fillStyle = "#080f13";
    context.beginPath();
    context.arc(x, y, 77, 0, Math.PI * 2);
    context.fill();
    context.restore();

    context.fillStyle = "#18272c";
    context.beginPath();
    context.arc(x, y, 65, 0, Math.PI * 2);
    context.fill();
    const glass = context.createLinearGradient(x - 45, y - 50, x + 48, y + 52);
    glass.addColorStop(0, "#306f73");
    glass.addColorStop(0.5, "#163c47");
    glass.addColorStop(1, "#0a202b");
    context.fillStyle = glass;
    context.beginPath();
    context.arc(x, y, 55, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.beginPath();
    context.arc(x, y, 53, 0, Math.PI * 2);
    context.clip();
    context.fillStyle = "rgba(87, 162, 144, 0.32)";
    context.beginPath();
    context.ellipse(x - 18, y + 33, 70, 18, -0.1, 0, Math.PI * 2);
    context.fill();
    for (let star = 0; star < 18; star += 1) {
      context.fillStyle = `rgba(207, 231, 191, ${0.25 + (star % 3) * 0.12})`;
      context.fillRect(x - 43 + (star * 37) % 85, y - 42 + (star * 23) % 76, 2, 2);
    }
    context.restore();

    context.strokeStyle = "#9b8054";
    context.lineWidth = 8;
    context.beginPath();
    context.arc(x, y, 62, 0, Math.PI * 2);
    context.stroke();
    context.strokeStyle = "#c2a36d";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, 72, 0, Math.PI * 2);
    context.stroke();
    for (let bolt = 0; bolt < 10; bolt += 1) {
      const angle = (Math.PI * 2 * bolt) / 10;
      context.fillStyle = "#d0b47f";
      context.beginPath();
      context.arc(x + Math.cos(angle) * 72, y + Math.sin(angle) * 72, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  #drawGear(context, x, y) {
    context.save();
    context.translate(x, y);
    context.rotate(this.#elapsed * 0.025);
    context.fillStyle = "#3e4a4b";
    context.strokeStyle = "#78847a";
    context.lineWidth = 3;
    context.beginPath();
    for (let tooth = 0; tooth < 24; tooth += 1) {
      const angle = (Math.PI * 2 * tooth) / 24;
      const radius = tooth % 2 ? 59 : 72;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (tooth === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.stroke();
    context.fillStyle = "#202b2f";
    context.beginPath();
    context.arc(0, 0, 45, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#b18b55";
    context.lineWidth = 5;
    context.beginPath();
    context.arc(0, 0, 34, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#161f23";
    context.beginPath();
    context.arc(0, 0, 13, 0, Math.PI * 2);
    context.fill();
    for (let spoke = 0; spoke < 6; spoke += 1) {
      context.rotate(Math.PI / 3);
      context.fillStyle = "#87918a";
      context.fillRect(-4, -35, 8, 34);
    }
    context.restore();
  }

  #drawReadout(context) {
    context.fillStyle = "#111b20";
    context.fillRect(320, 86, 320, 67);
    context.strokeStyle = "#596963";
    context.lineWidth = 3;
    context.strokeRect(320, 86, 320, 67);
    context.fillStyle = "#1b3034";
    context.fillRect(329, 95, 302, 49);
    context.fillStyle = "#88a29a";
    context.font = "12px Consolas, monospace";
    context.textAlign = "left";
    context.fillText("MAGNETIC CONTAINMENT ARRAY", 343, 112);
    context.fillStyle = this.#coilPowered ? "#8af4e6" : "#77928c";
    context.font = "bold 20px Consolas, monospace";
    context.fillText(this.#coilPowered ? "FIELD: ACTIVE" : "FIELD: STANDBY", 343, 135);
    context.textAlign = "right";
    context.fillStyle = "#c4a261";
    context.font = "13px Consolas, monospace";
    context.fillText(this.#positivePolarity ? "N  →  S" : "S  →  N", 615, 135);
    context.textAlign = "left";
  }

  #drawMagnet(context) {
    const fieldActive = this.#coilPowered && this.#containmentEnabled;
    const glow = fieldActive ? "#4fe7e2" : "#568083";
    const pulse = 0.65 + (Math.sin(this.#elapsed * 3) + 1) * 0.12;

    context.save();
    context.globalAlpha = fieldActive ? pulse : 0.23;
    context.strokeStyle = glow;
    context.lineWidth = fieldActive ? 3 : 2;
    context.shadowColor = glow;
    context.shadowBlur = fieldActive ? 25 : 4;
    for (let arc = 0; arc < 4; arc += 1) {
      context.beginPath();
      context.ellipse(480, 246, 140 + arc * 27, 41 + arc * 16, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();

    const casing = context.createLinearGradient(0, 194, 0, 295);
    casing.addColorStop(0, "#87918a");
    casing.addColorStop(0.19, "#4c5b5d");
    casing.addColorStop(0.55, "#25363c");
    casing.addColorStop(0.85, "#66716a");
    casing.addColorStop(1, "#293539");
    context.fillStyle = casing;
    context.beginPath();
    context.roundRect(335, 205, 290, 83, 22);
    context.fill();
    context.strokeStyle = "#a18e68";
    context.lineWidth = 3;
    context.stroke();

    context.fillStyle = fieldActive ? "rgba(87, 231, 222, 0.42)" : "rgba(109, 155, 153, 0.2)";
    context.shadowColor = glow;
    context.shadowBlur = fieldActive ? 28 : 0;
    context.fillRect(357, 222, 246, 48);
    context.shadowBlur = 0;
    context.strokeStyle = "#c28e58";
    context.lineWidth = 4;
    for (let winding = 0; winding < 17; winding += 1) {
      const x = 365 + winding * 14;
      context.beginPath();
      context.ellipse(x, 246, 7, 44, 0, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = "#f0c484";
      context.lineWidth = 1;
      context.beginPath();
      context.ellipse(x - 2, 246, 5, 39, 0, Math.PI * 1.08, Math.PI * 1.92);
      context.stroke();
      context.strokeStyle = "#c28e58";
      context.lineWidth = 4;
    }

    context.fillStyle = "#202b2f";
    for (const x of [343, 612]) {
      context.beginPath();
      context.ellipse(x, 246, 13, 50, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#c6a46b";
      context.lineWidth = 4;
      context.stroke();
    }
    context.fillStyle = "#b8a37a";
    context.font = "bold 14px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(this.#positivePolarity ? "N" : "S", 343, 251);
    context.fillText(this.#positivePolarity ? "S" : "N", 612, 251);
    context.textAlign = "left";

    context.fillStyle = "#454f4e";
    context.fillRect(392, 288, 176, 31);
    context.fillStyle = "#717d76";
    context.fillRect(402, 291, 156, 8);
    context.fillStyle = "#4a5553";
    context.fillRect(422, 318, 116, 15);
    context.fillStyle = "#68746d";
    context.fillRect(409, 330, 143, 7);

    if (fieldActive) {
      for (let spark = 0; spark < 12; spark += 1) {
        const angle = this.#elapsed * (0.9 + spark * 0.03) + spark * 0.9;
        const radiusX = 128 + (spark % 3) * 14;
        const radiusY = 37 + (spark % 4) * 9;
        const x = 480 + Math.cos(angle) * radiusX;
        const y = 246 + Math.sin(angle) * radiusY;
        context.fillStyle = spark % 2 ? "#b3fff0" : "#53dcd5";
        context.shadowColor = "#56e9df";
        context.shadowBlur = 12;
        context.beginPath();
        context.arc(x, y, 2 + spark % 2, 0, Math.PI * 2);
        context.fill();
      }
      context.shadowBlur = 0;
    }
  }

  #drawConsole(context, x, y, label, accent, active) {
    context.fillStyle = "#10191d";
    context.beginPath();
    context.roundRect(x, y, 250, 96, 10);
    context.fill();
    context.strokeStyle = "#66716a";
    context.lineWidth = 3;
    context.stroke();

    context.fillStyle = "#263438";
    context.fillRect(x + 10, y + 10, 230, 22);
    context.fillStyle = accent;
    context.font = "bold 12px Consolas, monospace";
    context.fillText(label, x + 19, y + 26);

    context.fillStyle = "#152326";
    context.fillRect(x + 16, y + 40, 88, 42);
    context.strokeStyle = "#586761";
    context.lineWidth = 2;
    context.strokeRect(x + 16, y + 40, 88, 42);
    context.fillStyle = active ? "#75e9d5" : "#6b9c94";
    context.font = "bold 17px Consolas, monospace";
    context.fillText(active ? "ON" : "OFF", x + 27, y + 67);
    context.fillStyle = "#8b9a8d";
    context.font = "10px Consolas, monospace";
    context.fillText(active ? "NOMINAL" : "IDLE", x + 27, y + 78);

    for (let dial = 0; dial < 3; dial += 1) {
      const cx = x + 137 + dial * 33;
      const cy = y + 59;
      context.fillStyle = "#070d10";
      context.beginPath();
      context.arc(cx, cy, 12, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "#68766e";
      context.lineWidth = 2;
      context.stroke();
      context.strokeStyle = dial === 0 && active ? accent : "#bb8950";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(cx, cy);
      context.lineTo(cx + Math.cos(dial + (active ? 0.4 : -0.8)) * 8, cy + Math.sin(dial + (active ? 0.4 : -0.8)) * 8);
      context.stroke();
    }
    context.fillStyle = active ? accent : "#704e43";
    context.shadowColor = active ? accent : "transparent";
    context.shadowBlur = active ? 11 : 0;
    context.beginPath();
    context.arc(x + 226, y + 58, 5, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
  }

  #drawDust(context) {
    for (let mote = 0; mote < 42; mote += 1) {
      const x = (mote * 193 + 37) % WORLD_WIDTH;
      const y = (mote * 89 + this.#elapsed * (7 + mote % 3)) % 360;
      context.fillStyle = `rgba(190, 205, 180, ${0.1 + (mote % 4) * 0.035})`;
      context.beginPath();
      context.arc(x + Math.sin(this.#elapsed + mote) * 2, y, 1 + (mote % 2) * 0.5, 0, Math.PI * 2);
      context.fill();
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
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const control = new Map([
      ["q", "power"],
      ["e", "polarity"],
      ["f", "containment"],
    ]).get(key);
    if (!control) return;
    event.preventDefault();
    this.#activateControl(control);
  };

  #onVisibilityChange = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.#frame);
      this.#lastTime = 0;
      this.#status.textContent = "Systems paused";
    } else {
      this.#status.textContent = "Systems on standby";
      this.#frame = requestAnimationFrame(this.#loop);
    }
  };
}
