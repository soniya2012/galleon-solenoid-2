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
  list: document.querySelector("#lock-sequence"),
  mark: document.querySelector(".lock-mark"),
};
const tutorialControls = {
  panel: document.querySelector("#level-tutorial"),
  kicker: document.querySelector("#tutorial-kicker"),
  title: document.querySelector("#tutorial-title"),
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
  lockMeter: document.querySelector("#hud-lock-meter"),
  score: document.querySelector("#hud-score"),
  timer: document.querySelector("#hud-timer"),
  timerState: document.querySelector("#hud-timer-state"),
  waterLevel: document.querySelector("#hud-water-level"),
  waterMeter: document.querySelector("#hud-water-meter"),
  waterMeta: document.querySelector("#hud-water-meta"),
  stageNumber: document.querySelector("#hud-stage-number"),
  stageName: document.querySelector("#hud-stage-name"),
  levelMeta: document.querySelector("#hud-level-meta"),
};
const levelControls = {
  gameContent: document.querySelector("#game-content"),
  selectScreen: document.querySelector("#level-select-screen"),
  selectButtons: Array.from(document.querySelectorAll(".level-option")),
  selectStatus: document.querySelector("#level-select-status"),
  selectOpen: document.querySelector("#level-select-open"),
  resume: document.querySelector("#level-resume"),
  completeScreen: document.querySelector("#level-complete-screen"),
  completionKicker: document.querySelector("#completion-kicker"),
  completionTitle: document.querySelector("#completion-title"),
  completionMessage: document.querySelector("#completion-message"),
  completionScore: document.querySelector("#completion-score"),
  completionTime: document.querySelector("#completion-time"),
  next: document.querySelector("#completion-next"),
  replay: document.querySelector("#completion-replay"),
  map: document.querySelector("#completion-map"),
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
  || !(sequenceControls.list instanceof HTMLElement)
  || !(sequenceControls.mark instanceof HTMLElement)
) {
  throw new Error("Galleon Solenoid requires all pin-lock sequence controls.");
}

if (
  !(tutorialControls.panel instanceof HTMLElement)
  || !(tutorialControls.kicker instanceof HTMLElement)
  || !(tutorialControls.title instanceof HTMLElement)
  || !(tutorialControls.badge instanceof HTMLElement)
  || !(tutorialControls.instruction instanceof HTMLElement)
  || tutorialControls.steps.length !== 3
  || tutorialControls.steps.some((step) => !(step instanceof HTMLElement) || !step.querySelector(".tutorial-step-state"))
) {
  throw new Error("Galleon Solenoid requires all mission tutorial elements.");
}

if (
  !(hudControls.pulseValue instanceof HTMLElement)
  || !(hudControls.pulseMeta instanceof HTMLElement)
  || !(hudControls.pulseMeter instanceof HTMLElement)
  || !(hudControls.lockProgress instanceof HTMLElement)
  || !(hudControls.lockMeta instanceof HTMLElement)
  || !(hudControls.lockMeter instanceof HTMLElement)
  || !(hudControls.score instanceof HTMLElement)
  || !(hudControls.timer instanceof HTMLElement)
  || !(hudControls.timerState instanceof HTMLElement)
  || !(hudControls.waterLevel instanceof HTMLElement)
  || !(hudControls.waterMeter instanceof HTMLElement)
  || !(hudControls.waterMeta instanceof HTMLElement)
  || !(hudControls.stageNumber instanceof HTMLElement)
  || !(hudControls.stageName instanceof HTMLElement)
  || !(hudControls.levelMeta instanceof HTMLElement)
) {
  throw new Error("Galleon Solenoid requires all mission HUD elements.");
}

if (
  !(levelControls.gameContent instanceof HTMLElement)
  || !(levelControls.selectScreen instanceof HTMLElement)
  || levelControls.selectButtons.length !== 3
  || levelControls.selectButtons.some((button) => !(button instanceof HTMLButtonElement) || !button.dataset.level)
  || !(levelControls.selectStatus instanceof HTMLElement)
  || !(levelControls.selectOpen instanceof HTMLButtonElement)
  || !(levelControls.resume instanceof HTMLButtonElement)
  || !(levelControls.completeScreen instanceof HTMLElement)
  || !(levelControls.completionKicker instanceof HTMLElement)
  || !(levelControls.completionTitle instanceof HTMLElement)
  || !(levelControls.completionMessage instanceof HTMLElement)
  || !(levelControls.completionScore instanceof HTMLElement)
  || !(levelControls.completionTime instanceof HTMLElement)
  || !(levelControls.next instanceof HTMLButtonElement)
  || !(levelControls.replay instanceof HTMLButtonElement)
  || !(levelControls.map instanceof HTMLButtonElement)
) {
  throw new Error("Galleon Solenoid requires all level progression screens.");
}

const game = new Game(canvas, status, buttons, pulseControls, sequenceControls, tutorialControls, hudControls, levelControls);
game.start();
