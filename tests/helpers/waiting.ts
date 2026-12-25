// SPDX-License-Identifier: LGPL-3.0-only
/** Waiting that ends. The bound is no speed check: it only turns a test that
 * would hang into one that fails and says what it was waiting for. */

const BOUND_MS = 15_000;

/** The promise's own outcome, or a failure once the bound is reached. */
export async function bounded<T>(
  promise: Promise<T>,
  what: string,
  boundMs = BOUND_MS,
): Promise<T> {
  const expired = Promise.withResolvers<never>();
  const timer = setTimeout(
    () => expired.reject(new Error(`waited too long for ${what}`)),
    boundMs,
  );
  try {
    return await Promise.race([promise, expired.promise]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Looks again and again until the state is as wanted. Only for what gives no
 * event, such as the system's table of connections.
 */
export async function until<T>(
  what: string,
  look: () => Promise<T>,
  wanted: (state: T) => boolean,
  boundMs = BOUND_MS,
): Promise<void> {
  let last: T | undefined;
  let given = true;
  const looking = async () => {
    do last = await look(); while (given && !wanted(last));
  };
  try {
    await bounded(looking(), what, boundMs);
  } catch (cause) {
    const state = JSON.stringify(last);
    throw new Error(`no ${what}; last seen: ${state}`, { cause });
  } finally {
    given = false;
  }
}

/** Never resolves; rejects with the signal's reason once it is aborted. */
export function untilAborted(signal: AbortSignal): Promise<never> {
  return new Promise((_resolve, reject) => {
    const stop = () => reject(signal.reason);
    if (signal.aborted) stop();
    else signal.addEventListener("abort", stop, { once: true });
  });
}
