# Security

What you should know before you pass in addresses or commit ids from others:

- **A commit id does not prove who published it.** A server may hand out any
  commit it stores, not only those on a branch. GitHub also serves commits from
  forks under the address of the original repository. If an id comes from
  someone you do not trust, check where it came from first.
- **Private network addresses are not blocked.** Check addresses you did not
  choose yourself. `--allow-net=github.com` also limits what can be reached.
- **Only your signal limits time.** It is also the only limit on response
  headers: the byte limits cover the bodies of answers.
- **SHA-1 collisions are not detected.** A matching id means the bytes git
  names, not that the bytes are safe.

## Names that are refused

A requested folder is refused with `unsafe-path` if anything in it, at any
depth, could be dangerous to write to disk or mislead a reader:

- links and submodules. The root folder of a repository often has one; reading
  the folder you need instead of the root avoids that;
- `..`, `.git`, and names that some systems treat as one of them;
- control characters, line breaks, characters that change the direction of text,
  U+F000 to U+F0FF, and any of `/ \ :`;
- names with nothing visible in them, or that end in a dot, a space or an
  invisible character;
- names over 255 bytes, or not in UTF-8;
- two names in one folder that differ only in case, Unicode form or invisible
  characters.

Names elsewhere do not matter, unless one could be taken for a name on the path
you asked for. Your own path follows the same rules, and an empty name in it, as
in `/docs` or `a//b`, is refused too.

Two things are not caught. Names that only Windows cannot store, such as `CON`
or `a?b`, are returned. Letters that look alike, such as a Latin and a Cyrillic
`a`, are not detected.
