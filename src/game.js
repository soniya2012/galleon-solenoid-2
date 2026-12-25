import { LEVELS, PROGRESS_STORAGE_KEY } from "./levels.js";

const WORLD_WIDTH = 960;
const WORLD_HEIGHT = 540;
const MAX_DELTA = 1 / 30;
const TUTORIAL_STEP_COUNT = 3;
const CONTROLS = new Set(["power", "polarity", "containment"]);
const CONTROL_KEYS = new Map([
  ["q", "power"],
  ["e", "polarity"],
  ["f", "containment"],
  ["p", "pulse"],
]);
const PLUNGER_KEYS = new Map([
  ["a", "left"],
  ["arrowleft", "left"],
  ["d", "right"],
  ["arrowright", "right"],
]);
export class Game {
  #canvas;
  #context;
  #status;
  #buttons = new Map();
  #floodOrder = [];
  #floodedControlCount = 0;
  #keys = new Set();
  #coilPowered = false;
  #positivePolarity = true;
  #containmentEnabled = true;
  #plungerStroke = { left: 0, right: 0 };
  #alignedPlungers = { left: false, right: false };
  #ballasts = {
    left: { x: 350, y: 211 },
    right: { x: 610, y: 211 },
  };
  #blockedPlungers = { left: false, right: false };
  #particles = [];
  #pointerPlunger = null;
  #pointerId = null;
  #pulseEnabled = false;
  #pulseInterval = 1;
  #pulseStartedAt = 0;
  #pulseEnvelope = 0;
  #lastPulseCycle = -1;
  #audioContext = null;
  #pulseButton;
  #pulseToggleLabel;
  #pulseIntervalInput;
  #pulseIntervalOutput;
  #pulseStatus;
  #pulsePanel;
  #sequencePanel;
  #sequenceStatus;
  #sequenceReset;
  #sequenceList;
  #sequenceMark;
  #sequenceSteps;
  #tutorial;
  #levelUI;
  #level = LEVELS[0];
  #playing = false;
  #resumeAvailable = false;
  #laneProgress = { left: 0, right: 0 };
  #splitLaneStatuses = { left: null, right: null };
  #highestUnlockedLevel = 1;
  #completedLevels = new Set();
  #progressWarning = "";
  #sequenceProgress = 0;
  #locksUnlocked = false;
  #hud;
  #score = 0;
  #runTime = 0;
  #hudAccumulator = 0;
  #lastTime = 0;
  #elapsed = 0;
  #frame = 0;
  #resizeObserver;

  constructor(canvas, status, buttons, pulseControls, sequenceControls, tutorialControls, hudControls, levelControls) {
    this.#canvas = canvas;
    this.#context = canvas.getContext("2d");
    this.#status = status;

    if (!this.#context) {
      throw new Error("This browser could not create a 2D canvas context.");
    }

    const { button, label, interval, output, panel, status: pulseStatus } = pulseControls;
    if (
      !(button instanceof HTMLButtonElement)
      || !(label instanceof HTMLElement)
      || !(interval instanceof HTMLInputElement)
      || interval.type !== "range"
      || !(output instanceof HTMLOutputElement)
      || !(panel instanceof HTMLElement)
      || !(pulseStatus instanceof HTMLElement)
    ) {
      throw new Error("The magnetic pulse sequencer is missing a required control.");
    }
    this.#pulseButton = button;
    this.#pulseToggleLabel = label;
    this.#pulseIntervalInput = interval;
    this.#pulseIntervalOutput = output;
    this.#pulsePanel = panel;
    this.#pulseStatus = pulseStatus;
    this.#pulseInterval = Number(interval.value);
    if (!Number.isFinite(this.#pulseInterval) || this.#pulseInterval <= 0 || !interval.checkValidity()) {
      throw new Error("The magnetic pulse interval must be a valid positive value.");
    }

    const { panel: sequencePanel, reset, status: sequenceStatus, list, mark } = sequenceControls;
    if (
      !(sequencePanel instanceof HTMLElement)
      || !(reset instanceof HTMLButtonElement)
      || !(sequenceStatus instanceof HTMLElement)
      || !(list instanceof HTMLElement)
      || !(mark instanceof HTMLElement)
    ) {
      throw new Error("The pin-lock sequence is missing a required control.");
    }
    this.#sequencePanel = sequencePanel;
    this.#sequenceReset = reset;
    this.#sequenceStatus = sequenceStatus;
    this.#sequenceList = list;
    this.#sequenceMark = mark;
    reset.addEventListener("click", this.#restartCurrentLevel);

    const { panel: tutorialPanel, kicker, title, badge, instruction, steps: tutorialSteps } = tutorialControls;
    if (
      !(tutorialPanel instanceof HTMLElement)
      || !(kicker instanceof HTMLElement)
      || !(title instanceof HTMLElement)
      || !(badge instanceof HTMLElement)
      || !(instruction instanceof HTMLElement)
      || tutorialSteps.length !== TUTORIAL_STEP_COUNT
      || tutorialSteps.some((step) => !(step instanceof HTMLElement) || !step.querySelector(".tutorial-step-state"))
    ) {
      throw new Error("The mission tutorial is missing a required element.");
    }
    this.#tutorial = { panel: tutorialPanel, kicker, title, badge, instruction, steps: tutorialSteps };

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
      || !(hudControls.stageNumber instanceof HTMLElement)
      || !(hudControls.stageName instanceof HTMLElement)
      || !(hudControls.levelMeta instanceof HTMLElement)
    ) {
      throw new Error("The mission HUD is missing a required element.");
    }
    this.#hud = hudControls;

    const {
      gameContent,
      selectScreen,
      selectButtons,
      selectStatus,
      selectOpen,
      resume,
      completeScreen,
      completionKicker,
      completionTitle,
      completionMessage,
      completionScore,
      completionTime,
      next,
      replay,
      map,
    } = levelControls;
    if (
      !(gameContent instanceof HTMLElement)
      || !(selectScreen instanceof HTMLElement)
      || selectButtons.length !== LEVELS.length
      || selectButtons.some((button, index) => (
        !(button instanceof HTMLButtonElement)
        || Number(button.dataset.level) !== LEVELS[index].id
      ))
      || !(selectStatus instanceof HTMLElement)
      || !(selectOpen instanceof HTMLButtonElement)
      || !(resume instanceof HTMLButtonElement)
      || !(completeScreen instanceof HTMLElement)
      || !(completionKicker instanceof HTMLElement)
      || !(completionTitle instanceof HTMLElement)
      || !(completionMessage instanceof HTMLElement)
      || !(completionScore instanceof HTMLElement)
      || !(completionTime instanceof HTMLElement)
      || !(next instanceof HTMLButtonElement)
      || !(replay instanceof HTMLButtonElement)
      || !(map instanceof HTMLButtonElement)
    ) {
      throw new Error("The level progression screens are missing a required control.");
    }
    this.#levelUI = {
      gameContent,
      selectScreen,
      selectButtons,
      selectStatus,
      selectOpen,
      resume,
      completeScreen,
      completionKicker,
      completionTitle,
      completionMessage,
      completionScore,
      completionTime,
      next,
      replay,
      map,
    };

    for (const button of buttons) {
      const control = button.dataset.control;
      if (!CONTROLS.has(control)) {
        throw new Error(`Unknown solenoid control: ${control}`);
      }
      if (!button.querySelector(".station-state")) {
        throw new Error(`The ${control} station requires a state indicator.`);
      }
      if (!button.querySelector(".station-label")) {
        throw new Error(`The ${control} station requires a label.`);
      }
      if (!button.dataset.activeLabel || !button.dataset.idleLabel) {
        throw new Error(`The ${control} station requires active and idle labels.`);
      }
      const floodOrder = Number(button.dataset.floodOrder);
      if (!Number.isInteger(floodOrder) || floodOrder < 1 || floodOrder > buttons.length) {
        throw new Error(`The ${control} station requires a valid flood order.`);
      }
      this.#buttons.set(control, button);
      button.addEventListener("click", () => this.#activateControl(control));
    }

    for (const control of CONTROLS) {
      if (!this.#buttons.has(control)) {
        throw new Error(`The ${control} station button is missing.`);
      }
    }
    const floodOrders = buttons.map((button) => Number(button.dataset.floodOrder));
    if (new Set(floodOrders).size !== buttons.length) {
      throw new Error("Every solenoid control station must have a unique flood order.");
    }
    this.#floodOrder = [...buttons]
      .sort((left, right) => Number(left.dataset.floodOrder) - Number(right.dataset.floodOrder))
      .map((button) => button.dataset.control);

    this.#loadCampaignProgress();
    this.#buildSequenceUI();
    this.#levelUI.selectButtons.forEach((button) => {
      button.addEventListener("click", () => this.#startLevel(Number(button.dataset.level)));
    });
    this.#levelUI.selectOpen.addEventListener("click", () => this.#showLevelSelect());
    this.#levelUI.resume.addEventListener("click", this.#resumeLevel);
    this.#levelUI.next.addEventListener("click", () => this.#startLevel(this.#level.id + 1));
    this.#levelUI.replay.addEventListener("click", () => this.#startLevel(this.#level.id));
    this.#levelUI.map.addEventListener("click", () => this.#showLevelSelect());
    this.#refreshLevelOptions();
    this.#syncControls();
    this.#syncPulseUI();
    this.#syncSequenceUI();
    this.#syncTutorial();
    this.#syncHud();
    this.#showLevelSelect();
    button.addEventListener("click", () => this.#togglePulse());
    interval.addEventListener("input", this.#onPulseIntervalInput);
    this.#resizeObserver = new ResizeObserver(() => this.#resize());
    this.#resizeObserver.observe(canvas);
    window.addEventListener("keydown", this.#onKeyDown);
    window.addEventListener("keyup", this.#onKeyUp);
    window.addEventListener("blur", this.#clearInput);
    canvas.addEventListener("pointerdown", this.#onPointerDown);
    canvas.addEventListener("pointerup", this.#onPointerUp);
    canvas.addEventListener("pointercancel", this.#onPointerUp);
    canvas.addEventListener("lostpointercapture", this.#onPointerUp);
    canvas.addEventListener("pointermove", this.#onPointerMove);
    canvas.addEventListener("pointerleave", this.#onPointerLeave);
    document.addEventListener("visibilitychange", this.#onVisibilityChange);
    this.#resize();
  }

  start() {
    this.#frame = requestAnimationFrame(this.#loop);
  }

  #loadCampaignProgress() {
    let savedProgress;
    try {
      savedProgress = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    } catch (error) {
      this.#progressWarning = "Campaign saves are unavailable; progress will last for this visit only.";
      console.error("Could not read Galleon Solenoid campaign progress.", error);
      return;
    }

    if (savedProgress === null) return;

    let progress;
    try {
      progress = JSON.parse(savedProgress);
    } catch (error) {
      this.#progressWarning = "Saved campaign data is invalid; only Level 1 is unlocked for this visit.";
      console.error("Could not parse Galleon Solenoid campaign progress.", error);
      return;
    }

    const validProgress = progress
      && Number.isInteger(progress.highestUnlockedLevel)
      && progress.highestUnlockedLevel >= 1
      && progress.highestUnlockedLevel <= LEVELS.length
      && Array.isArray(progress.completedLevels)
      && progress.completedLevels.every((levelId) => (
        Number.isInteger(levelId) && levelId >= 1 && levelId <= LEVELS.length
      ));
    if (!validProgress) {
      this.#progressWarning = "Saved campaign data is invalid; only Level 1 is unlocked for this visit.";
      console.error("Invalid Galleon Solenoid campaign progress.", progress);
      return;
    }

    this.#highestUnlockedLevel = progress.highestUnlockedLevel;
    this.#completedLevels = new Set(progress.completedLevels);
    for (const levelId of this.#completedLevels) {
      this.#highestUnlockedLevel = Math.max(
        this.#highestUnlockedLevel,
        Math.min(levelId + 1, LEVELS.length),
      );
    }
  }

  #saveCampaignProgress() {
    const progress = {
      highestUnlockedLevel: this.#highestUnlockedLevel,
      completedLevels: [...this.#completedLevels],
    };
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    } catch (error) {
      this.#progressWarning = "Progress is unlocked for this visit, but could not be saved on this device.";
      console.error("Could not save Galleon Solenoid campaign progress.", error);
      return false;
    }

    this.#progressWarning = "";
    return true;
  }

  #refreshLevelOptions() {
    this.#levelUI.selectButtons.forEach((button, index) => {
      const level = LEVELS[index];
      const unlocked = level.id <= this.#highestUnlockedLevel;
      const completed = this.#completedLevels.has(level.id);
      const state = button.querySelector(".level-option-state");
      if (!(state instanceof HTMLElement)) {
        throw new Error(`Level ${level.id} requires a selection state label.`);
      }
      button.disabled = !unlocked;
      button.dataset.completed = String(completed);
      state.textContent = completed ? "CLEARED" : unlocked ? "AVAILABLE" : "LOCKED";
      button.setAttribute(
        "aria-label",
        `Level ${level.id}: ${level.title}, ${completed ? "cleared" : unlocked ? "available" : "locked"}`,
      );
    });

    this.#levelUI.selectStatus.textContent = this.#progressWarning
      || `${this.#completedLevels.size} of ${LEVELS.length} levels cleared. Clear a level to unlock the next.`;
  }

  #buildSequenceUI() {
    this.#sequenceList.replaceChildren();
    this.#hud.lockMeter.replaceChildren();
    this.#sequenceSteps = [];
    this.#splitLaneStatuses = { left: null, right: null };

    if (this.#level.splitSequences) {
      const lanes = document.createElement("div");
      lanes.className = "split-locks";
      for (const side of ["left", "right"]) {
        const lane = document.createElement("section");
        lane.className = "split-lane";
        lane.dataset.lane = side;
        lane.setAttribute("aria-labelledby", `split-lane-title-${side}`);

        const heading = document.createElement("div");
        heading.className = "split-lane-heading";
        const title = document.createElement("h3");
        title.id = `split-lane-title-${side}`;
        title.textContent = `${side.toUpperCase()} TARGET`;
        const status = document.createElement("span");
        status.className = "split-lane-status";
        this.#splitLaneStatuses[side] = status;
        heading.append(title, status);

        const list = document.createElement("ol");
        list.className = "lock-sequence";
        list.setAttribute("aria-label", `${side} lane pin-lock code`);
        this.#level.splitSequences[side].forEach((step, index) => {
          this.#appendSequenceStep(list, step, index, side);
        });
        lane.append(heading, list);
        lanes.append(lane);
      }
      this.#sequenceList.append(lanes);
    } else {
      const list = document.createElement("ol");
      list.className = "lock-sequence";
      list.setAttribute(
        "aria-label",
        `Required sequence: ${this.#level.sequence.map((step) => (
          `${step.side} ${step.positivePolarity ? "north-to-south" : "south-to-north"}`
        )).join(", ")}`,
      );
      this.#level.sequence.forEach((step, index) => this.#appendSequenceStep(list, step, index));
      this.#sequenceList.append(list);
    }

    this.#hud.lockSteps = Array.from(this.#hud.lockMeter.children);
    this.#sequenceMark.textContent = String(this.#sequenceLength()).padStart(2, "0");
  }

  #appendSequenceStep(list, step, index, lane = null) {
    const item = document.createElement("li");
    item.className = "sequence-step";
    item.dataset.state = index === 0 ? "current" : "pending";
    item.dataset.sequenceIndex = String(index);
    if (lane) item.dataset.lane = lane;

    const number = document.createElement("span");
    number.className = "sequence-index";
    number.textContent = String(index + 1).padStart(2, "0");

    const side = document.createElement("span");
    side.className = "sequence-side";
    side.textContent = step.side.toUpperCase();

    const polarity = document.createElement("span");
    polarity.className = "sequence-polarity";
    polarity.textContent = step.positivePolarity ? "N → S" : "S → N";

    item.append(number, side, polarity);
    list.append(item);
    this.#sequenceSteps.push(item);

    const meterStep = document.createElement("span");
    meterStep.className = "hud-lock-step";
    meterStep.dataset.sequenceIndex = String(index);
    if (lane) meterStep.dataset.lane = lane;
    this.#hud.lockMeter.append(meterStep);
  }

  #sequenceLength() {
    if (this.#level.splitSequences) {
      return this.#level.splitSequences.left.length + this.#level.splitSequences.right.length;
    }
    return this.#level.sequence.length;
  }

  #isLaneUnlocked(side) {
    return this.#level.splitSequences
      ? this.#laneProgress[side] >= this.#level.splitSequences[side].length
      : this.#locksUnlocked;
  }

  #allSplitTargetsUnlocked() {
    return this.#level.splitSequences
      && this.#isLaneUnlocked("left")
      && this.#isLaneUnlocked("right");
  }

  #showLevelSelect() {
    this.#resumeAvailable = this.#playing;
    if (this.#playing) {
      this.#playing = false;
      this.#pulseEnabled = false;
      this.#pulseEnvelope = 0;
      this.#clearInput();
      this.#syncPulseUI();
    }

    this.#levelUI.gameContent.inert = true;
    this.#levelUI.completeScreen.hidden = true;
    this.#levelUI.selectScreen.hidden = false;
    this.#levelUI.resume.hidden = !this.#resumeAvailable;
    this.#refreshLevelOptions();
    (this.#levelUI.selectButtons.find((button) => !button.disabled)
      || this.#levelUI.resume).focus();
  }

  #resumeLevel = () => {
    if (!this.#resumeAvailable) return;
    this.#resumeAvailable = false;
    this.#playing = true;
    this.#levelUI.selectScreen.hidden = true;
    this.#levelUI.gameContent.inert = false;
    this.#status.textContent = `Level ${this.#level.id} resumed`;
    this.#canvas.focus();
  };

  #startLevel(levelId) {
    const level = LEVELS.find((entry) => entry.id === levelId);
    if (!level) throw new Error(`Unknown Galleon Solenoid level: ${levelId}`);
    if (level.id > this.#highestUnlockedLevel) {
      this.#levelUI.selectStatus.textContent = `Complete Level ${level.id - 1} to unlock ${level.title}.`;
      return;
    }
    if (!Number.isFinite(level.pulseInterval)) {
      throw new Error(`Level ${level.id} requires a valid pulse interval.`);
    }
    if (!Number.isFinite(level.floodInterval) || level.floodInterval <= 0) {
      throw new Error(`Level ${level.id} requires a valid flood interval.`);
    }
    if (
      !Number.isFinite(level.timingWindow)
      || level.timingWindow <= 0
      || level.timingWindow >= level.pulseInterval / 2
    ) {
      throw new Error(`Level ${level.id} requires a valid pulse timing window.`);
    }
    this.#pulseIntervalInput.value = String(level.pulseInterval);
    if (!this.#pulseIntervalInput.checkValidity()) {
      throw new Error(`Level ${level.id} pulse interval is outside the supported range.`);
    }

    this.#level = level;
    this.#playing = true;
    this.#resumeAvailable = false;
    this.#pulseInterval = Number(this.#pulseIntervalInput.value);
    this.#coilPowered = false;
    this.#positivePolarity = true;
    this.#containmentEnabled = true;
    this.#plungerStroke.left = 0;
    this.#plungerStroke.right = 0;
    this.#alignedPlungers.left = false;
    this.#alignedPlungers.right = false;
    this.#ballasts.left = { x: 350, y: 211 };
    this.#ballasts.right = { x: 610, y: 211 };
    this.#blockedPlungers.left = false;
    this.#blockedPlungers.right = false;
    this.#particles = [];
    this.#pulseEnabled = false;
    this.#pulseEnvelope = 0;
    this.#pulseStartedAt = this.#elapsed;
    this.#lastPulseCycle = -1;
    this.#sequenceProgress = 0;
    this.#laneProgress.left = 0;
    this.#laneProgress.right = 0;
    this.#locksUnlocked = false;
    this.#score = 0;
    this.#runTime = 0;
    this.#floodedControlCount = 0;
    this.#hudAccumulator = 0;
    this.#clearInput();
    this.#buildSequenceUI();

    this.#tutorial.kicker.textContent = `Level ${String(level.id).padStart(2, "0")} · ${level.subtitle}`;
    this.#tutorial.title.textContent = level.title;
    this.#hud.levelMeta.textContent = `Level ${String(level.id).padStart(2, "0")} / ${level.subtitle}`;
    this.#levelUI.gameContent.inert = false;
    this.#levelUI.selectScreen.hidden = true;
    this.#levelUI.completeScreen.hidden = true;
    this.#syncControls();
    this.#syncPulseUI();
    this.#syncSequenceUI();
    this.#syncTutorial();
    this.#syncHud();
    this.#status.textContent = `Level ${level.id} started · ${level.title}`;
    this.#canvas.focus();
  }

  #restartCurrentLevel = () => {
    if (!this.#playing) return;
    this.#startLevel(this.#level.id);
  };

  #completeCurrentLevel() {
    this.#playing = false;
    this.#pulseEnabled = false;
    this.#pulseEnvelope = 0;
    this.#emitParticles(480, 249, "magnetic", 24);
    this.#playSound("magnetic");
    this.#clearInput();
    this.#completedLevels.add(this.#level.id);
    this.#highestUnlockedLevel = Math.max(
      this.#highestUnlockedLevel,
      Math.min(this.#level.id + 1, LEVELS.length),
    );
    const progressSaved = this.#saveCampaignProgress();
    this.#refreshLevelOptions();
    this.#levelUI.gameContent.inert = true;
    this.#levelUI.selectScreen.hidden = true;
    this.#levelUI.completeScreen.hidden = false;
    this.#levelUI.completionKicker.textContent = `Chamber ${String(this.#level.id).padStart(2, "0")} secured`;
    this.#levelUI.completionTitle.textContent = `${this.#level.title} complete`;
    this.#levelUI.completionMessage.textContent = this.#level.id === LEVELS.length
      ? "Campaign complete. The galleon's deep-core magnetic array is stable."
      : `Pin-locks released. Level ${this.#level.id + 1} is now unlocked.`;
    if (!progressSaved) {
      this.#levelUI.completionMessage.textContent += " " + this.#progressWarning;
    }
    this.#levelUI.completionScore.textContent = String(this.#score).padStart(6, "0");
    this.#levelUI.completionTime.textContent = this.#formatRunTime(this.#runTime);
    this.#levelUI.next.hidden = this.#level.id === LEVELS.length;
    this.#syncPulseUI();
    this.#syncSequenceUI();
    this.#syncTutorial();
    this.#syncHud();
    this.#status.textContent = `Level ${this.#level.id} complete · pin locks released`;
    (this.#levelUI.next.hidden ? this.#levelUI.replay : this.#levelUI.next).focus();
  }

  #formatRunTime(runTime) {
    const minutes = Math.floor(runTime / 60);
    const seconds = Math.floor(runTime % 60);
    const tenths = Math.floor(runTime * 10) % 10;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths}`;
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
    const canMove = this.#coilPowered && this.#containmentEnabled;
    if (this.#playing && !this.#locksUnlocked) {
      this.#runTime += delta;
      const floodedControlCount = Math.min(
        this.#floodOrder.length,
        Math.floor(this.#runTime / this.#level.floodInterval),
      );
      if (floodedControlCount > this.#floodedControlCount) {
        const newlySubmergedControl = this.#floodOrder[this.#floodedControlCount];
        this.#floodedControlCount = floodedControlCount;
        this.#syncControls();
        const label = this.#buttons.get(newlySubmergedControl).querySelector(".station-label").textContent;
        this.#status.textContent = `${label} lever submerged · disabled until restart`;
        const riseProgress = Math.min(
          this.#runTime / (this.#level.floodInterval * CONTROLS.size),
          1,
        );
        const surfaceY = WORLD_HEIGHT - riseProgress * 360;
        this.#emitParticles(180 + floodedControlCount * 230, surfaceY + 8, "bubble", 14);
        this.#playSound("water");
      }
    }
    this.#updateParticles(delta);
    this.#hudAccumulator += delta;
    if (this.#hudAccumulator >= 0.1) {
      this.#hudAccumulator %= 0.1;
      this.#syncHud();
    }
    const ballastSpeed = this.#level.ballastSpeed;
    this.#ballasts.left.x = 350 + Math.sin(this.#elapsed * 1.05 * ballastSpeed) * 60;
    this.#ballasts.left.y = 211 + Math.sin(this.#elapsed * 0.75 * ballastSpeed) * 5;
    this.#ballasts.right.x = 610 + Math.sin(this.#elapsed * 1.55 * ballastSpeed + 1.8) * 60;
    this.#ballasts.right.y = 211 + Math.sin(this.#elapsed * 1.2 * ballastSpeed + 0.6) * 6;
    const leftHeld = this.#isPlungerHeld("left");
    const rightHeld = this.#isPlungerHeld("right");
    if (this.#pulseEnabled && canMove) {
      const phase = (this.#elapsed - this.#pulseStartedAt) % this.#pulseInterval;
      const pulseCycle = Math.floor((this.#elapsed - this.#pulseStartedAt) / this.#pulseInterval);
      if (pulseCycle > this.#lastPulseCycle) {
        this.#lastPulseCycle = pulseCycle;
        this.#emitParticles(480, 249, "magnetic", 12);
        this.#playSound("magnetic");
      }
      const pulseDuration = Math.min(0.3, this.#pulseInterval * 0.48);
      this.#pulseEnvelope = phase < pulseDuration ? Math.sin((Math.PI * phase) / pulseDuration) : 0;
    } else {
      this.#pulseEnvelope = 0;
      this.#lastPulseCycle = -1;
    }
    const response = 1 - Math.exp(-delta * 12);
    const leftRequested = canMove && (leftHeld || this.#pulseEnvelope > 0.05);
    const rightRequested = canMove && (rightHeld || this.#pulseEnvelope > 0.05);
    const leftCandidate = this.#plungerStroke.left + (1 - this.#plungerStroke.left) * response;
    const rightCandidate = this.#plungerStroke.right + (1 - this.#plungerStroke.right) * response;
    const leftBlocked = leftRequested && this.#ballastCollision("left", 331 + leftCandidate * 18);
    const rightBlocked = rightRequested && this.#ballastCollision("right", 629 - rightCandidate * 18);
    this.#handleBallastCollision("left", leftBlocked, leftHeld);
    this.#handleBallastCollision("right", rightBlocked, rightHeld);

    const leftTarget = leftRequested && !leftBlocked ? Math.max(leftHeld ? 1 : 0, this.#pulseEnvelope) : 0;
    const rightTarget = rightRequested && !rightBlocked ? Math.max(rightHeld ? 1 : 0, this.#pulseEnvelope) : 0;
    const leftWasAtRest = this.#plungerStroke.left <= 0.05;
    const rightWasAtRest = this.#plungerStroke.right <= 0.05;
    this.#plungerStroke.left += (leftTarget - this.#plungerStroke.left) * response;
    this.#plungerStroke.right += (rightTarget - this.#plungerStroke.right) * response;
    if (
      (leftWasAtRest && this.#plungerStroke.left > 0.05)
      || (rightWasAtRest && this.#plungerStroke.right > 0.05)
    ) {
      this.#playSound("mechanical");
    }
    this.#checkPlungerAlignment("left");
    this.#checkPlungerAlignment("right");
  }

  #ballastCollision(side, plungerCenterX) {
    const ballast = this.#ballasts[side];
    const plunger = { left: plungerCenterX - 19, top: 216, right: plungerCenterX + 19, bottom: 270 };
    const obstacle = { left: ballast.x - 18, top: ballast.y - 15, right: ballast.x + 18, bottom: ballast.y + 15 };
    return plunger.left < obstacle.right
      && plunger.right > obstacle.left
      && plunger.top < obstacle.bottom
      && plunger.bottom > obstacle.top;
  }

  #tryRegisterSequencePulse(side) {
    if (!this.#playing || !this.#isSystemReady()) return;
    if (!this.#arePlungersAligned()) {
      this.#status.textContent = "Calibrate both plungers before entering the pin code";
      return;
    }
    const centerX = side === "left" ? 349 : 611;
    if (this.#ballastCollision(side, centerX)) {
      this.#status.textContent = `Cannon ballast blocks the ${side} lane · wait for it to clear`;
      this.#syncSequenceUI("Ballast blocks the lane · wait for it to clear");
      return;
    }
    if (!this.#pulseEnabled) {
      this.#status.textContent = "Start the pulse sequencer before entering the code";
      this.#syncSequenceUI("Start the pulse sequencer to enter the code");
      return;
    }
    const phase = (this.#elapsed - this.#pulseStartedAt) % this.#pulseInterval;
    const distanceToBeat = Math.min(phase, this.#pulseInterval - phase);
    if (distanceToBeat > this.#timingWindow()) {
      this.#status.textContent = "Missed the timing window · tap with the next pulse";
      this.#syncSequenceUI("Outside the timing window · wait for the next pulse");
      return;
    }
    this.#recordSequencePulse(side);
  }

  #handleBallastCollision(side, blocked, manuallyHeld) {
    if (blocked && !this.#blockedPlungers[side]) {
      const label = side === "left" ? "Left" : "Right";
      this.#status.textContent = `Cannon ballast collision · ${label.toLowerCase()} plunger blocked`;
      this.#emitParticles(side === "left" ? 349 : 611, 242, "spark", 9);
      this.#playSound("impact");
      if (manuallyHeld && !this.#locksUnlocked) {
        this.#syncSequenceUI("Ballast blocks the lane · wait, then tap again");
      }
    }
    this.#blockedPlungers[side] = blocked;
  }

  #isSystemReady() {
    return this.#coilPowered && this.#containmentEnabled;
  }

  #timingWindow() {
    return Math.min(this.#level.timingWindow, this.#pulseInterval * 0.45);
  }

  #emitParticles(x, y, kind, count) {
    for (let index = 0; index < count; index += 1) {
      const bubble = kind === "bubble";
      const magnetic = kind === "magnetic";
      const angle = Math.random() * Math.PI * 2;
      const speed = 28 + Math.random() * (bubble ? 18 : 90);
      const lifetime = bubble ? 0.8 + Math.random() * 0.7 : 0.18 + Math.random() * 0.35;
      this.#particles.push({
        x,
        y,
        vx: bubble ? (Math.random() - 0.5) * 18 : Math.cos(angle) * speed,
        vy: bubble ? -speed : Math.sin(angle) * speed,
        life: lifetime,
        maxLife: lifetime,
        size: bubble ? 1.5 + Math.random() * 2.5 : 1 + Math.random() * 2,
        kind,
        color: bubble ? "#bdf8ef" : magnetic ? "#83fff1" : "#ffc477",
      });
    }
    if (this.#particles.length > 160) {
      this.#particles.splice(0, this.#particles.length - 160);
    }
  }

  #updateParticles(delta) {
    for (let index = this.#particles.length - 1; index >= 0; index -= 1) {
      const particle = this.#particles[index];
      particle.life -= delta;
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      if (particle.kind !== "bubble") particle.vy += 75 * delta;
      if (particle.life <= 0) this.#particles.splice(index, 1);
    }
  }

  #drawParticles(context) {
    context.save();
    for (const particle of this.#particles) {
      context.globalAlpha = Math.min(1, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      if (particle.kind === "bubble") {
        context.strokeStyle = particle.color;
        context.lineWidth = 1;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.stroke();
      } else {
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.restore();
  }

  #playSound(effect) {
    if (!window.AudioContext) return;
    if (!this.#audioContext) this.#audioContext = new window.AudioContext();
    const context = this.#audioContext;
    if (context.state === "suspended") {
      context.resume().catch((error) => console.error("Could not resume Galleon Solenoid audio.", error));
    }

    const sounds = {
      magnetic: {
        duration: 0.16,
        voices: [
          { start: 110, end: 390, volume: 0.02, type: "sawtooth" },
          { start: 55, end: 82, volume: 0.025, type: "sine" },
        ],
      },
      mechanical: {
        duration: 0.08,
        voices: [
          { start: 520, end: 190, volume: 0.014, type: "square" },
          { start: 130, end: 95, volume: 0.012, type: "triangle" },
        ],
      },
      impact: {
        duration: 0.12,
        voices: [{ start: 135, end: 52, volume: 0.035, type: "triangle" }],
      },
      water: {
        duration: 0.2,
        voices: [{ start: 250, end: 105, volume: 0.018, type: "sine" }],
      },
    };
    const sound = sounds[effect];
    if (!sound) throw new Error(`Unknown Galleon Solenoid sound: ${effect}`);

    const startTime = context.currentTime;
    for (const voice of sound.voices) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = voice.type;
      oscillator.frequency.setValueAtTime(voice.start, startTime);
      oscillator.frequency.exponentialRampToValueAtTime(voice.end, startTime + sound.duration);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(voice.volume, startTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + sound.duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(startTime);
      oscillator.stop(startTime + sound.duration);
    }
  }

  #arePlungersAligned() {
    return this.#alignedPlungers.left && this.#alignedPlungers.right;
  }

  #checkPlungerAlignment(side) {
    if (
      !this.#isSystemReady()
      || this.#locksUnlocked
      || this.#alignedPlungers[side]
      || this.#plungerStroke[side] < 0.9
    ) {
      return;
    }

    const centerX = side === "left"
      ? 331 + this.#plungerStroke.left * 18
      : 629 - this.#plungerStroke.right * 18;
    if (this.#ballastCollision(side, centerX)) return;

    this.#alignedPlungers[side] = true;
    this.#emitParticles(side === "left" ? 349 : 611, 242, "magnetic", 8);
    this.#playSound("mechanical");
    const label = side.toUpperCase();
    this.#status.textContent = this.#arePlungersAligned()
      ? "Alignment complete · enter the pin-lock sequence"
      : `${label} plunger aligned · calibrate the other side`;
    this.#syncSequenceUI();
    this.#syncTutorial();
  }

  #isPlungerHeld(side) {
    if (side === "left") {
      return this.#keys.has("a") || this.#keys.has("arrowleft") || this.#pointerPlunger === "left";
    }
    return this.#keys.has("d") || this.#keys.has("arrowright") || this.#pointerPlunger === "right";
  }

  #plungerAt(event) {
    const bounds = this.#canvas.getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * WORLD_WIDTH;
    const y = ((event.clientY - bounds.top) / bounds.height) * WORLD_HEIGHT;
    if (y < 188 || y > 294) return null;
    if (x >= 250 && x <= 450) return "left";
    if (x >= 510 && x <= 710) return "right";
    return null;
  }

  #announcePlunger(side, moving) {
    const label = side === "left" ? "Left" : "Right";
    if (!moving && this.#locksUnlocked) {
      this.#status.textContent = "Sequence complete · pin locks released";
      return;
    }
    if (!moving && this.#sequenceStatus.textContent.startsWith("Incorrect pulse")) {
      this.#status.textContent = "Incorrect pulse pattern";
      return;
    }
    this.#status.textContent = moving
      ? this.#isSystemReady()
        ? `${label} plunger moving`
        : "Enable coil power and containment first"
      : `${label} plunger returning to home`;
  }

  #recordSequencePulse(side) {
    if (!this.#playing || !this.#isSystemReady() || this.#locksUnlocked) return;
    if (this.#level.splitSequences) {
      this.#recordSplitLanePulse(side);
      return;
    }

    const sequence = this.#level.sequence;
    const expected = sequence[this.#sequenceProgress];
    if (expected.side !== side || expected.positivePolarity !== this.#positivePolarity) {
      const first = sequence[0];
      this.#sequenceProgress = side === first.side && this.#positivePolarity === first.positivePolarity ? 1 : 0;
      if (this.#sequenceProgress === 1) this.#score += 100;
      this.#syncSequenceUI(
        this.#sequenceProgress
          ? "Incorrect pulse · sequence restarted at step 1"
          : `Incorrect pulse · start with ${first.side.toUpperCase()} / ${first.positivePolarity ? "N → S" : "S → N"}`,
      );
      this.#status.textContent = "Incorrect pulse pattern";
      return;
    }

    this.#emitParticles(side === "left" ? 349 : 611, 242, "magnetic", 6);
    this.#playSound("mechanical");
    this.#sequenceProgress += 1;
    this.#score += 100;
    if (this.#sequenceProgress === this.#sequenceLength()) {
      this.#locksUnlocked = true;
      this.#score += 500;
      this.#completeCurrentLevel();
      return;
    }

    const next = sequence[this.#sequenceProgress];
    this.#syncSequenceUI(
      `Step ${this.#sequenceProgress} of ${sequence.length} accepted · next ${next.side.toUpperCase()} / ${next.positivePolarity ? "N → S" : "S → N"}`,
    );
    this.#status.textContent = `Pulse ${this.#sequenceProgress} of ${sequence.length} accepted`;
  }

  #recordSplitLanePulse(side) {
    const sequence = this.#level.splitSequences[side];
    if (this.#laneProgress[side] >= sequence.length) return;
    const expected = sequence[this.#laneProgress[side]];
    if (expected.positivePolarity !== this.#positivePolarity) {
      const first = sequence[0];
      this.#laneProgress[side] = first.positivePolarity === this.#positivePolarity ? 1 : 0;
      if (this.#laneProgress[side] === 1) this.#score += 100;
      this.#sequenceProgress = this.#laneProgress.left + this.#laneProgress.right;
      this.#syncSequenceUI(`${side.toUpperCase()} lane mismatch · that lane's code restarted`);
      this.#status.textContent = `${side.toUpperCase()} lane pulse incorrect`;
      return;
    }

    this.#emitParticles(side === "left" ? 349 : 611, 242, "magnetic", 6);
    this.#playSound("mechanical");
    this.#laneProgress[side] += 1;
    this.#sequenceProgress = this.#laneProgress.left + this.#laneProgress.right;
    this.#score += 100;
    if (this.#allSplitTargetsUnlocked()) {
      this.#locksUnlocked = true;
      this.#score += 500;
      this.#completeCurrentLevel();
      return;
    }

    const laneComplete = this.#isLaneUnlocked(side);
    this.#syncSequenceUI(
      laneComplete
        ? `${side.toUpperCase()} target open · complete the other lane`
        : `${side.toUpperCase()} lane step ${this.#laneProgress[side]} of ${sequence.length} accepted`,
    );
    this.#status.textContent = laneComplete
      ? `${side.toUpperCase()} target released · other target still locked`
      : `${side.toUpperCase()} lane pulse ${this.#laneProgress[side]} of ${sequence.length} accepted`;
  }

  #syncSequenceUI(message) {
    this.#sequencePanel.dataset.unlocked = String(this.#locksUnlocked);
    this.#sequenceReset.disabled = !this.#playing;
    this.#sequenceSteps.forEach((step) => {
      const lane = step.dataset.lane;
      const sequenceIndex = Number(step.dataset.sequenceIndex);
      const progress = lane ? this.#laneProgress[lane] : this.#sequenceProgress;
      step.dataset.state = this.#locksUnlocked || sequenceIndex < progress
        ? "complete"
        : sequenceIndex === progress
          ? "current"
          : "pending";
    });
    if (this.#level.splitSequences) {
      for (const side of ["left", "right"]) {
        const laneComplete = this.#isLaneUnlocked(side);
        const status = this.#splitLaneStatuses[side];
        status.textContent = laneComplete
          ? "TARGET OPEN"
          : `${this.#laneProgress[side]} / ${this.#level.splitSequences[side].length}`;
        status.parentElement.parentElement.dataset.unlocked = String(laneComplete);
      }
    }

    if (this.#locksUnlocked) {
      this.#sequenceStatus.textContent = "Sequence complete · pin locks released";
    } else if (!this.#arePlungersAligned()) {
      const alignedCount = Number(this.#alignedPlungers.left) + Number(this.#alignedPlungers.right);
      this.#sequenceStatus.textContent = `Align both plungers first · ${alignedCount} of 2 calibrated`;
    } else if (message) {
      this.#sequenceStatus.textContent = message;
    } else if (this.#level.splitSequences) {
      const left = this.#isLaneUnlocked("left")
        ? "OPEN"
        : `${this.#laneProgress.left}/${this.#level.splitSequences.left.length}`;
      const right = this.#isLaneUnlocked("right")
        ? "OPEN"
        : `${this.#laneProgress.right}/${this.#level.splitSequences.right.length}`;
      const pulsePrompt = this.#pulseEnabled ? "Tap on beat" : "Start sequencer";
      this.#sequenceStatus.textContent = `${pulsePrompt} · Split lanes · LEFT ${left} · RIGHT ${right} · ±${this.#timingWindow().toFixed(2)}s`;
    } else {
      const next = this.#level.sequence[this.#sequenceProgress] || this.#level.sequence[0];
      const pulsePrompt = this.#pulseEnabled ? "Tap on beat" : "Start sequencer";
      const progress = this.#sequenceProgress
        ? `Step ${this.#sequenceProgress} of ${this.#sequenceLength()} accepted`
        : "Enter the code";
      this.#sequenceStatus.textContent = `${pulsePrompt} · ${progress} · next ${next.side.toUpperCase()} / ${next.positivePolarity ? "N → S" : "S → N"} · ±${this.#timingWindow().toFixed(2)}s`;
    }
    this.#syncHud();
    this.#syncTutorial();
  }

  #syncTutorial() {
    const ready = this.#isSystemReady();
    const aligned = this.#arePlungersAligned();
    const complete = this.#locksUnlocked;
    const currentStep = complete ? 3 : !ready ? 0 : !aligned ? 1 : 2;
    const alignedCount = Number(this.#alignedPlungers.left) + Number(this.#alignedPlungers.right);

    this.#tutorial.panel.dataset.step = ["systems", "alignment", "sequence", "complete"][currentStep];
    this.#tutorial.badge.textContent = complete ? "LEVEL COMPLETE" : `Step ${currentStep + 1} / 3`;
    const pulseTimingNote = ` Start the pulse sequencer and tap each code entry within ±${this.#timingWindow().toFixed(2)} s of a beat.`;
    const instruction = this.#level.splitSequences
      ? `Clear LEFT (${this.#laneProgress.left}/${this.#level.splitSequences.left.length}) and RIGHT (${this.#laneProgress.right}/${this.#level.splitSequences.right.length}) codes in either order. A wrong pulse resets only its own lane.${pulseTimingNote}`
      : `Enter the ${this.#sequenceLength()}-pulse code shown below. Next: ${this.#level.sequence[this.#sequenceProgress]?.side.toUpperCase()} / ${this.#level.sequence[this.#sequenceProgress]?.positivePolarity ? "N → S" : "S → N"}. Press E to reverse polarity when needed.${pulseTimingNote}`;
    this.#tutorial.instruction.textContent = complete
      ? `${this.#level.title} complete. The pin-locks are released; choose another level or replay this one.`
      : !ready
        ? "Energize the primary coil with Q and keep the containment field stable."
        : !aligned
          ? "Hold A then D (or press and hold each plunger) until both alignment lamps turn green. Wait for the moving ballast to clear."
          : `Alignment is locked in. ${instruction}`;

    this.#tutorial.steps.forEach((step, index) => {
      step.dataset.state = index < currentStep ? "complete" : index === currentStep && !complete ? "current" : "pending";
      const state = step.querySelector(".tutorial-step-state");
      if (!(state instanceof HTMLElement)) {
        throw new Error("Every mission tutorial step requires a state indicator.");
      }
      state.textContent = index === 0
        ? ready ? "READY" : "WAIT"
        : index === 1
          ? `${alignedCount} / 2`
          : `${this.#sequenceProgress} / ${this.#sequenceLength()}`;
    });
  }

  #togglePulse() {
    if (!this.#playing) return;
    if (!this.#pulseEnabled && !this.#isSystemReady()) {
      this.#status.textContent = "Enable coil power and containment before pulsing";
      this.#syncPulseUI();
      return;
    }

    this.#pulseEnabled = !this.#pulseEnabled;
    if (this.#pulseEnabled) {
      this.#pulseStartedAt = this.#elapsed;
      this.#lastPulseCycle = -1;
      this.#status.textContent = "Magnetic pulse sequence started";
    } else {
      this.#pulseEnvelope = 0;
      this.#lastPulseCycle = -1;
      this.#status.textContent = "Magnetic pulse sequence stopped";
    }
    this.#playSound("mechanical");
    this.#syncPulseUI();
    this.#syncSequenceUI();
  }

  #syncPulseUI() {
    this.#pulseButton.setAttribute("aria-pressed", String(this.#pulseEnabled));
    this.#pulseToggleLabel.textContent = this.#pulseEnabled ? "Stop sequence" : "Start sequence";
    this.#pulsePanel.dataset.active = String(this.#pulseEnabled);
    this.#pulsePanel.style.setProperty("--pulse-interval", `${this.#pulseInterval}s`);
    this.#pulseIntervalOutput.textContent = `${this.#pulseInterval.toFixed(2)} s`;
    this.#pulseStatus.textContent = this.#pulseEnabled
      ? `Running · ${this.#pulseInterval.toFixed(2)} s interval`
      : this.#isSystemReady()
        ? "Ready · waiting for sequence"
        : "Standby · interlocks required";
    this.#syncHud();
  }

  #syncHud() {
    const hud = this.#hud;
    const pulsePhase = this.#pulseEnabled
      ? (this.#elapsed - this.#pulseStartedAt) % this.#pulseInterval
      : 0;
    const pulseActive = this.#pulseEnabled && this.#pulseEnvelope > 0.08;
    hud.pulseValue.textContent = this.#pulseEnabled
      ? pulseActive
        ? "PULSE"
        : `${(this.#pulseInterval - pulsePhase).toFixed(1)} s`
      : `${this.#pulseInterval.toFixed(2)} s`;
    hud.pulseMeta.textContent = this.#pulseEnabled
      ? `Interval ${this.#pulseInterval.toFixed(2)} s${pulseActive ? " · active" : ""}`
      : this.#isSystemReady()
        ? "Sequencer standby"
        : "Interlocks offline";
    hud.pulseMeter.style.width = this.#pulseEnabled
      ? `${(pulsePhase / this.#pulseInterval) * 100}%`
      : "0%";

    hud.lockProgress.textContent = `${String(this.#sequenceProgress).padStart(2, "0")} / ${String(this.#sequenceLength()).padStart(2, "0")}`;
    const alignedCount = Number(this.#alignedPlungers.left) + Number(this.#alignedPlungers.right);
    hud.lockMeta.textContent = this.#locksUnlocked
      ? "Pin locks released"
      : !this.#arePlungersAligned()
        ? `Align ${alignedCount} / 2 plungers`
        : this.#level.splitSequences
          ? `L ${this.#laneProgress.left}/${this.#level.splitSequences.left.length} · R ${this.#laneProgress.right}/${this.#level.splitSequences.right.length}`
          : this.#blockedPlungers.left || this.#blockedPlungers.right
          ? "Ballast obstructed"
          : `${this.#sequenceProgress} accepted`;
    hud.lockSteps.forEach((step) => {
      const lane = step.dataset.lane;
      const progress = lane ? this.#laneProgress[lane] : this.#sequenceProgress;
      step.dataset.complete = String(
        this.#locksUnlocked || Number(step.dataset.sequenceIndex) < progress,
      );
    });

    hud.score.textContent = String(this.#score).padStart(6, "0");
    hud.timer.textContent = this.#formatRunTime(this.#runTime);
    hud.timerState.textContent = this.#locksUnlocked ? "Stopped · locks released" : "Elapsed attempt time";
    const waterProgress = Math.min(
      this.#runTime / (this.#level.floodInterval * CONTROLS.size),
      1,
    );
    hud.waterLevel.textContent = `${String(Math.round(waterProgress * 100)).padStart(2, "0")}%`;
    hud.waterMeter.style.width = `${waterProgress * 100}%`;
    const nextFloodedControl = this.#floodOrder[this.#floodedControlCount];
    if (nextFloodedControl) {
      const label = `${nextFloodedControl[0].toUpperCase()}${nextFloodedControl.slice(1)}`;
      const timeToFlood = this.#level.floodInterval - (this.#runTime % this.#level.floodInterval);
      hud.waterMeta.textContent = `${label} in ${timeToFlood.toFixed(1)}s`;
    } else {
      hud.waterMeta.textContent = "All levers submerged";
    }

    if (this.#locksUnlocked) {
      hud.stageNumber.textContent = "04";
      hud.stageName.textContent = "Level clear";
    } else if (!this.#isSystemReady()) {
      hud.stageNumber.textContent = "01";
      hud.stageName.textContent = "Systems check";
    } else if (!this.#arePlungersAligned()) {
      hud.stageNumber.textContent = "02";
      hud.stageName.textContent = "Plunger alignment";
    } else {
      hud.stageNumber.textContent = "03";
      hud.stageName.textContent = this.#blockedPlungers.left || this.#blockedPlungers.right
        ? "Clear ballast"
        : this.#sequenceProgress
          ? `Pulse ${this.#sequenceProgress + 1} of ${this.#sequenceLength()}`
          : "Pin-lock sequence";
    }
  }

  #onPulseIntervalInput = () => {
    if (!this.#playing) return;
    const interval = Number(this.#pulseIntervalInput.value);
    if (!Number.isFinite(interval) || interval <= 0 || !this.#pulseIntervalInput.checkValidity()) {
      throw new Error("The magnetic pulse interval must be a valid positive value.");
    }
    this.#pulseInterval = interval;
    if (this.#pulseEnabled) this.#pulseStartedAt = this.#elapsed;
    this.#syncPulseUI();
    this.#syncSequenceUI();
  };

  #activateControl(control) {
    if (!this.#playing) return;
    if (this.#isControlSubmerged(control)) {
      const label = this.#buttons.get(control).querySelector(".station-label").textContent;
      this.#status.textContent = `${label} lever submerged · restart level to restore`;
      return;
    }
    switch (control) {
      case "power":
        this.#coilPowered = !this.#coilPowered;
        this.#status.textContent = this.#coilPowered ? "Primary coil energized" : "Coil power offline";
        this.#emitParticles(175, 386, "spark", 7);
        this.#playSound("mechanical");
        break;
      case "polarity":
        this.#positivePolarity = !this.#positivePolarity;
        this.#status.textContent = `Polarity reversed: ${this.#positivePolarity ? "north to south" : "south to north"}`;
        this.#emitParticles(480, 249, "magnetic", 10);
        this.#playSound("magnetic");
        break;
      case "containment":
        this.#containmentEnabled = !this.#containmentEnabled;
        this.#status.textContent = this.#containmentEnabled ? "Containment field stable" : "Containment field offline";
        this.#emitParticles(780, 386, "spark", 7);
        this.#playSound("mechanical");
        break;
      case "pulse":
        this.#togglePulse();
        return;
      default:
        throw new Error(`Unknown solenoid control: ${control}`);
    }

    if (!this.#isSystemReady() && this.#pulseEnabled) {
      this.#pulseEnabled = false;
      this.#pulseEnvelope = 0;
      this.#status.textContent = "Pulse sequence stopped: safety interlock offline";
      this.#syncPulseUI();
    }
    if (!this.#isSystemReady() && !this.#locksUnlocked) {
      const calibrationChanged = this.#alignedPlungers.left || this.#alignedPlungers.right;
      this.#alignedPlungers.left = false;
      this.#alignedPlungers.right = false;
      if (this.#sequenceProgress > 0) {
        this.#sequenceProgress = 0;
        this.#syncSequenceUI("Sequence cleared · safety interlock offline");
      } else if (calibrationChanged) {
        this.#syncSequenceUI();
      }
    }
    this.#syncControls();
    this.#syncHud();
    this.#syncTutorial();
  }

  #syncControls() {
    for (const [control, button] of this.#buttons) {
      const submerged = this.#isControlSubmerged(control);
      const active = control === "power"
        ? this.#coilPowered
        : control === "polarity"
          ? this.#positivePolarity
          : this.#containmentEnabled;
      button.disabled = submerged;
      button.dataset.submerged = String(submerged);
      button.setAttribute("aria-pressed", String(active));
      button.querySelector(".station-state").textContent = submerged
        ? "SUBMERGED"
        : active
          ? button.dataset.activeLabel
          : button.dataset.idleLabel;
    }
  }

  #isControlSubmerged(control) {
    return Number(this.#buttons.get(control).dataset.floodOrder) <= this.#floodedControlCount;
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
    this.#drawWater(context);
    this.#drawParticles(context);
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
    const collisionSide = this.#blockedPlungers.left
      ? "LEFT"
      : this.#blockedPlungers.right
        ? "RIGHT"
        : null;
    const leftActive = this.#isSystemReady() && this.#plungerStroke.left > 0.05;
    const rightActive = this.#isSystemReady() && this.#plungerStroke.right > 0.05;
    const fieldActive = leftActive || rightActive;
    const openedSplitTargets = this.#level.splitSequences
      ? Number(this.#isLaneUnlocked("left")) + Number(this.#isLaneUnlocked("right"))
      : 0;
    const fieldLabel = collisionSide
      ? `BALLAST: ${collisionSide} BLOCK`
      : this.#locksUnlocked
        ? "PIN LOCKS: RELEASED"
        : this.#level.splitSequences
          ? `TARGETS OPEN: ${openedSplitTargets} / 2`
        : fieldActive
          ? leftActive && rightActive
            ? "FIELD: BOTH ACTIVE"
            : leftActive
              ? "FIELD: LEFT ACTIVE"
              : "FIELD: RIGHT ACTIVE"
          : this.#isSystemReady()
            ? "FIELD: ARMED"
            : this.#coilPowered
              ? "FIELD: UNCONTAINED"
              : "FIELD: STANDBY";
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
    context.fillStyle = collisionSide
      ? "#f0b45f"
      : this.#locksUnlocked || fieldActive || openedSplitTargets > 0
        ? "#8af4e6"
        : this.#isSystemReady()
          ? "#9bc7a9"
          : this.#coilPowered
            ? "#f0b45f"
            : "#77928c";
    context.font = "bold 20px Consolas, monospace";
    context.fillText(fieldLabel, 343, 135);
    context.textAlign = "right";
    context.fillStyle = "#c4a261";
    context.font = "13px Consolas, monospace";
    context.fillText(this.#positivePolarity ? "N  →  S" : "S  →  N", 615, 135);
    context.textAlign = "left";
  }

  #drawMagnet(context) {
    const systemReady = this.#isSystemReady();
    const leftActive = systemReady && this.#plungerStroke.left > 0.05;
    const rightActive = systemReady && this.#plungerStroke.right > 0.05;
    const fieldActive = leftActive || rightActive;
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
      context.ellipse(480, 249, 155 + arc * 30, 38 + arc * 14, 0, 0, Math.PI * 2);
      context.stroke();
    }
    context.restore();

    if (this.#pulseEnvelope > 0.05) {
      context.save();
      context.globalAlpha = this.#pulseEnvelope * 0.65;
      context.strokeStyle = "#a8fff0";
      context.lineWidth = 2 + this.#pulseEnvelope * 2;
      context.shadowColor = "#4fe7e2";
      context.shadowBlur = 22;
      context.beginPath();
      context.ellipse(
        480,
        249,
        95 + this.#pulseEnvelope * 190,
        28 + this.#pulseEnvelope * 88,
        0,
        0,
        Math.PI * 2,
      );
      context.stroke();
      context.restore();
    }

    const casing = context.createLinearGradient(0, 193, 0, 292);
    casing.addColorStop(0, "#87918a");
    casing.addColorStop(0.18, "#4c5b5d");
    casing.addColorStop(0.55, "#25363c");
    casing.addColorStop(0.86, "#66716a");
    casing.addColorStop(1, "#293539");

    context.fillStyle = "#3e4a4b";
    context.fillRect(216, 295, 528, 14);
    context.fillStyle = "#849087";
    context.fillRect(224, 294, 512, 4);
    context.fillStyle = "#252f32";
    context.fillRect(243, 309, 474, 12);
    context.fillStyle = "#68746d";
    for (const x of [258, 440, 518, 700]) {
      context.fillRect(x, 288, 10, 27);
      context.fillStyle = "#ad8a5b";
      context.fillRect(x - 4, 312, 18, 4);
      context.fillStyle = "#68746d";
    }

    const leftPlunger = 331 + this.#plungerStroke.left * 18;
    const rightPlunger = 629 - this.#plungerStroke.right * 18;
    this.#drawSolenoidUnit(context, 350, casing, glow, leftActive, this.#alignedPlungers.left);
    this.#drawSolenoidUnit(context, 610, casing, glow, rightActive, this.#alignedPlungers.right);

    this.#drawPlunger(context, leftPlunger, true);
    this.#drawPlunger(context, rightPlunger, false);
    this.#drawBallast(context, this.#ballasts.left, this.#blockedPlungers.left);
    this.#drawBallast(context, this.#ballasts.right, this.#blockedPlungers.right);
    const leftLaneUnlocked = this.#isLaneUnlocked("left");
    const rightLaneUnlocked = this.#isLaneUnlocked("right");
    const leftLockReleased = leftActive || leftLaneUnlocked;
    const rightLockReleased = rightActive || rightLaneUnlocked;
    this.#drawPinLock(context, leftPlunger, leftLockReleased);
    this.#drawPinLock(context, rightPlunger, rightLockReleased);

    context.strokeStyle = "#9ba49a";
    context.lineWidth = 9;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(leftPlunger + 14, 278);
    context.lineTo(455, 297);
    context.moveTo(rightPlunger - 14, 278);
    context.lineTo(505, 297);
    context.stroke();
    context.strokeStyle = "#303a3c";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(leftPlunger + 14, 275);
    context.lineTo(455, 294);
    context.moveTo(rightPlunger - 14, 275);
    context.lineTo(505, 294);
    context.stroke();

    context.fillStyle = "#303a3c";
    context.beginPath();
    context.roundRect(452, 286, 56, 26, 5);
    context.fill();
    context.strokeStyle = "#b79a68";
    context.lineWidth = 2;
    context.stroke();
    for (const x of [461, 499]) {
      context.fillStyle = "#d0b47f";
      context.beginPath();
      context.arc(x, 299, 4, 0, Math.PI * 2);
      context.fill();
    }

    context.strokeStyle = "#828d83";
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(508, 298);
    context.lineTo(550, 281);
    context.stroke();
    context.fillStyle = "#a98a57";
    context.beginPath();
    context.arc(550, 281, 7, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#758078";
    context.lineWidth = 4;
    context.beginPath();
    context.arc(550, 281, 15, -0.8, 2.5);
    context.stroke();

    context.fillStyle = "#b8a37a";
    context.font = "bold 14px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(this.#positivePolarity ? "N" : "S", 258, 253);
    context.fillText(this.#positivePolarity ? "S" : "N", 702, 253);
    context.textAlign = "left";

    context.fillStyle = "#819088";
    context.font = "10px Consolas, monospace";
    context.textAlign = "center";
    context.fillStyle = this.#level.splitSequences && leftLaneUnlocked ? "#70d5b6" : "#819088";
    context.fillText(
      this.#level.splitSequences ? leftLaneUnlocked ? "LEFT OPEN" : "LEFT TARGET" : leftLockReleased ? "PIN FREE" : "PIN LOCK",
      350,
      337,
    );
    context.fillStyle = this.#level.splitSequences && rightLaneUnlocked ? "#70d5b6" : "#819088";
    context.fillText(
      this.#level.splitSequences ? rightLaneUnlocked ? "RIGHT OPEN" : "RIGHT TARGET" : rightLockReleased ? "PIN FREE" : "PIN LOCK",
      610,
      337,
    );
    context.textAlign = "left";

    if (fieldActive) {
      for (const [side, centerX] of [["left", 350], ["right", 610]]) {
        if (!this.#isPlungerActive(side)) continue;
        for (let spark = 0; spark < 8; spark += 1) {
          const angle = this.#elapsed * (0.9 + spark * 0.03) + spark * 0.9;
          const x = centerX + Math.cos(angle) * (51 + (spark % 3) * 11);
          const y = 242 + Math.sin(angle) * (24 + (spark % 4) * 8);
          context.fillStyle = spark % 2 ? "#b3fff0" : "#53dcd5";
          context.shadowColor = "#56e9df";
          context.shadowBlur = 12;
          context.beginPath();
          context.arc(x, y, 2 + spark % 2, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.shadowBlur = 0;
    }
  }

  #isPlungerActive(side) {
    return this.#isSystemReady() && this.#plungerStroke[side] > 0.05;
  }

  #drawSolenoidUnit(context, centerX, casing, glow, fieldActive, aligned) {
    context.fillStyle = "#10191d";
    context.beginPath();
    context.roundRect(centerX - 92, 193, 184, 97, 12);
    context.fill();
    context.fillStyle = casing;
    context.beginPath();
    context.roundRect(centerX - 86, 198, 172, 85, 9);
    context.fill();
    context.strokeStyle = "#a18e68";
    context.lineWidth = 2;
    context.stroke();

    context.fillStyle = "#142126";
    context.fillRect(centerX - 63, 207, 126, 69);
    context.fillStyle = fieldActive ? "rgba(87, 231, 222, 0.3)" : "rgba(109, 155, 153, 0.12)";
    context.shadowColor = glow;
    context.shadowBlur = fieldActive ? 18 : 0;
    context.fillRect(centerX - 58, 216, 116, 51);
    context.shadowBlur = 0;

    context.strokeStyle = "#b97943";
    context.lineWidth = 4;
    for (let winding = 0; winding < 10; winding += 1) {
      const x = centerX - 49 + winding * 11;
      context.beginPath();
      context.ellipse(x, 242, 5.5, 31, 0, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = "#e9b879";
      context.lineWidth = 1.3;
      context.beginPath();
      context.ellipse(x - 1.5, 242, 3.5, 27, 0, Math.PI * 1.1, Math.PI * 1.9);
      context.stroke();
      context.strokeStyle = "#b97943";
      context.lineWidth = 4;
    }

    context.strokeStyle = "#172124";
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(centerX - 70, 210);
    context.lineTo(centerX + 70, 210);
    context.stroke();
    context.strokeStyle = "#a9976c";
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(centerX - 68, 207);
    context.lineTo(centerX + 68, 207);
    context.moveTo(centerX - 68, 216);
    context.lineTo(centerX + 68, 216);
    context.stroke();

    context.fillStyle = "#303b3d";
    for (const x of [centerX - 77, centerX + 77]) {
      context.fillRect(x - 8, 197, 16, 80);
      context.fillStyle = "#b6a074";
      context.fillRect(x - 9, 198, 18, 4);
      context.fillRect(x - 9, 273, 18, 4);
      context.fillStyle = "#303b3d";
      for (let bolt = 0; bolt < 3; bolt += 1) {
        context.beginPath();
        context.arc(x, 211 + bolt * 25, 2.5, 0, Math.PI * 2);
        context.fillStyle = "#d1b478";
        context.fill();
        context.fillStyle = "#303b3d";
      }
    }

    context.fillStyle = "#d0b47f";
    context.font = "bold 9px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(centerX < 480 ? "LEFT / A" : "RIGHT / D", centerX, 188);
    context.fillStyle = aligned ? "#70e6ca" : "#986b44";
    context.shadowColor = aligned ? "#70e6ca" : "transparent";
    context.shadowBlur = aligned ? 10 : 0;
    context.beginPath();
    context.arc(centerX + (centerX < 480 ? 64 : -64), 185, 4, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.textAlign = "left";
  }

  #drawPlunger(context, centerX, pointsRight) {
    const rodGradient = context.createLinearGradient(0, 223, 0, 267);
    rodGradient.addColorStop(0, "#c1c5b4");
    rodGradient.addColorStop(0.42, "#657578");
    rodGradient.addColorStop(1, "#29373b");
    context.fillStyle = rodGradient;
    if (pointsRight) {
      context.fillRect(197, 237, centerX - 15 - 197, 16);
      context.fillRect(centerX + 16, 238, 130, 14);
    } else {
      context.fillRect(centerX + 15, 237, 766 - centerX - 15, 16);
      if (centerX < 629) context.fillRect(centerX - 15, 238, 629 - centerX, 14);
    }

    context.fillStyle = "#222d31";
    context.beginPath();
    context.roundRect(centerX - 19, 216, 38, 54, 5);
    context.fill();
    context.strokeStyle = "#d1b47e";
    context.lineWidth = 2;
    context.stroke();
    context.fillStyle = rodGradient;
    context.fillRect(centerX - 13, 222, 26, 42);
    context.fillStyle = "#c3a46e";
    context.fillRect(centerX - 16, 225, 32, 5);
    context.fillRect(centerX - 16, 256, 32, 5);
    context.fillStyle = "#84938c";
    context.beginPath();
    context.arc(centerX, 243, 4, 0, Math.PI * 2);
    context.fill();
  }

  #drawBallast(context, ballast, blocked) {
    context.save();
    context.translate(ballast.x, ballast.y);
    context.fillStyle = "rgba(0, 0, 0, 0.42)";
    context.beginPath();
    context.ellipse(1, 18, 20, 5, 0, 0, Math.PI * 2);
    context.fill();

    const metal = context.createLinearGradient(-18, -15, 18, 15);
    metal.addColorStop(0, "#b4a37d");
    metal.addColorStop(0.24, "#687473");
    metal.addColorStop(0.62, "#303d40");
    metal.addColorStop(1, "#98784c");
    context.fillStyle = metal;
    context.beginPath();
    context.roundRect(-18, -15, 36, 30, 5);
    context.fill();
    context.strokeStyle = blocked ? "#ffbf62" : "#c1a46d";
    context.lineWidth = blocked ? 3 : 2;
    context.stroke();

    context.save();
    context.beginPath();
    context.roundRect(-15, -12, 30, 24, 3);
    context.clip();
    context.fillStyle = "rgba(18, 26, 27, 0.75)";
    for (let stripe = -2; stripe <= 2; stripe += 1) {
      context.beginPath();
      context.moveTo(stripe * 12 - 5, -14);
      context.lineTo(stripe * 12 + 1, -14);
      context.lineTo(stripe * 12 + 14, 14);
      context.lineTo(stripe * 12 + 8, 14);
      context.closePath();
      context.fill();
    }
    context.restore();

    context.fillStyle = "#d7bf8c";
    context.beginPath();
    context.arc(-11, -8, 2, 0, Math.PI * 2);
    context.arc(11, -8, 2, 0, Math.PI * 2);
    context.arc(-11, 8, 2, 0, Math.PI * 2);
    context.arc(11, 8, 2, 0, Math.PI * 2);
    context.fill();

    context.fillStyle = blocked ? "#ffd078" : "#a2aaa0";
    context.beginPath();
    context.arc(0, 0, 4, 0, Math.PI * 2);
    context.fill();

    if (blocked) {
      context.strokeStyle = "#ffce76";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-22, 17);
      context.lineTo(-16, 22);
      context.lineTo(-12, 16);
      context.moveTo(22, 17);
      context.lineTo(16, 22);
      context.lineTo(12, 16);
      context.stroke();
    }
    context.restore();
  }

  #drawPinLock(context, x, released) {
    context.fillStyle = "#111a1e";
    context.beginPath();
    context.roundRect(x - 16, 166, 32, 34, 5);
    context.fill();
    context.strokeStyle = "#a88a58";
    context.lineWidth = 2;
    context.stroke();

    const pinY = released ? 177 : 198;
    const pin = context.createLinearGradient(x - 5, pinY, x + 5, pinY);
    pin.addColorStop(0, "#364548");
    pin.addColorStop(0.48, "#c0b69a");
    pin.addColorStop(1, "#4a5857");
    context.fillStyle = pin;
    context.fillRect(x - 5, pinY, 10, released ? 47 : 30);
    context.fillStyle = "#d0b47f";
    context.fillRect(x - 10, pinY - 3, 20, 5);

    context.fillStyle = released ? "#68d6b2" : "#d19a56";
    context.shadowColor = released ? "#55e9cd" : "#d58f41";
    context.shadowBlur = 8;
    context.beginPath();
    context.arc(x, 164, 4, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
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

  #drawWater(context) {
    const riseProgress = Math.min(
      this.#runTime / (this.#level.floodInterval * CONTROLS.size),
      1,
    );
    const surfaceY = WORLD_HEIGHT - riseProgress * 360;
    const waveOffset = this.#elapsed * 1.8;
    const waveHeight = 4 + riseProgress * 3;
    const surfaceHeight = (x) => (
      surfaceY
      + Math.sin(x * 0.018 + waveOffset) * waveHeight
      + Math.sin(x * 0.009 - waveOffset * 0.7) * 2
    );

    context.save();
    context.beginPath();
    for (let x = 0; x <= WORLD_WIDTH; x += 24) {
      const y = surfaceHeight(x);
      if (x === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    }
    context.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    context.lineTo(0, WORLD_HEIGHT);
    context.closePath();
    const water = context.createLinearGradient(0, surfaceY, 0, WORLD_HEIGHT + 1);
    water.addColorStop(0, "rgba(63, 190, 199, 0.38)");
    water.addColorStop(0.35, "rgba(24, 117, 144, 0.62)");
    water.addColorStop(1, "rgba(5, 39, 67, 0.84)");
    context.fillStyle = water;
    context.fill();

    context.save();
    context.beginPath();
    for (let x = 0; x <= WORLD_WIDTH; x += 24) {
      if (x === 0) context.moveTo(x, surfaceHeight(x));
      else context.lineTo(x, surfaceHeight(x));
    }
    context.lineTo(WORLD_WIDTH, WORLD_HEIGHT);
    context.lineTo(0, WORLD_HEIGHT);
    context.closePath();
    context.clip();
    for (let shaft = 0; shaft < 8; shaft += 1) {
      const x = (shaft * 151 + this.#elapsed * (shaft % 2 ? 8 : -5) + WORLD_WIDTH * 2) % WORLD_WIDTH;
      const width = 18 + (shaft % 3) * 9;
      const light = context.createLinearGradient(x, surfaceY, x + width, WORLD_HEIGHT);
      light.addColorStop(0, "rgba(159, 255, 244, 0.10)");
      light.addColorStop(1, "rgba(74, 199, 212, 0)");
      context.fillStyle = light;
      context.fillRect(x, surfaceY, width, WORLD_HEIGHT - surfaceY);
    }
    context.strokeStyle = "rgba(190, 255, 244, 0.12)";
    context.lineWidth = 1;
    for (let band = 0; band < 5; band += 1) {
      const bandY = surfaceY + 32 + band * 43;
      context.beginPath();
      for (let x = 0; x <= WORLD_WIDTH; x += 20) {
        const y = bandY + Math.sin(x * 0.025 + this.#elapsed * 1.7 + band) * 5;
        if (x === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
    context.restore();

    context.beginPath();
    for (let x = 0; x <= WORLD_WIDTH; x += 24) {
      const y = surfaceHeight(x);
      if (x === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    }
    context.strokeStyle = "rgba(157, 245, 239, 0.8)";
    context.lineWidth = 2;
    context.shadowColor = "#56d9df";
    context.shadowBlur = 12;
    context.stroke();
    context.shadowBlur = 0;

    const waterDepth = Math.max(1, WORLD_HEIGHT - surfaceY);
    for (let bubble = 0; bubble < 26; bubble += 1) {
      const rise = (this.#elapsed * (13 + bubble % 4) + bubble * 37) % waterDepth;
      const y = WORLD_HEIGHT - rise;
      if (y < surfaceY) continue;
      const x = (bubble * 173 + Math.sin(this.#elapsed * 1.4 + bubble) * 11 + WORLD_WIDTH) % WORLD_WIDTH;
      context.beginPath();
      context.arc(x, y, 1 + bubble % 4, 0, Math.PI * 2);
      context.strokeStyle = "rgba(193, 251, 242, 0.52)";
      context.lineWidth = 1;
      context.stroke();
    }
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
    if (!this.#playing) return;
    const key = event.key.toLowerCase();
    const side = PLUNGER_KEYS.get(key);
    if (side) {
      event.preventDefault();
      if (!this.#keys.has(key)) {
        this.#keys.add(key);
        this.#announcePlunger(side, true);
        this.#tryRegisterSequencePulse(side);
      }
      return;
    }
    if (event.repeat) return;
    const control = CONTROL_KEYS.get(key);
    if (!control) return;
    event.preventDefault();
    this.#activateControl(control);
  };

  #onKeyUp = (event) => {
    const key = event.key.toLowerCase();
    if (!this.#keys.delete(key)) return;
    const side = PLUNGER_KEYS.get(key);
    if (side && !this.#isPlungerHeld(side)) {
      this.#announcePlunger(side, false);
    }
  };

  #onPointerDown = (event) => {
    if (!this.#playing || event.button !== 0) return;
    const side = this.#plungerAt(event);
    if (!side) return;
    event.preventDefault();
    this.#pointerId = event.pointerId;
    this.#pointerPlunger = side;
    this.#canvas.setPointerCapture(event.pointerId);
    this.#announcePlunger(side, true);
    this.#tryRegisterSequencePulse(side);
  };

  #onPointerUp = (event) => {
    if (event.pointerId !== this.#pointerId) return;
    const side = this.#pointerPlunger;
    this.#pointerId = null;
    this.#pointerPlunger = null;
    if (this.#canvas.hasPointerCapture(event.pointerId)) {
      this.#canvas.releasePointerCapture(event.pointerId);
    }
    if (side && !this.#isPlungerHeld(side)) {
      this.#announcePlunger(side, false);
    }
  };

  #onPointerMove = (event) => {
    if (this.#pointerId !== null) return;
    this.#canvas.style.cursor = this.#plungerAt(event) ? "pointer" : "default";
  };

  #onPointerLeave = () => {
    if (this.#pointerId === null) this.#canvas.style.cursor = "default";
  };

  #clearInput = () => {
    this.#keys.clear();
    this.#pointerPlunger = null;
    if (this.#pointerId !== null && this.#canvas.hasPointerCapture(this.#pointerId)) {
      this.#canvas.releasePointerCapture(this.#pointerId);
    }
    this.#pointerId = null;
    this.#canvas.style.cursor = "default";
  };

  #onVisibilityChange = () => {
    if (document.hidden) {
      cancelAnimationFrame(this.#frame);
      this.#lastTime = 0;
      this.#clearInput();
      this.#status.textContent = "Systems paused";
    } else {
      this.#status.textContent = this.#coilPowered
        ? this.#containmentEnabled
          ? "Solenoid systems ready"
          : "Containment field offline"
        : "Systems on standby";
      this.#frame = requestAnimationFrame(this.#loop);
    }
  };
}
