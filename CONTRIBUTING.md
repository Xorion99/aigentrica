# Contributing to AIgentrica

Thank you for wanting to help. This page says what you can propose, how to try a change and what happens after you send it. One person maintains AIgentrica, so an answer can take a while.

**Found a security problem?** Do not open an issue: report it in private, as [SECURITY.md](SECURITY.md) says.

## What you can do

| You want to | How |
|---|---|
| Report a problem | [Open an issue](https://github.com/flgisimone/aigentrica/issues/new/choose) with what you did, what you expected, what happened, your system and the output of `aigentrica-mcp doctor`. Take out names, paths and data you do not want to make public |
| Fix a mistake in a text, a link or a small bug | Open a pull request directly |
| Correct an agent: a wrong rule, an outdated standard | Open a pull request on its file in `agents/`, with the source you checked and the date |
| Add a feature, an agent, a department or a dependency | Open an issue first and wait for an answer, so you do not write something that will not be merged |
| Show a project made with AIgentrica | Use the [«Show your project»](https://github.com/flgisimone/aigentrica/issues/new?template=project.yml) form |

You can write issues in English or Italian.

## Set up

You need Git and the Node version in [`.nvmrc`](.nvmrc). Fork the repository, then:

```sh
git clone https://github.com/<your-name>/aigentrica.git
cd aigentrica
git switch develop
npm ci
npm run verify
```

`npm run verify` builds the panel and runs the type check, the linter and all the tests. While you work, run one test file at a time:

```sh
node --test packages/mcp/src/check.test.ts
```

To try your copy of the server without installing it, run its commands from the repository root:

```sh
node packages/mcp/src/server.ts list AISA
```

To use it in Claude Code, see [From a clone](guides/en/reference/installation.md#from-a-clone).

## Where things are

| Folder | What it holds |
|---|---|
| `agents/` | the instructions of every agent, in English and Italian. The server and the website read them from here |
| `packages/catalog/` | reads `agents/` and gives departments, agents and code names |
| `packages/mcp/` | the MCP server, its commands and the npm package |
| `packages/panel/` | the local panel |
| `guides/` | the documentation, in English and Italian |
| `learn/` | the lessons and the glossary |
| `starter/` | the files that `aigentrica-mcp init` copies into a new project |
| `examples/` | the test cases used to measure the agents |
| `installer/`, `scripts/` | the installer, and what builds and checks a release |

`packages/mcp/` may also hold copies of `agents/`, `guides/`, `learn/`, `starter/` and `examples/`, made when the package is built. Always change the ones at the root.

## Rules for a change

- **One topic per pull request**, as small as it can be. No unrelated clean-up.
- **English** for code, comments, tests and commit messages. Texts for users exist in English and Italian: change both. If you do not write one of the two, say so in the pull request.
- **A test for new behaviour**, and one for every bug you fix.
- **No new dependency** without an issue that agrees on it.
- **Only true statements.** No invented customers, results or reviews; no personal data, tokens or keys, not even in tests.
- **For an agent's file**, keep the title, the number and the headings: the catalog reads them and stops if they are missing. Library cards follow [LIBRARY.md](LIBRARY.md).
- **README.** `README.md` and `packages/mcp/README.md` are the same text, and so are the two Italian ones: change them together.

You can use AI tools, AIgentrica included. You remain responsible for what you send: read it and try it first.

The code rules are in [CONVENTIONS.md](CONVENTIONS.md). That file and [AGENTS.md](AGENTS.md) also describe how the maintainer works, with plans and a website kept in private repositories: you do not need them to contribute.

## Send it

1. Start your branch from `develop` and open the pull request towards `develop`, not `main`.
2. Fill in the template: what changes, why and how you checked it.
3. GitHub runs `npm run verify` on Linux and Windows. On a first contribution the maintainer may have to start it.
4. The maintainer reviews it and can ask for changes. The decision to merge is always the maintainer's.
5. A merged change reaches npm with the next release, and the [CHANGELOG](packages/mcp/CHANGELOG.md) describes it.

By contributing, you agree that your work is released under the [MIT license](LICENSE) of the project.
