# Changelog

## 0.1.0 (unreleased)

### Feature

First version. Reads single files and whole folders of one commit of a public
git repository over HTTP, without git and with only network permission. Checks
every object against its id, supports SHA-1 and SHA-256 repositories, and limits
what a server can make it download and unpack.

It was first written as `git_reader` for the globnotes app.
