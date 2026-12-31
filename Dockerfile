# Bitcoin Cash Node from the official release binaries.
#
# Same layout as the mainnet/bitcoin-cash-node image (Debian trixie-slim plus
# the release tarball), built here because that image is not published for
# every release. The tarball checksums are pinned from SHA256SUMS.<version>.asc,
# which scripts/auto-bump.sh accepts only when two BCHN maintainers' signatures
# verify against scripts/bchn-signing-keys.asc.
# Migrations use bash, xargs, realpath and base64 in this image to resolve includeconf paths.
FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0

ARG BCHN_VERSION=29.2.0
ARG BCHN_SHA256_X86_64=23bbe9ff749136a9b832a2a59023ce76a5391322c1ea2f4f24b5b91f035081bc
ARG BCHN_SHA256_AARCH64=27e177e5a07dc78c2c0d18798ea2e3925111955509ecdc476e828e7ce8f46383
# Redeclared without a default on purpose: a default would shadow the value
# buildx injects for each target.
ARG TARGETARCH

# e2fsprogs provides chattr for the nocow oneshot in main.ts; libatomic1 is
# the one shared library the release binaries need beyond the slim base.
RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates curl e2fsprogs libatomic1 && \
    rm -rf /var/lib/apt/lists/*

RUN set -eu; \
    case "${TARGETARCH}" in \
      amd64) arch=x86_64; sha="${BCHN_SHA256_X86_64}" ;; \
      arm64) arch=aarch64; sha="${BCHN_SHA256_AARCH64}" ;; \
      *) echo "BCHN publishes no linux binary for ${TARGETARCH}" >&2; exit 1 ;; \
    esac; \
    name="bitcoin-cash-node-${BCHN_VERSION}-${arch}-linux-gnu.tar.gz"; \
    curl -fL --retry 6 --retry-delay 5 --retry-all-errors -o "/tmp/${name}" \
      "https://github.com/bitcoin-cash-node/bitcoin-cash-node/releases/download/v${BCHN_VERSION}/${name}"; \
    echo "${sha}  /tmp/${name}" | sha256sum -c -; \
    tar -xzf "/tmp/${name}" -C /tmp; \
    install -m 0755 \
      "/tmp/bitcoin-cash-node-${BCHN_VERSION}/bin/bitcoind" \
      "/tmp/bitcoin-cash-node-${BCHN_VERSION}/bin/bitcoin-cli" \
      "/tmp/bitcoin-cash-node-${BCHN_VERSION}/bin/bitcoin-tx" \
      "/tmp/bitcoin-cash-node-${BCHN_VERSION}/bin/bitcoin-wallet" \
      /usr/local/bin/; \
    rm -rf /tmp/*; \
    bitcoind -version

ENV BITCOIN_DATA=/data
RUN mkdir -p /data
VOLUME /data
EXPOSE 8332 8333
CMD ["bitcoind"]
