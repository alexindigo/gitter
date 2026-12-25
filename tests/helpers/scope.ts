// SPDX-License-Identifier: LGPL-3.0-only
/** Whatever a test starts or makes is stopped or removed when it ends. */

export interface Scope {
  /** Aborted when the test is over, before anything is cleaned up. */
  readonly signal: AbortSignal;
  /** Clean-ups run one after another, the latest first. */
  defer(cleanUp: () => unknown): void;
}

/** Runs the body and then every clean-up, whichever of them fail. */
export async function withScope<T>(
  body: (scope: Scope) => T | Promise<T>,
): Promise<T> {
  const over = new AbortController();
  const cleanUps: (() => unknown)[] = [];
  const errors: unknown[] = [];
  let result: T | undefined;
  try {
    result = await body({
      signal: over.signal,
      defer: (cleanUp) => void cleanUps.push(cleanUp),
    });
  } catch (error) {
    errors.push(error);
  }
  over.abort(new Error("the test is over"));
  while (cleanUps.length > 0) {
    try {
      await cleanUps.pop()!();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length > 1) {
    throw new AggregateError(errors, "more than one thing failed");
  }
  if (errors.length === 1) throw errors[0];
  return result as T;
}

export function scopeTest(
  name: string,
  body: (scope: Scope) => void | Promise<void>,
): void {
  Deno.test(name, () => withScope(body));
}
