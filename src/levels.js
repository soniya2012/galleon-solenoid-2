export const LEVELS = [
  {
    id: 1,
    title: "Alignment Trial",
    subtitle: "Training deck",
    description: "Calibrate both plungers, then release the three-pin training lock.",
    pulseInterval: 1,
    floodInterval: 10,
    sequence: [
      { side: "left", positivePolarity: true },
      { side: "right", positivePolarity: false },
      { side: "left", positivePolarity: true },
    ],
    ballastSpeed: 1,
  },
  {
    id: 2,
    title: "Cross-current",
    subtitle: "Midship foundry",
    description: "Open two independent pin-lock targets by solving a two-pulse code in each shifting lane.",
    pulseInterval: 1,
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
    ballastSpeed: 1.25,
  },
  {
    id: 3,
    title: "Deep Core",
    subtitle: "Abyssal vault",
    description: "Alternate the twin solenoids through five rapid pulses while water submerges a control every eight seconds and cannon ballast shifts at maximum speed.",
    pulseInterval: 0.5,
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
