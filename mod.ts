// SPDX-License-Identifier: LGPL-3.0-only
/**
 * Reads files of one commit of a public git repository over HTTP, without git.
 * Needs only network permission.
 *
 * Start with {@linkcode openRepository}. Whatever goes wrong is a
 * {@linkcode GitterError} with a `code`, and {@linkcode DEFAULT_LIMITS} says
 * how much a server can make it download and unpack.
 *
 * @example
 * ```ts
 * import { openRepository } from "@alexindigo/gitter";
 *
 * const address = "https://github.com/denoland/std.git";
 * const repository = await openRepository(address);
 * const readme = await repository.readFile("README.md");
 * console.log(repository.commit, new TextDecoder().decode(readme));
 * ```
 *
 * @module
 */

export { DEFAULT_LIMITS, GitterError } from "./src/contract.ts";
export type {
  FileEntry,
  GitterErrorCode,
  Limits,
  ObjectFormat,
  OpenOptions,
  Repository,
  RepositoryFile,
} from "./src/contract.ts";
export { openRepository } from "./src/repository.ts";
