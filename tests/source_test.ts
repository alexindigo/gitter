// SPDX-License-Identifier: LGPL-3.0-only
/** What the library may depend on, read from its own source files. */
import { assertEquals } from "@std/assert";

const ROOT = new URL("../", import.meta.url);

/**
 * Everything a source file uses from elsewhere: what it imports, and `Deno`.
 * It asks the syntax tree, so comments and texts do not count, and an import
 * that is not a plain text is reported as "a computed import".
 */
function outsideUses(source: string): string[] {
  const uses = new Set<string>();
  const add = (from: unknown) => uses.add(String(from));
  const visitor: Deno.lint.LintVisitor = {
    ImportDeclaration: (node) => add(node.source.value),
    ExportAllDeclaration: (node) => add(node.source.value),
    ExportNamedDeclaration: (node) => {
      if (node.source) add(node.source.value);
    },
    ImportExpression: ({ source }) =>
      add(source.type === "Literal" ? source.value : "a computed import"),
    TSImportType: () => add("an import in a type"),
    Identifier: ({ name }) => {
      if (name === "Deno") add("Deno");
    },
    Literal: ({ value }) => {
      if (value === "Deno") add("Deno");
    },
  };
  const rules = { uses: { create: () => visitor } };
  Deno.lint.runPlugin({ name: "test", rules }, "source.ts", source);
  return [...uses].sort();
}

Deno.test("the library uses node:crypto, node:zlib and nothing else from outside", async () => {
  const files = [new URL("mod.ts", ROOT).href];
  for await (const { name } of Deno.readDir(new URL("src/", ROOT))) {
    files.push(new URL(`src/${name}`, ROOT).href);
  }
  const uses = new Set<string>();
  for (const file of files) {
    for (const use of outsideUses(await Deno.readTextFile(new URL(file)))) {
      const own = use.startsWith(".") &&
        files.includes(new URL(use, file).href);
      if (!own) uses.add(use);
    }
  }
  assertEquals([...uses].sort(), ["node:crypto", "node:zlib"]);
});

Deno.test("the check above notices every way to use something else", () => {
  const cases: [source: string, uses: string[]][] = [
    ['import { a } from "node:fs";', ["node:fs"]],
    ['import type { A } from "node:fs";', ["node:fs"]],
    ['import "npm:a";', ["npm:a"]],
    ['export { a } from "jsr:@a/a";', ["jsr:@a/a"]],
    ['export * from "../tests/a.ts";', ["../tests/a.ts"]],
    ['await import("node:os");', ["node:os"]],
    ["await import(name);", ["a computed import"]],
    ['type A = import("node:os").A;', ["an import in a type"]],
    ["Deno.cwd();", ["Deno"]],
    ["const { env } = Deno;", ["Deno"]],
    ["globalThis.Deno?.cwd();", ["Deno"]],
    ['globalThis["Deno"].cwd();', ["Deno"]],
    ["let file: Deno.FsFile;", ["Deno"]],
    ['// Deno.cwd()\nconst a = "Deno.cwd()"; export { a };', []],
  ];
  assertEquals(
    cases.map(([source]) => [source, outsideUses(source)]),
    cases,
  );
});
