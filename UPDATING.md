# Updating the upstream version

This package installs the official **Bitcoin Cash Node** release binaries in its
`Dockerfile`. "Upstream" here means the BCHN project itself.

## Determining the upstream version

- **Bitcoin Cash Node** ([bitcoin-cash-node on GitLab](https://gitlab.com/bitcoin-cash-node/bitcoin-cash-node)) — check the latest release tag on the [releases page](https://gitlab.com/bitcoin-cash-node/bitcoin-cash-node/-/releases).

  The current pin is `ARG BCHN_VERSION=` in the `Dockerfile`.

## Applying the bump

1. Take the `SHA256SUMS.<version>.asc.<signer>` files from
   [release-sigs](https://gitlab.com/bitcoin-cash-node/announcements/-/tree/master/release-sigs).
   Verify them with the maintainers' keys in a throwaway keyring, and use them only
   when two maintainers signed the same sums. For 29.2.0 these were
   `D465135F97D0047E18E99DC321810A542031C02C` (Calin Culianu) and
   `BA578BC691D53253036D02C8A93E50646A20ED95` (imaginary_username).
2. Set `BCHN_VERSION`, `BCHN_SHA256_X86_64` and `BCHN_SHA256_AARCH64` in the
   `Dockerfile` from the `x86_64-linux-gnu.tar.gz` and `aarch64-linux-gnu.tar.gz` lines.
3. Set the version in `startos/manifest/i18n.ts`.
4. Read the release notes for removed options. BCHN refuses to start with an option
   it does not know in `bitcoin.conf`, so take a removed one out in a migration.
