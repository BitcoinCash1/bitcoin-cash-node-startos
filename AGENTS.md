# AGENTS.md

This is a StartOS service-package repository — it builds a `.s9pk` for StartOS.

Develop it inside a StartOS packaging workspace created by `start-cli s9pk init-workspace`,
which provides the packaging guide and agent context one level up. If you're reading this in a
bare clone with no workspace, the full guide is at <https://docs.start9.com/packaging>.

## This repo

- **The package id is `bitcoincashd`, not `bchn` or `bitcoin-cash-node`.** Fulcrum BCH, BCH Explorer and the mining pools depend on it by that id and import `startos/actions/config/autoconfig.ts` and `startos/utils.ts` from `#next` — don't rename or remove an export.
- **Keep the Tor flags as they are:** `-listenonion=0`, `-onion` passed unconditionally with the bridge's `9050` fallback, and onion-only mode's `-proxy`, `-dnsseed=0` and `-dns=0` together. README.md says what each one prevents.
