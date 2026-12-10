# TEST BUILD ONLY - never merge to master.
#
# Bitcoin Cash Node built from source at merge request !2184 (CHIP-2025-03
# Faster Blocks), which chipnet activated on 2026-11-15. No BCHN release has
# it yet, so release 29.2.0 stops at chipnet block 332,811. Master keeps
# building from the signed official release; this branch exists only so a
# test server can follow chipnet until BCHN ships the upgrade.
#
# The source is pinned by commit hash, which fixes its content.
FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0 AS builder

ARG BCHN_REPO=https://gitlab.com/bitcoin-cash-node/bitcoin-cash-node.git
ARG BCHN_COMMIT=0b1be7d9a9def49c799ffb214df68b9a4e0201a5
ARG BUILD_JOBS=10

RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates git build-essential cmake ninja-build python3 \
      libboost-chrono-dev libboost-filesystem-dev libboost-test-dev libboost-thread-dev \
      libevent-dev libminiupnpc-dev libnatpmp-dev libssl-dev libzmq3-dev libgmp-dev zlib1g-dev \
      libdb5.3-dev libdb5.3++-dev pkg-config && \
    rm -rf /var/lib/apt/lists/*

RUN set -eu; \
    git init -q /src; cd /src; \
    git fetch -q --depth 1 "${BCHN_REPO}" "${BCHN_COMMIT}"; \
    git checkout -q FETCH_HEAD; \
    test "$(git rev-parse HEAD)" = "${BCHN_COMMIT}"

RUN set -eu; \
    mkdir /src/build; cd /src/build; \
    cmake -GNinja .. -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=/opt/bchn \
      -DBUILD_BITCOIN_QT=OFF -DBUILD_BITCOIN_SEEDER=OFF -DENABLE_MAN=OFF \
      -DBUILD_BITCOIN_WALLET=ON -DBUILD_BITCOIN_ZMQ=ON; \
    ninja -j"${BUILD_JOBS}" bitcoind bitcoin-cli bitcoin-tx bitcoin-wallet; \
    mkdir -p /opt/bchn/bin; \
    install -m 0755 src/bitcoind src/bitcoin-cli src/bitcoin-tx src/bitcoin-wallet /opt/bchn/bin/; \
    strip /opt/bchn/bin/*; \
    # The runtime stage installs the packages that own each linked library.
    ldd /opt/bchn/bin/* | awk '/=> \//{print $3}' | xargs -n1 basename | sort -u \
      | while read -r lib; do dpkg -S "*/${lib}" | cut -d: -f1; done | sort -u > /opt/bchn/runtime-packages; \
    test -s /opt/bchn/runtime-packages; \
    cat /opt/bchn/runtime-packages

FROM debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0

COPY --from=builder /opt/bchn/runtime-packages /tmp/runtime-packages
# e2fsprogs provides chattr for the nocow oneshot in main.ts.
RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates e2fsprogs $(cat /tmp/runtime-packages) && \
    rm -rf /var/lib/apt/lists/* /tmp/runtime-packages
COPY --from=builder /opt/bchn/bin/ /usr/local/bin/
RUN set -eu; for b in bitcoind bitcoin-cli bitcoin-tx bitcoin-wallet; do \
      ! ldd "/usr/local/bin/${b}" | grep 'not found'; done; \
    bitcoind -version > /tmp/version; head -1 /tmp/version; rm /tmp/version

ENV BITCOIN_DATA=/data
RUN mkdir -p /data
VOLUME /data
EXPOSE 8332 8333
CMD ["bitcoind"]
