import { Game } from "./game.js";

const canvas = document.querySelector("#game-canvas");
const status = document.querySelector("#game-status");

if (!(canvas instanceof HTMLCanvasElement) || !(status instanceof HTMLElement)) {
  throw new Error("Galleon Solenoid requires its game canvas and status element.");
}

const game = new Game(canvas, status);
game.start();
