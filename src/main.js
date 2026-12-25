import { Game } from "./game.js";

const canvas = document.querySelector("#game-canvas");
const status = document.querySelector("#game-status");
const buttons = Array.from(document.querySelectorAll(".station-button"));
const pulseControls = {
  button: document.querySelector("#pulse-toggle"),
  label: document.querySelector("#pulse-toggle-label"),
  interval: document.querySelector("#pulse-interval"),
  output: document.querySelector("#pulse-interval-output"),
  panel: document.querySelector("#pulse-panel"),
  status: document.querySelector("#pulse-status"),
};
const sequenceControls = {
  panel: document.querySelector("#lock-console"),
  status: document.querySelector("#lock-status"),
  reset: document.querySelector("#lock-reset"),
  steps: Array.from(document.querySelectorAll(".sequence-step")),
};

if (!(canvas instanceof HTMLCanvasElement) || !(status instanceof HTMLElement)) {
  throw new Error("Galleon Solenoid requires its game canvas and status element.");
}

if (buttons.some((button) => !(button instanceof HTMLButtonElement))) {
  throw new Error("Every solenoid control station must be a button.");
}

if (
  !(pulseControls.button instanceof HTMLButtonElement)
  || !(pulseControls.label instanceof HTMLElement)
  || !(pulseControls.interval instanceof HTMLInputElement)
  || !(pulseControls.output instanceof HTMLOutputElement)
  || !(pulseControls.panel instanceof HTMLElement)
  || !(pulseControls.status instanceof HTMLElement)
) {
  throw new Error("Galleon Solenoid requires all magnetic pulse controls.");
}

if (
  !(sequenceControls.panel instanceof HTMLElement)
  || !(sequenceControls.status instanceof HTMLElement)
  || !(sequenceControls.reset instanceof HTMLButtonElement)
  || sequenceControls.steps.length !== 3
  || sequenceControls.steps.some((step) => !(step instanceof HTMLElement))
) {
  throw new Error("Galleon Solenoid requires all pin-lock sequence controls.");
}

const game = new Game(canvas, status, buttons, pulseControls, sequenceControls);
game.start();
