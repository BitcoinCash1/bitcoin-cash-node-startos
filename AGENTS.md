# AGENTS.md

This is a StartOS service-package repository — it builds a `.s9pk` for StartOS.

Develop it inside a StartOS packaging workspace created by `start-cli s9pk init-workspace`,
which provides the packaging guide and agent context one level up. If you're reading this in a
bare clone with no workspace, the full guide is at <https://docs.start9.com/packaging>.

**Start every task at the recipe index** — `../start-technologies/projects/start-sdk/docs/src/recipes.md`
(or <https://docs.start9.com/packaging/recipes.html>). It maps an intent ("prompt the user to create
admin credentials", "expose a web UI") to the constructs, the reference pages, and a named production
package to copy. Find the recipe before you read this package's neighbours: a package you reach by
grepping may be non-conformant, and the recipe outranks it.

Freshly scaffolded? Work the
[New Package Checklist](../start-technologies/projects/start-sdk/docs/src/new-package-checklist.md)
(or <https://docs.start9.com/packaging/new-package-checklist.html>) from top to bottom. It is a
guide page, not a file in this repo — read it, don't copy it in.

Keep `README.md` (technical reference for an AI support or administering agent) and
`instructions.md` (end-user docs) in sync with your changes. This file restates neither:
whoever changes the package has both, so it carries only what they don't — repo mechanics,
a change that looks right and is not, where the next thing gets added, a naming trap, a
build or test invocation particular to this repo.

**Fix a defect you spot rather than reporting it** — you have the package open and the
context to be sure. File **a GitHub issue on this repo** only when the call isn't yours to
make: you can't pin the cause down, two defensible fixes exist, or it's too large to ride on
the work in hand. An open issue is a report, not a queue — implement one when you're asked
to or when it's labelled `Approved`, then close it with `Closes #<n>`.

Don't record work in the repo instead: no `TODO.md`, no `NOTES.md`, no `PLAN.md`. What you
verified, tried, and decided belongs in the commit message and the PR body.

## This repo

- **The package id is `bitcoincashd`, not `bchn` or `bitcoin-cash-node`.** Fulcrum BCH, BCH Explorer and the mining pools depend on it by that id and import `startos/actions/config/autoconfig.ts` and `startos/utils.ts` from `#next` — don't rename or remove an export.
- **Don't "restore" BCHN's default testnet4 ports (28332/28333).** They are this package's ZMQ block and transaction ports, so testnet4 is remapped to 28342/28343.
- **Never export an interface on a ZeroMQ host** (`zmq`, `zmq-tx`, `zmq-dsp-hash`, `zmq-dsp-raw`). Exporting one puts the unauthenticated stream on the LAN by default; dependents resolve them with `getBridgeAddress`, which needs no interface.
- **Keep the Tor flags as they are:** `-listenonion=0`, `-onion` passed unconditionally with the bridge's `9050` fallback, and onion-only mode's `-proxy`, `-dnsseed=0` and `-dns=0` together. README.md says what each one prevents.

## Repository conventions

This repo is the original the Start9-Community copy is imported from. Keep it a
near-replica of that copy: every difference must be one of those listed below.

- **Syncing with Start9-Community:** `git merge` their `master` into ours, never
  rebase or force-push. Take their side for packaging, layout, docs and CI;
  keep only the deliberate differences below.
- **Branches:** `master` is released — every push to it runs Tag and Release,
  including the auto-bump's deploy-key push. The ruleset on `master` rejects a
  `GITHUB_TOKEN` push even with `github-actions[bot]` named on it; only admins
  and deploy keys bypass it.
  `next` is kept on purpose: Start9's Sync Next workflow mirrors `master` into
  it, so do not delete it.
- **Versions:** `<upstream>:<revision>` in `startos/versions/current.ts`; an
  older version keeps its own file in `startos/versions/` only while its
  migration must still run for users coming from below it.
  Never change the upstream part by hand; a new upstream starts at `:0` (the
  auto-bump does this, and first moves a `current.ts` that carries a migration
  into its own version file). The revision is bumped only when the maintainer
  decides — never for alignment, template, docs, CI or archive changes. `ALLOW_DOWNGRADE` stays `false` unless a
  release is known to be reversible.
- **`assets/` vs `archive/`:** `assets/` is packed into the s9pk as a whole, so
  it holds only `.gitkeep` unless the service reads a file at runtime.
  `archive/` holds reference material (`ABOUT.md`, logos, picture variants) and
  is not packed. Never delete anything in `archive/`.
- **What StartOS shows:** name from `title` in `startos/manifest/index.ts`,
  description and About text from `short`/`long` in `startos/manifest/i18n.ts`,
  Instructions tab from `instructions.md` (required), logo from `icon.png`.
- **Commit and PR hygiene:** no session links, `Co-Authored-By` trailers or
  "Generated with" footers in commit messages, PR descriptions or comments.
  The Session Link Guard workflow fails any PR or push that carries one.
  Commits are authored by the maintainer, and all repository text (code
  comments, docs, commit messages, PR text) is written in the maintainer's
  voice, without naming the tools used to produce it.
- **Toolchain:** always follow the latest Start9 tooling — the newest
  `@start9labs/start-sdk` on npm (pinned exactly, with the `overrides` entry),
  the newest `start-cli` release, and the latest `Start9Labs/hello-world-startos`
  template. Its boilerplate files (workflows, `Makefile`, `tsconfig.json`,
  `.gitignore`, `.dockerignore`, `CLAUDE.md`, `startos/index.ts`,
  `startos/sdk.ts`, `startos/i18n/index.ts`, `startos/versions/index.ts`) stay
  byte-identical to it unless a difference is listed below. When the template,
  SDK or CLI moves, update every package. Where the template and the
  Start9-Community copy disagree, the template wins.
- **Deliberate differences from Start9-Community:** newer upstream BCHN, built by the `Dockerfile` from the official release tarballs (sha256 pinned from maintainer-signed `SHA256SUMS`, keys in `scripts/bchn-signing-keys.asc`) because `mainnet/bitcoin-cash-node` is not published for every release; the Software Expiry toggle (`expire`) and the "RPC" check naming an expired release; fixes Start9 lacks (`minrelaytxfee` must be above 0 and is only written when set, the options BCHN removed (ancestor/descendant limits in 23.1.0, `excessiveblocksize` in 29.2.0) are stripped on every config write as well as by the migration, RPC health calls retry; and until Start9-Community carries them, `minrelaytxfee` is written with at most 8 decimals and no exponent, an update repairs a saved fee that BCHN refuses, `blocknotify` is saved in quotes and also passed as an argument, a rebuild switch stays until BCHN can continue without it, peers are also passed as arguments, and wallets on a test network, a section in `bitcoin.conf` wins over the form and no longer causes restarts, and Reindex Chainstate is disabled while pruning); translations in `startos/i18n/` (Spanish, German, Polish and French, as in the hello-world template; Start9-Community's copy has none); `ALLOW_DOWNGRADE` in `current.ts`; `check-upstream.yml` + `scripts/auto-bump.sh` (GitLab releases plus two maintainer signatures; commits the bump to `master` through `scripts/with-deploy-key.sh`, whose push starts Tag and Release); `dependabot.yml`; `session-link-guard.yml`; `rpcShape`/`RpcJson` exported from `startos/fileModels/rpc.json.ts`; `startos/fileModels/README.md`; `archive/`; the matching README/instructions notes.
