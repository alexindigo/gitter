# gitter

Reads files from a public git repository over HTTP, without git.

Give it a repository address. It finds the current commit, then reads single
files or whole folders of exactly that commit. That is useful for programs that
fetch plugins, templates or configuration, and should not need git or the
permission to run other programs.

- It needs only `--allow-net`, and writes nothing to disk.
- Every read comes from one commit, even if the branch moves in between.
- Every object is checked against its git id.
- Limits stop a server that sends too much.

## Install

```sh
deno add jsr:@alexindigo/gitter
```

This works from the first release on. Version 0.1.0 is not published yet.

## Example

```ts
import { GitterError, openRepository } from "@alexindigo/gitter";

const address = "https://github.com/denoland/std.git";
const signal = AbortSignal.timeout(60_000); // one minute for everything below

try {
  const repository = await openRepository(address, { signal });
  console.log(repository.commit); // keep it to read the same version later

  const readme = await repository.readFile("README.md", signal);
  console.log(new TextDecoder().decode(readme));

  for (const file of await repository.readFolder("fmt", signal)) {
    console.log(file.path, file.data.length);
  }
} catch (error) {
  if (!(error instanceof GitterError)) throw error;
  console.error(error.code, error.message); // such as "not-found"
}
```

```sh
deno run --allow-net=github.com example.ts
```

## API

`openRepository(address, options?)` gives a `Repository`:

| Member                      | Gives                                                          |
| --------------------------- | -------------------------------------------------------------- |
| `readFile(path, signal?)`   | The bytes of one file                                          |
| `listFolder(path, signal?)` | `path`, `id` and `executable` of every file below the folder   |
| `readFolder(path, signal?)` | The same files with their `data`; all of them, or an error     |
| `commit`, `url`, `format`   | The commit id, the address after redirects, `sha1` or `sha256` |

| Option      | Meaning                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------- |
| `commit`    | Read this commit, a full id, instead of the current one                                              |
| `signal`    | Stops opening. Each read takes its own signal                                                        |
| `limits`    | Change some of the [limits](https://github.com/alexindigo/gitter/blob/main/docs/reference.md#limits) |
| `userAgent` | Sent with every request                                                                              |

Paths start at the root of the repository, and `""` is the root folder. Paths
you get back start at the folder you asked for.

The
[reference](https://github.com/alexindigo/gitter/blob/main/docs/reference.md)
lists the error codes, the limits, what is downloaded and the hosts it was
tested with.

## Good to know

- **Always pass a signal.** There is no built-in time limit, so a silent server
  can keep a call waiting forever.
- **A commit id does not prove who published it.** GitHub, for example, also
  serves commits from forks under the address of the original repository. Read
  the
  [security notes](https://github.com/alexindigo/gitter/blob/main/docs/security.md)
  before you accept addresses or commit ids from others.
- **A folder with a link or a submodule in it is refused**, at any depth. The
  root of a repository often has one, so ask for the folder you need.
- **Public repositories only**, over `http:` or `https:`, from servers with git
  protocol 2. GitHub, GitLab, Codeberg, Bitbucket and most other hosts it was
  tried on have it.
- **Deno only.** It is not tested on Node.

It does not read history, find branches or tags by name, or read Git LFS files.
It is not related to the gitter.im chat service.

## License

[LGPL-3.0-only](https://github.com/alexindigo/gitter/blob/main/LICENSE)
