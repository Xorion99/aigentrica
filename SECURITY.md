# Security

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's private vulnerability reporting on this repository (Security › Report a vulnerability). Describe the problem and how to reproduce it; do not include credentials or personal data.

## Supported versions

Only the latest version of `@aigentrica/mcp` on npm gets security fixes. A fix comes out as a new version; older versions are not patched.

## What AIgentrica can reach

- **The server** is a program on your computer that your client starts and talks to over stdio. It opens no port to the network, calls no models and uses no API keys. Your client sends what the model reads to the model provider.
- **What leaves your computer** is listed command by command in [What stays on your computer](packages/mcp/README.md#what-stays-on-your-computer): mainly the version check and updates (npm and Sigstore), and GitHub for a project you connect. There is no telemetry.
- **The panel** listens only on `127.0.0.1`. It needs a secret that becomes an `HttpOnly`, `SameSite=Strict` cookie, checks the `Host` of every request, and accepts writes only as JSON from its own origin. Its own pages load nothing from other sites. Two sandboxed frames can: the preview of a design screen, which may load Tailwind's CDN and Google Fonts, and your project's app in the Dev Room, served from localhost, which loads whatever it asks for. Connect only apps whose code you trust.
- **The terminal in the panel** (macOS and Windows) is your own shell, with your permissions. The first terminal in a browser, after each start of the panel, asks for a 6-digit code shown only in a system window.
- **GitHub tokens** are stored only in the system keychain (macOS and Linux), never in a file or an environment variable. On Windows they are not stored.

## What `init` writes

`init` writes the files of the [new project](packages/mcp/README.md#new-project) in the folder you choose and adds the project to the registry in `~/.aigentrica/`. Outside a git repository it also makes the first commit. In a new project, if even one of its files already exists, it writes nothing. By default `.claude/settings.json` holds the hooks, the confirmation rules and rules that deny Claude Code access to `~/.aigentrica/` and to the keychain commands. Those rules match commands and file tools: a script can get around them. `--no-confirm` leaves out both the confirmation and the deny rules.

## What blocks and what advises

Most controls are advice to the model or prompts of your client, not a security boundary: see [What blocks and what advises](packages/mcp/README.md#what-blocks-and-what-advises). In Codex, confirmations and the Stop hook are advisory: see the [Codex guide](learn/codex.md).

## Out of scope

- What the model writes, decides or runs, and prompt injection in the files it reads, unless AIgentrica's code lets it pass one of the limits above.
- Vulnerabilities of your client, the model provider, GitHub, npm or [tokensave](packages/mcp/README.md#tokensave): report them to their authors.
- An attacker who already runs programs as your user on your computer. Commands run by the model fall under the first point instead.
- Settings you change yourself, such as removing the confirmation rules.

## Automatic updates and what they trust

Since 2.13.0 `install` registers a small launcher in `~/.aigentrica/launcher` that updates AIgentrica by itself. Every 6 hours it asks `registry.npmjs.org` for the latest `@aigentrica/mcp`, waits at least 24 hours after publication, and installs a version only if:

- the registry signatures and the npm provenance verify (`npm audit signatures`, with Sigstore);
- the provenance names this repository, `.github/workflows/release.yml` and the tag `v<version>`, and its subject is the tarball's `integrity`;
- the version is newer than the one in use (no downgrade, no prerelease, no deprecated version);
- the dependencies are the ones bundled in the published tarball.

The verification needs npm 11.12 or later (Node 24.15 or later). With an older npm, such as the one of Node 22, nothing is downloaded automatically: `install` registers the version it was run from and you update by hand.

A version that fails any check is never run and is recorded as refused. A version that does not start, or stops within 60 seconds, is replaced by the previous one; one that only goes over the start time is tried again and refused at the third time. `aigentrica-mcp doctor` shows the version in use with the commit and the Rekor `logIndex` of its provenance, the last error and the refused versions; the same data is in `~/.aigentrica/update.json` and `~/.aigentrica/launcher.log`.

To stop automatic updates: `"autoUpdate": false` in `~/.aigentrica/config.json`, or `aigentrica-mcp install --no-auto-update`. The notice of a new version stays.

## Incident response: a bad version was published

A version with a valid provenance can still be bad (for example after a compromised GitHub account or workflow). The launcher never goes back to an older version, so the way out is forward. The maintainer:

1. **Stops the spread.** Deprecate the bad version: launchers that have not installed it yet skip it, and the ones that run it report «deprecated on the registry» as their last error in `doctor`:
   `npm deprecate @aigentrica/mcp@<bad> "Security issue, do not use: see https://github.com/flgisimone/aigentrica/security/advisories"`
2. **Finds the cause.** From the provenance of the bad version (commit, workflow run, Rekor `logIndex`, shown by `npm view @aigentrica/mcp@<bad> dist.attestations` and by `doctor`), find the commit and the run that built it. Revoke what was misused (GitHub sessions and tokens, npm sessions; the package has no publish token), and check the branch protection, the tag rules and the `npm` environment of the release workflow.
3. **Releases a clean, higher version at once.** Revert or fix on `develop`, merge into `main`, tag `v<bad+1>` and publish through `release.yml` as usual. Launchers move to it at their next check (within 6 hours plus the 24-hour wait; `aigentrica-mcp update` from the panel's «Update now» skips the wait, never the checks).
4. **Tells the users.** Publish a GitHub security advisory and a CHANGELOG entry with the affected versions, what the bad version could do, and what to run:
   - to stop updates until the clean version is out: set `"autoUpdate": false` in `~/.aigentrica/config.json`;
   - to see which version ran and when: `aigentrica-mcp doctor`, `~/.aigentrica/update.json` and `~/.aigentrica/launcher.log`;
   - to remove the bad version by hand after the clean one is in use: delete `~/.aigentrica/versions/<bad>`.
5. **Unpublish only within npm's rules.** `npm unpublish @aigentrica/mcp@<bad>` is possible only within npm's time limits and policy; deprecation (step 1) is what launchers read.
