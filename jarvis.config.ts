// Read inside the container only; the runner never loads project code on the Mac.
export default {
  /** Errors shown at once. Short reports keep the model's context small. */
  maxErrors: 5,
  check: { stageTimeoutSeconds: 60 },
  verify: { scenarioTimeoutSeconds: 15, totalTimeoutSeconds: 120 },
};
