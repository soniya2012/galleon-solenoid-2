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
const tutorialControls = {
  panel: document.querySelector("#level-tutorial"),
  badge: document.querySelector("#tutorial-badge"),
  instruction: document.querySelector("#tutorial-instruction"),
  steps: Array.from(document.querySelectorAll(".tutorial-step")),
};
const hudControls = {
  pulseValue: document.querySelector("#hud-pulse-value"),
  pulseMeta: document.querySelector("#hud-pulse-meta"),
  pulseMeter: document.querySelector("#hud-pulse-meter"),
  lockProgress: document.querySelector("#hud-lock-progress"),
  lockMeta: document.querySelector("#hud-lock-meta"),
  lockSteps: Array.from(document.querySelectorAll(".hud-lock-step")),
  score: document.querySelector("#hud-score"),
  timer: document.querySelector("#hud-timer"),
  timerState: document.querySelector("#hud-timer-state"),
  stageNumber: document.querySelector("#hud-stage-number"),
  stageName: document.querySelector("#hud-stage-name"),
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

if (
  !(tutorialControls.panel instanceof HTMLElement)
  || !(tutorialControls.badge instanceof HTMLElement)
  || !(tutorialControls.instruction instanceof HTMLElement)
  || tutorialControls.steps.length !== 3
  || tutorialControls.steps.some((step) => !(step instanceof HTMLElement) || !step.querySelector(".tutorial-step-state"))
) {
  throw new Error("Galleon Solenoid requires all Level 1 tutorial elements.");
}

if (
  !(hudControls.pulseValue instanceof HTMLElement)
  || !(hudControls.pulseMeta instanceof HTMLElement)
  || !(hudControls.pulseMeter instanceof HTMLElement)
  || !(hudControls.lockProgress instanceof HTMLElement)
  || !(hudControls.lockMeta instanceof HTMLElement)
  || hudControls.lockSteps.length !== 3
  || hudControls.lockSteps.some((step) => !(step instanceof HTMLElement))
  || !(hudControls.score instanceof HTMLElement)
  || !(hudControls.timer instanceof HTMLElement)
  || !(hudControls.timerState instanceof HTMLElement)
  || !(hudControls.stageNumber instanceof HTMLElement)
  || !(hudControls.stageName instanceof HTMLElement)
) {
  throw new Error("Galleon Solenoid requires all mission HUD elements.");
}

const game = new Game(canvas, status, buttons, pulseControls, sequenceControls, tutorialControls, hudControls);
game.start();
