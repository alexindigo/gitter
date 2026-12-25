// SPDX-License-Identifier: LGPL-3.0-only
/** The helpers must not hide a failure or leave something running. */
import { assertEquals, assertRejects, assertStrictEquals } from "@std/assert";
import { startChild, stopChild } from "./helpers/child.ts";
import { type Scope, withScope } from "./helpers/scope.ts";
import { bounded, until, untilAborted } from "./helpers/waiting.ts";

Deno.test("a scope aborts its signal, then cleans up, the latest first", async () => {
  const events: string[] = [];
  const result = await withScope((scope) => {
    scope.signal.addEventListener("abort", () => events.push("abort"));
    scope.defer(() => events.push("first"));
    scope.defer(async () => {
      await Promise.resolve();
      events.push("second");
    });
    events.push("body");
    return "result";
  });
  assertEquals(result, "result");
  assertEquals(events, ["body", "abort", "second", "first"]);
});

Deno.test("a scope cleans up after any failure, and reports them all", async () => {
  const errors = ["body", "clean-up"].map((text) => new Error(text));
  let cleaned = 0;
  const run = (body: (scope: Scope) => void) =>
    withScope((scope) => {
      scope.defer(() => cleaned++);
      body(scope);
    });
  const fail = (error: Error) => () => {
    throw error;
  };
  assertStrictEquals(
    await assertRejects(() => run(fail(errors[0]))),
    errors[0],
  );
  assertStrictEquals(
    await assertRejects(() => run((scope) => scope.defer(fail(errors[1])))),
    errors[1],
  );
  const both = await assertRejects(
    () =>
      run((scope) => {
        scope.defer(fail(errors[1]));
        throw errors[0];
      }),
    AggregateError,
  );
  assertEquals(both.errors, errors);
  assertEquals(cleaned, 3);
});

Deno.test("bounded gives the promise's outcome, or says what did not come", async () => {
  assertEquals(await bounded(Promise.resolve(1), "a number"), 1);
  const reason = new Error("its own");
  assertStrictEquals(
    await assertRejects(() => bounded(Promise.reject(reason), "a number")),
    reason,
  );
  await assertRejects(
    () => bounded(new Promise(() => {}), "a number", 1),
    Error,
    "waited too long for a number",
  );
});

Deno.test("until looks again, and reports the last state", async () => {
  let looks = 0;
  const look = () => Promise.resolve(++looks);
  await until("third look", look, (state) => state === 3);
  assertEquals(looks, 3);
  const stuck = () => Promise.reject(new Error("cannot look"));
  await assertRejects(
    () => until("state", stuck, () => true),
    Error,
    "no state; last seen: undefined",
  );
});

Deno.test("untilAborted rejects with the signal's reason", async () => {
  const reason = new Error("stop");
  const before = AbortSignal.abort(reason);
  assertStrictEquals(await assertRejects(() => untilAborted(before)), reason);
  const controller = new AbortController();
  const waiting = untilAborted(controller.signal);
  controller.abort(reason);
  assertStrictEquals(await assertRejects(() => waiting), reason);
});

Deno.test("a child is stopped at the end, and none starts after it", async () => {
  let child: Deno.ChildProcess | undefined;
  let ended: Scope | undefined;
  await withScope(async (scope) => {
    ended = scope;
    // Without the kill, `cat` would wait for its input for good.
    child = startChild(scope, "cat", { args: [], stderr: "null" });
    await child.stdout.cancel();
  });
  assertEquals((await child!.status).signal, "SIGKILL");
  stopChild(child!); // Allowed once it has ended.
  await assertRejects(
    async () => await startChild(ended!, "cat", { args: [] }).status,
    Error,
    "the test is over",
  );
});
