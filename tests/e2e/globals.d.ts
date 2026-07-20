// Test-only globals set by e2e fixtures to signal readiness/state to the runner.
declare global {
  interface Window {
    __selectpicker_ready?: number;
  }
}

export {};
