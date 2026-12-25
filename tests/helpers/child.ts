// SPDX-License-Identifier: LGPL-3.0-only
/** Child processes that never outlive the test that started them. */
import type { Scope } from "./scope.ts";

/** All that a child gets from the environment of the tests. */
const INHERITED = ["PATH", "HOME", "DENO_DIR", "TMPDIR"];

function childEnvironment(): Record<string, string> {
  return Object.fromEntries(
    INHERITED.map((name) => [name, Deno.env.get(name)])
      .filter(([, value]) => value !== undefined),
  );
}

export interface ChildOptions {
  readonly args: string[];
  readonly cwd?: string;
  readonly env?: Readonly<Record<string, string>>;
  /** "null" for a caller that does not read it. Default "piped". */
  readonly stderr?: "null" | "piped";
}

/** Starts a program. The caller reads or cancels its output. */
export function startChild(
  scope: Scope,
  program: string,
  { args, cwd, env, stderr = "piped" }: ChildOptions,
): Deno.ChildProcess {
  scope.signal.throwIfAborted();
  const child = new Deno.Command(program, {
    args,
    cwd,
    env: { ...childEnvironment(), ...env },
    clearEnv: true,
    stdin: "piped",
    stdout: "piped",
    stderr,
  }).spawn();
  scope.defer(async () => {
    stopChild(child);
    await child.status;
    // Fails if the caller closed it already.
    await child.stdin.close().catch(() => {});
  });
  return child;
}

/** Kills the process unless it has already ended. */
export function stopChild(child: Deno.ChildProcess): void {
  try {
    child.kill("SIGKILL");
  } catch (error) {
    const ended = error instanceof Deno.errors.NotFound ||
      error instanceof TypeError &&
        error.message === "Child process has already terminated";
    if (!ended) throw error;
  }
}
