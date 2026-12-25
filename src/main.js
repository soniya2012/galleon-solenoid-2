import { Game } from "./game.js";

const canvas = document.querySelector("#game-canvas");
const status = document.querySelector("#game-status");
const buttons = Array.from(document.querySelectorAll(".station-button"));

if (!(canvas instanceof HTMLCanvasElement) || !(status instanceof HTMLElement)) {
  throw new Error("Galleon Solenoid requires its game canvas and status element.");
}

if (buttons.some((button) => !(button instanceof HTMLButtonElement))) {
  throw new Error("Every solenoid control station must be a button.");
}

const game = new Game(canvas, status, buttons);
game.start();
