// SPDX-License-Identifier: LGPL-3.0-only
/** Shared types, limits and the one error of the library. */

/** The hash a repository uses for its object ids. Most use `sha1`. */
export type ObjectFormat = "sha1" | "sha256";
/** The four kinds of git objects. */
export type ObjectType = "commit" | "tree" | "blob" | "tag";

/** One git object, unpacked. */
export interface GitObject {
  readonly type: ObjectType;
  readonly data: Uint8Array;
}

/**
 * What went wrong, for programs to act on:
 *
 * - `address`: the address is not a plain http(s) repository address
 * - `redirect`: a redirect that is not allowed, such as to another server
 * - `http`: connection failure, or an HTTP status other than 200
 * - `not-git`: the address answers, but not as a git server
 * - `unsupported`: the server lacks a needed feature or compresses its answers
 * - `refused`: the server declined the request and said why
 * - `commit-unavailable`: the server does not offer the requested commit, or it
 *   is not a full id
 * - `empty`: HEAD names no commit, and no other was asked for
 * - `protocol`: the answer breaks the git protocol
 * - `bad-object`: a pack or an object in it is damaged or malformed
 * - `limit`: one of the {@linkcode Limits} was reached
 * - `unsafe-path`: a link, a submodule, or a name that must not reach a file
 *   system, also in the path you pass
 * - `lfs`: the file is stored with Git LFS, not in the repository
 * - `not-found`: no such file or folder in this commit
 */
export type GitterErrorCode =
  | "address"
  | "redirect"
  | "http"
  | "not-git"
  | "unsupported"
  | "refused"
  | "commit-unavailable"
  | "empty"
  | "protocol"
  | "bad-object"
  | "limit"
  | "unsafe-path"
  | "lfs"
  | "not-found";

/**
 * The one error of this library. Two things are thrown as they are instead:
 * the reason of an aborted signal, and a `RangeError` or `TypeError` for an
 * option that has no valid value.
 */
export class GitterError extends Error {
  /** Always `GitterError`. */
  override readonly name = "GitterError";
  /** The message is for people and may change; the code is for programs. */
  constructor(
    /** What went wrong. */
    readonly code: GitterErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

/**
 * How much one {@linkcode Repository} may use before it gives up with a
 * `limit` error. The defaults are {@linkcode DEFAULT_LIMITS}.
 */
export interface Limits {
  /** Bytes of answers received, for everything one Repository does. */
  readonly downloadBytes: number;
  /**
   * Unpacked bytes, for everything one Repository does, deltas included. Also
   * the most that one call returns.
   */
  readonly unpackedBytes: number;
  /** One capability or reference listing. */
  readonly listingBytes: number;
  /** One unpacked object. */
  readonly objectBytes: number;
  /** Objects received, for everything one Repository does. */
  readonly objects: number;
  /** Deltas applied on top of each other for one object. */
  readonly deltaDepth: number;
  /** Files in one requested folder. */
  readonly files: number;
  /** Files and folders visited while listing one requested folder. */
  readonly entries: number;
  /** Folders inside each other, counted from the repository root. */
  readonly depth: number;
  /** One path from the repository root, in UTF-8 bytes. */
  readonly pathBytes: number;
  /** Redirects followed while opening. */
  readonly redirects: number;
}

/** The limits used for whatever `OpenOptions.limits` does not set. */
export const DEFAULT_LIMITS: Limits = Object.freeze({
  downloadBytes: 16 * 1024 * 1024,
  unpackedBytes: 64 * 1024 * 1024,
  listingBytes: 1024 * 1024,
  objectBytes: 10 * 1024 * 1024,
  objects: 50_000,
  deltaDepth: 50,
  files: 2_000,
  entries: 5_000,
  depth: 10,
  pathBytes: 512,
  redirects: 3,
});

/** Options of {@linkcode openRepository}; all may be left out. */
export interface OpenOptions {
  /** Read this commit instead of the one HEAD names now. A full id. */
  readonly commit?: string;
  /** Changes to {@linkcode DEFAULT_LIMITS}. */
  readonly limits?: Partial<Limits>;
  /**
   * Cancels opening, but no later read: give those a signal of their own.
   * There is no built-in time limit: set one here, with `AbortSignal.timeout`.
   */
  readonly signal?: AbortSignal;
  /** Sent with every request. Default `git/gitter`. */
  readonly userAgent?: string;
}

/** A file in a listed folder. */
export interface FileEntry {
  /** Path below the listed folder, with `/` between names. */
  readonly path: string;
  /** Git's id of the content. */
  readonly id: string;
  /** Whether git marks the file as executable. */
  readonly executable: boolean;
}

/** A file with its content. */
export interface RepositoryFile extends FileEntry {
  /** The bytes as git stores them. Yours to change. */
  readonly data: Uint8Array;
}

/**
 * One commit of a repository. Every read comes from this commit, also when the
 * branch moves meanwhile. Paths have `/` between names and none at either end.
 * All reads share the limits given when opening; each has its own signal.
 */
export interface Repository {
  /** The address after any redirect. */
  readonly url: string;
  /** The full id of the commit. */
  readonly commit: string;
  /** The hash its ids are made with. */
  readonly format: ObjectFormat;
  /** The content of one file. The path starts at the root. */
  readFile(path: string, signal?: AbortSignal): Promise<Uint8Array>;
  /**
   * Every file below the folder, sorted by path. The folder's path starts at
   * the root, which is ""; the paths in the result start at the folder.
   */
  listFolder(path: string, signal?: AbortSignal): Promise<readonly FileEntry[]>;
  /** The same files with their content: all of them, or an error. */
  readFolder(
    path: string,
    signal?: AbortSignal,
  ): Promise<readonly RepositoryFile[]>;
}
