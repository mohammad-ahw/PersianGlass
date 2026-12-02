'use strict';

const BACKOFF_DELAYS_MS = [30000, 60000, 120000, 300000, 900000];

/**
 * Coordinates single in-flight weather fetches, always records lastAttemptAt,
 * and applies exponential backoff capped at 15 minutes on failures.
 */
function createWeatherRefresher(fetcher, onSuccess, onError) {
  let inFlight = null;
  let lastAttemptAt = 0;
  let errorCount = 0;
  let backoffTimer = null;

  function clearBackoff() {
    if (backoffTimer) {
      clearTimeout(backoffTimer);
      backoffTimer = null;
    }
  }

  function run() {
    if (inFlight) return inFlight;
    clearBackoff();
    lastAttemptAt = Date.now();
    inFlight = Promise.resolve()
      .then(() => fetcher())
      .then(data => {
        errorCount = 0;
        if (onSuccess) onSuccess(data);
        return data;
      })
      .catch(err => {
        const delay = BACKOFF_DELAYS_MS[Math.min(errorCount, BACKOFF_DELAYS_MS.length - 1)];
        errorCount += 1;
        clearBackoff();
        backoffTimer = setTimeout(() => {
          backoffTimer = null;
          run();
        }, delay);
        if (onError) onError(err, delay);
        return null;
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  }

  return {
    run,
    clearBackoff,
    resetBackoff: () => { errorCount = 0; clearBackoff(); },
    getStatus: () => ({
      inFlight: Boolean(inFlight),
      lastAttemptAt,
      errorCount,
      nextDelayMs: errorCount > 0
        ? BACKOFF_DELAYS_MS[Math.min(errorCount - 1, BACKOFF_DELAYS_MS.length - 1)]
        : 0,
    }),
  };
}

module.exports = { BACKOFF_DELAYS_MS, createWeatherRefresher };
