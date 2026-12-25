export const LEVELS = [
  {
    id: 1,
    title: "Alignment Trial",
    subtitle: "Training deck",
    description: "Calibrate both plungers, then release the three-pin training lock.",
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
    description: "Reverse polarity twice through a four-pulse code as the ballast shifts faster.",
    sequence: [
      { side: "left", positivePolarity: true },
      { side: "right", positivePolarity: false },
      { side: "right", positivePolarity: true },
      { side: "left", positivePolarity: false },
    ],
    ballastSpeed: 1.25,
  },
  {
    id: 3,
    title: "Deep Core",
    subtitle: "Abyssal vault",
    description: "Solve the five-pulse master code while the cannon ballast moves at full speed.",
    sequence: [
      { side: "right", positivePolarity: true },
      { side: "left", positivePolarity: false },
      { side: "right", positivePolarity: true },
      { side: "left", positivePolarity: false },
      { side: "left", positivePolarity: true },
    ],
    ballastSpeed: 1.55,
  },
];

export const PROGRESS_STORAGE_KEY = "galleon-solenoid-campaign-v1";
