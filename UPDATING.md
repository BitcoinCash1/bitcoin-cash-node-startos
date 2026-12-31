# Updating the upstream version

This package installs the official **Bitcoin Cash Node** release binaries in its
`Dockerfile`. "Upstream" here means the BCHN project itself.

## Determining the upstream version

- **Bitcoin Cash Node** ([bitcoin-cash-node on GitLab](https://gitlab.com/bitcoin-cash-node/bitcoin-cash-node)) — check the latest release tag on the [releases page](https://gitlab.com/bitcoin-cash-node/bitcoin-cash-node/-/releases).

  The current pin is `ARG BCHN_VERSION=` in the `Dockerfile`.

## Applying the bump

`scripts/auto-bump.sh v<new version>` does the whole bump (`DRY_RUN=1` commits
locally without pushing). By hand:

1. Fetch the release's `SHA256SUMS.<version>.asc.<signer>` files from
   `https://gitlab.com/bitcoin-cash-node/announcements/-/tree/master/release-sigs/<version>`.
2. Verify them against `scripts/bchn-signing-keys.asc` in a throwaway keyring
   (`GNUPGHOME=$(mktemp -d) gpg --import scripts/bchn-signing-keys.asc`, then
   `gpg --decrypt <file>`); use them only when at least two maintainers signed the same sums.
3. Set `BCHN_VERSION`, `BCHN_SHA256_X86_64` and `BCHN_SHA256_AARCH64` in the
   `Dockerfile` from the `x86_64-linux-gnu.tar.gz` and `aarch64-linux-gnu.tar.gz` lines.
4. Set `version` in `startos/versions/current.ts` to `<new version>:0`, and the
   version in `startos/manifest/i18n.ts`.
5. Read the release notes for removed or renamed options: BCHN refuses to start
   with an unknown option in `bitcoin.conf`, its sections or an included file, so
   add a removed one to `removedOptionKey` in `startos/fileModels/bitcoin.conf.ts`
   (29.2.0 removed `excessiveblocksize`) and call `clearRemovedOptions(effects)`
   in the `up` migration of the new version, which `auto-bump.sh` leaves empty.
