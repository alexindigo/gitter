# Reference

Details behind the [overview of the API](../README.md#api). See also
[Security](security.md).

## Reading the same version later

Keep `repository.commit` and pass it back as `commit`:

```ts
import { openRepository } from "@alexindigo/gitter";

const address = "https://github.com/denoland/std.git";
const signal = AbortSignal.timeout(60_000);

const latest = await openRepository(address, { signal });
const saved = latest.commit;

// Later, perhaps in another process:
const same = await openRepository(address, { commit: saved, signal });
for (const file of await same.listFolder("fmt", signal)) {
  console.log(file.id, file.path);
}
```

`commit` must be a full id, in lowercase. A server may stop offering an old
commit; you then get the error `commit-unavailable`.

## Paths and content

Paths you pass start at the root of the repository and use `/`, with no slash at
the start or end. `""` is the root folder. Paths you get back start at the
folder you asked for, and are sorted.

You get the bytes git stores. `.gitattributes` has no effect, so line endings
are not converted.

## What is downloaded

If the server supports partial fetch, only the folder listings and files you ask
for are downloaded. Otherwise opening downloads every file of the commit, within
the limits. Only that one commit is asked for, never the history.

One exception: gerrit.googlesource.com sends the listings of all folders below
the one that is needed, so a large repository there can reach the `objects`
limit.

A `Repository` keeps what it downloaded in memory and does not download it
again. It downloads one thing at a time, so a call that waits for a silent
server also holds up later calls that need a download. Those can still be
stopped by their own signals.

## Errors

When a repository cannot be read, you get a `GitterError` with a `code`:

```ts
import { GitterError, openRepository } from "@alexindigo/gitter";

const signal = AbortSignal.timeout(60_000);
try {
  const repository = await openRepository(
    "https://github.com/denoland/std.git",
    { signal },
  );
  await repository.readFile("no-such-file", signal);
} catch (error) {
  if (!(error instanceof GitterError)) throw error;
  console.error(error.code, error.message); // not-found "no-such-file" does not exist.
}
```

| Code                 | Meaning                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------- |
| `address`            | Not a plain `http:` or `https:` address (no user, password, query or fragment)                          |
| `redirect`           | A redirect to another server, from https to http, too many, or after the first request                  |
| `http`               | Connection failure, or an HTTP status other than 200                                                    |
| `not-git`            | The address answers, but not as a git server. Static hosting gives this too                             |
| `unsupported`        | The server lacks a needed feature or compresses its answers                                             |
| `refused`            | The server declined and said why                                                                        |
| `commit-unavailable` | The server does not offer the requested commit, or `commit` is not a full id                            |
| `empty`              | HEAD names no commit, and `commit` was not given                                                        |
| `protocol`           | The answer breaks the git protocol                                                                      |
| `bad-object`         | Damaged or malformed data                                                                               |
| `limit`              | One of the limits was reached                                                                           |
| `unsafe-path`        | A link, a submodule, or a [name that is refused](security.md#names-that-are-refused), also in your path |
| `lfs`                | The file is stored with Git LFS. `readFolder` gives this when any file in the folder is                 |
| `not-found`          | No such file or folder in this commit                                                                   |

A missing or private repository gives `http`. So does a missing `--allow-net`
permission: look at `error.cause`.

An abort rejects with the signal's own reason, not with a `GitterError`.

Two mistakes in the options have ordinary errors: a limit that is not a number,
or is below zero, gives a `RangeError`, and a user agent that HTTP does not
allow gives a `TypeError`.

## Limits

These are the defaults, exported as `DEFAULT_LIMITS`. Change only those you
need, for example `{ limits: { downloadBytes: 64 * 1024 * 1024 } }`.

| Limit           | Default | Applies to                                                     |
| --------------- | ------- | -------------------------------------------------------------- |
| `downloadBytes` | 16 MiB  | All answers to one `Repository`                                |
| `unpackedBytes` | 64 MiB  | Everything one `Repository` unpacks, and what one call returns |
| `objects`       | 50,000  | Git objects received by one `Repository`                       |
| `objectBytes`   | 10 MiB  | One unpacked object, such as a file                            |
| `listingBytes`  | 1 MiB   | The server's list of features or references                    |
| `deltaDepth`    | 50      | Deltas on top of each other                                    |
| `files`         | 2,000   | Files in one requested folder                                  |
| `entries`       | 5,000   | Files and folders visited for one folder                       |
| `depth`         | 10      | Nested folders, counted from the root                          |
| `pathBytes`     | 512     | One path from the root, in UTF-8                               |
| `redirects`     | 3       | Redirects of the first request                                 |

The first three are for the whole life of a `Repository`, and failed downloads
count as well. Open a new one for a fresh budget.

If opening a large repository gives `limit`, the server probably does not
support partial fetch, and the whole commit is over the limits.

## Tested hosts

Files read from these hosts in December 2026 were the same as those real git
gives:

- With partial fetch: github.com, gitlab.com, codeberg.org, bitbucket.org,
  gitea.com, opendev.org, gitlab.freedesktop.org, huggingface.co, gitee.com,
  code.onedev.io, knot1.tangled.sh, gerrit.googlesource.com.
- Without it, so the whole commit is downloaded: git.sr.ht, git.kernel.org,
  git.zx2c4.com, https.git.savannah.gnu.org, git.suckless.org,
  git.launchpad.net, gerrit.wikimedia.org.

SHA-256 repositories were read on GitHub, GitLab and Codeberg.

These did not work: dev.azure.com, repo.or.cz and src.fedoraproject.org did not
offer git protocol 2, and the repository tried on pagure.io was static hosting.
tangled.org redirects to another server, which is refused; use the address it
redirects to.

Some hosts are slow to answer, such as git.zx2c4.com. A short time limit can
fail there.

## What it does not do

- Write to disk, or push.
- Read history, or find branches and tags by name.
- Read private repositories. It never sends credentials.
- Use `ssh:` or `git:` addresses, git protocol 0 or 1, or static ("dumb")
  hosting.
- Read submodules or Git LFS content, or follow links.
- Run on Node. Protection against compressed answers depends on how `fetch`
  treats the `accept-encoding` header, and that is tested on Deno only (2.9.6).

## Development

`deno task check` checks format, lint and types, runs the tests and does a dry
run of publishing. Some tests compare the results with real git, so git must be
installed.

`.devcontainer/run.sh` runs the same check in a container that has the right
Deno and git. It needs rootless Podman. Give it a command to run something else.
