export interface WorkerHandle {
  /** Signals the worker to stop scheduling future runs and waits for the current run to finish. */
  kill: () => Promise<void>;
  /** Resolves once the worker has completely stopped. */
  finished: Promise<void>;
}

/**
 * Runs an async function periodically until killed.
 *
 * @param fn The async function to execute. Receives an AbortSignal and any extra args.
 * @param intervalSeconds Delay in seconds between the end of one run and the start of the next.
 * @param args Optional arguments passed through to `fn`.
 */
export function startWorker<TArgs extends unknown[]>(
  fn: (signal: AbortSignal, ...args: TArgs) => Promise<void>,
  intervalSeconds: number,
  ...args: TArgs
): WorkerHandle {
  const controller = new AbortController();
  const { signal } = controller;

  let timer: NodeJS.Timeout | null = null;
  let resolveTimerSleep: (() => void) | null = null;

  // Interruptible sleep helper
  const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => {
      if (signal.aborted) {
        resolve();
        return;
      }
      resolveTimerSleep = resolve;
      timer = setTimeout(() => {
        timer = null;
        resolveTimerSleep = null;
        resolve();
      }, ms);
    });

  // Main execution loop
  const finished = (async () => {
    while (!signal.aborted) {
      try {
        await fn(signal, ...args);
      } catch (err) {
        // Handle or log errors so a single failure doesn't silently crash the loop
        console.error("Worker task error:", err);
      }

      if (signal.aborted) break;

      await sleep(intervalSeconds * 1000);
    }
  })();

  const kill = (): Promise<void> => {
    if (!signal.aborted) {
      controller.abort();

      // If the worker is currently waiting on setTimeout, cancel the timer
      // and resolve the sleep promise immediately so the loop can exit.
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      if (resolveTimerSleep) {
        resolveTimerSleep();
        resolveTimerSleep = null;
      }
    }

    return finished;
  };

  return { kill, finished };
}

// import { parentPort, workerData } from 'node:worker_threads';
//
// interface WorkerConfig {
//   name: string;
//   intervalMs: number;
// }
//
// const config = workerData as WorkerConfig;
//
// // Example periodic task (e.g., polling or stream processing)
// const timer = setInterval(() => {
//   parentPort?.postMessage({
//     worker: config.name,
//     timestamp: Date.now(),
//     status: 'tick',
//   });
// }, config.intervalMs);
//
// // Listen for messages or shutdown signals from the main thread
// parentPort?.on('message', (msg: { type: string }) => {
//   if (msg.type === 'shutdown') {
//     clearInterval(timer);
//     parentPort?.close(); // Allows the worker event loop to exit naturally
//   }
// });
