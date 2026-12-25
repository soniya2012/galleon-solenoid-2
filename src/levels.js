export const LEVELS = [
  {
    id: 1,
    title: "Alignment Trial",
    subtitle: "Training deck",
    description: "Calibrate both plungers, then release the three-pin training lock with a generous beat window, slow ballast, and a 12-second flood interval.",
    pulseInterval: 1.25,
    timingWindow: 0.32,
    floodInterval: 12,
    sequence: [
      { side: "left", positivePolarity: true },
      { side: "right", positivePolarity: false },
      { side: "left", positivePolarity: true },
    ],
    ballastSpeed: 0.85,
  },
  {
    id: 2,
    title: "Cross-current",
    subtitle: "Midship foundry",
    description: "Open two independent pin-lock targets with tighter timing, faster shifting ballast, and a 10-second flood interval.",
    pulseInterval: 0.75,
    timingWindow: 0.18,
    floodInterval: 10,
    splitSequences: {
      left: [
        { side: "left", positivePolarity: true },
        { side: "left", positivePolarity: false },
      ],
      right: [
        { side: "right", positivePolarity: false },
        { side: "right", positivePolarity: true },
      ],
    },
    ballastSpeed: 1.15,
  },
  {
    id: 3,
    title: "Deep Core",
    subtitle: "Abyssal vault",
    description: "Alternate the twin solenoids through five rapid pulses with a narrow beat window, fast cannon ballast, and an eight-second flood interval.",
    pulseInterval: 0.5,
    timingWindow: 0.08,
    floodInterval: 8,
    sequence: [
      { side: "left", positivePolarity: true },
      { side: "right", positivePolarity: false },
      { side: "left", positivePolarity: true },
      { side: "right", positivePolarity: false },
      { side: "left", positivePolarity: true },
    ],
    ballastSpeed: 1.55,
  },
];

export const PROGRESS_STORAGE_KEY = "galleon-solenoid-campaign-v1";
