<p align="center">
  <img src="icon.png" alt="Bitcoin Cash Node Logo" width="21%">
</p>

# Bitcoin Cash Node on StartOS

> Everything not listed in this document should behave the same as upstream
> Bitcoin Cash Node. If a feature, setting, or behavior is not mentioned here,
> the upstream documentation is accurate and fully applicable — see the
> Documentation section of `instructions.md` for links.

[Bitcoin Cash Node](https://gitlab.com/bitcoin-cash-node/bitcoin-cash-node) (BCHN) is the reference C++ implementation of the Bitcoin Cash protocol — a full node that downloads, verifies, and relays the entire BCH chain. This package runs it on any of six networks, publishes its RPC and ZeroMQ streams for dependent services, and manages RPC credentials as hashed `rpcauth` entries rather than a shared password.

- **Upstream repo:** <https://gitlab.com/bitcoin-cash-node/bitcoin-cash-node>
- **Wrapper repo:** <https://github.com/Start9-Community/bitcoin-cash-node-startos>

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Upstream Updates](#upstream-updates)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

One image, built by the `Dockerfile` from BCHN's official release binaries.

| Property      | Value                                                                          |
| ------------- | ------------------------------------------------------------------------------ |
| Image         | `Dockerfile`: Debian trixie-slim plus the `<version>-<arch>-linux-gnu` tarball |
| Architectures | x86_64, aarch64 (both native)                                                  |
| Command       | `bitcoind`, with the network-dependent settings passed as flags                |

**The binaries are BCHN's own, unmodified.** The image has the same layout as `mainnet/bitcoin-cash-node`, which is not published for every release (29.2.0 has none). The Dockerfile pins each tarball's sha256, taken from a `SHA256SUMS` that two BCHN maintainers signed (see Upstream Updates); a download that does not match fails the build. It adds `e2fsprogs` for the `chattr` the startup oneshot runs.

| Subcontainer | Purpose                                                                       |
| ------------ | ----------------------------------------------------------------------------- |
| `node-sub`   | The `bitcoind` daemon — the one to `attach` to, and where `bitcoin-cli` lives |

**The daemon is given 5 minutes to shut down.** `sigtermTimeout` is set to 300 seconds because BCHN flushes its databases on exit, and killing it mid-flush is how a chainstate gets corrupted. A stop that appears to hang is usually this working correctly.

## Volume and Data Layout

Two volumes: `main` holds the chain and everything else, and `public` holds only what dependent services read.

| Volume   | Mount Point | Purpose                                                    |
| -------- | ----------- | ---------------------------------------------------------- |
| `main`   | `/data`     | Blockchain, chainstate, indexes, config, and package state |
| `public` | —           | `rpc/rpc.json`, for dependents to mount read-only          |

| Path                       | Written by  | Holds                                        |
| -------------------------- | ----------- | -------------------------------------------- |
| `bitcoin.conf`             | The package | Node configuration, including `rpcauth`      |
| `store.json`               | The package | Chain selection, credentials, one-shot flags |
| `blocks/`, `chainstate/`   | BCHN        | The chain and the UTXO set                   |
| `indexes/txindex/`         | BCHN        | The transaction index                        |
| `peers.dat`, `banlist.dat` | BCHN        | Peer and ban state                           |

The volume is marked NoCOW (`chattr +C`) on first start. That matters on btrfs, where copy-on-write plus a blockchain's sequential append pattern fragments the filesystem badly. It is applied best-effort: a filesystem that does not support it logs a warning and start-up continues.

## File Models

Three models. `bitcoin.conf` is upstream's own configuration file; `store.json` is what only StartOS knows; `rpc.json` is what dependents read.

| File           | Format | Modelled                | Written by                        |
| -------------- | ------ | ----------------------- | --------------------------------- |
| `bitcoin.conf` | INI    | Yes — `FileHelper.ini`  | Install, actions, and a migration |
| `store.json`   | JSON   | Yes — `FileHelper.json` | Install, actions, and `main`      |
| `rpc.json`     | JSON   | Yes — `FileHelper.json` | Init, from `store.json`           |

**`bitcoin.conf` is modelled loosely on purpose.** The schema names the keys the package manages, but unknown keys are preserved rather than stripped — so a setting added by hand for something the actions do not cover survives a config action rewriting its neighbours. The keys the package _does_ name are its own, and an action that touches one overwrites it.

INI parsing returns strings, and a duplicated key returns an array. The model coerces both: a numeric field accepts `"450"`, a boolean accepts `"1"`, and where a key legitimately repeats — `rpcauth`, `onlynet`, `externalip`, `addnode` — it is modelled as a list.

**RPC access is `rpcauth`, not a shared password.** Each credential is stored as `username:salt$hmac`, so the password itself is never in the config file and is shown exactly once, when generated. The consequence is that there is no way to recover a lost password — only to generate a replacement for that username, which the action does by removing the old entry first.

**`store.json`** carries the selected network, the initial RPC user and password, the ZeroMQ and index toggles, and any pending reindex request. The package clears only the request whose launch reached the checkpoint. A pending Reindex Blockchain takes precedence over a Reindex Chainstate.

**`rpc/rpc.json`** on the `public` volume is a copy of four `store.json` fields — `network`, `fullySynced`, `rpcUser`, `rpcPassword` — kept current by an init handler that watches `store.json`. Dependents (Fulcrum BCH, BCH Explorer, the mining pools) mount `public`'s `rpc/` read-only to learn the chain and the login, so they never see `main`. The schema is exported as `rpcShape` (type `RpcJson`) from `startos/fileModels/rpc.json.ts`; `network` is one of `mainnet`, `testnet3`, `testnet4`, `scalenet`, `chipnet`, `regtest`.

Five settings in `bitcoin.conf` are asserted by the package and not left to the user: `server`, `listen`, `rpcbind`, `rpcallowip`, and the ZeroMQ publisher addresses. StartOS decides reachability at the network layer, so binding the RPC narrowly inside the container would only prevent the OS from reaching it.

## Dependencies

Tor, and **only when the configuration actually uses it**.

| Configuration                                                                              | Tor dependency              |
| ------------------------------------------------------------------------------------------ | --------------------------- |
| The Peer interface or `externalip` has an `.onion` address, or onion is an allowed network | Tor `>=0.4.9.11:4`, running |
| Neither                                                                                    | Not a dependency at all     |

The dependency follows the networking configuration. The package watches the Tor SOCKS port on the internal bridge and uses port 9050 while Tor is absent. It passes the bridge IP from `getOsIp`, since BCHN refuses a hostname in `-proxy` and `-onion` with `-dns=0`. Only a change in the port restarts BCHN when the Tor binding changes.

An absent Tor proxy does not stop BCHN from starting. BCHN can still connect to clearnet peers if the configuration allows them.

**Inbound onion comes from the Tor service, not from BCHN.** `-listenonion` is force-disabled, because BCHN would try to reach a Tor control port on TCP that the Tor package does not offer — it exposes a Unix socket instead. The onion address is published by attaching Tor to the Peer interface, which is the platform's own mechanism.

**The package passes eligible Peer onion addresses as `-externalip`.** BCHN reads its own addresses at startup, so a change to the generated arguments restarts the node. Manual `externalip` entries remain in `bitcoin.conf`.

**Manual announcement policy takes precedence.** The package leaves announcements to BCHN when Allowed Networks excludes Tor or `bitcoin.conf` uses `noexternalip`, custom listening settings, a network-section `onlynet` override, or options the INI reader cannot resolve (such as `includeconf`). Outside Tor-only mode, an automatic `-externalip` gets `-discover=1` only when BCHN would otherwise use its default clearnet discovery. Explicit `discover`, `proxy`, and `externalip` settings keep BCHN's own discovery behavior.

## Network Access and Interfaces

Two named interfaces, plus four ZeroMQ ports bound without one.

| Interface      | Id     | Type | Mainnet Port | Description                  |
| -------------- | ------ | ---- | ------------ | ---------------------------- |
| RPC Interface  | `rpc`  | api  | 8332         | JSON-RPC over HTTP           |
| Peer Interface | `peer` | p2p  | 8333         | The Bitcoin Cash P2P network |

| Port  | Stream                          | Bound                  |
| ----- | ------------------------------- | ---------------------- |
| 28332 | Raw and hashed **blocks**       | With the ZeroMQ toggle |
| 28333 | Raw and hashed **transactions** | With the ZeroMQ toggle |
| 28334 | Double Spend Proof hashes       | **Always**             |
| 28335 | Double Spend Proof raw          | **Always**             |

**The ZeroMQ ports are bridge-only.** ZeroMQ has no authentication, and the streams include the node's own transactions as it broadcasts them, so each port is bound on its own host (`zmq`, `zmq-tx`, `zmq-dsp-hash`, `zmq-dsp-raw`) with no exported interface. That keeps them on loopback and the LXC bridge — never the LAN, never the internet — and none of them appears on the service page. A dependent on the same server resolves each with `sdk.host.getBridgeAddress({ packageId: 'bitcoincashd', hostId, internalPort })`; an app running off the server cannot subscribe.

**The ZeroMQ ports listen on IPv4 only:** BCHN v29.2.0 never sets `ZMQ_IPV6` (`src/zmq/zmqpublishnotifier.cpp:84-91`), so a `tcp://[::]` bind fails; subscribers use the IPv4 bridge address.

**The DSP streams are always on.** Double Spend Proof is a Bitcoin Cash feature with no equivalent elsewhere, and merchants' point-of-sale software depends on it, so it is not made optional.

**RPC and P2P ports move with the chain:**

| Network  | RPC   | Peer  |
| -------- | ----- | ----- |
| mainnet  | 8332  | 8333  |
| testnet3 | 18332 | 18333 |
| testnet4 | 28342 | 28343 |
| scalenet | 38332 | 38333 |
| chipnet  | 48332 | 48333 |
| regtest  | 18443 | 18444 |

**testnet4 is deliberately remapped.** BCHN's own defaults for it are 28332/28333, which are exactly the ZeroMQ block and transaction ports — so the package overrides them to 28342/28343. Anything documenting BCHN's stock testnet4 ports is describing a configuration this package does not run.

## Installation and First-Run Flow

Install generates a random RPC password, writes the initial `bitcoin.conf`, and sizes the database cache to the machine: 25% of system RAM, capped at 5 GB. There is no task and no wizard; the node starts syncing mainnet immediately.

The defaults are chosen for a node that other services will use: the transaction index on, ZeroMQ on, mempool persistence on. That combination is what Fulcrum BCH, block explorers, and mining pools need, so a fresh install is usable by a dependent without reconfiguration.

Start-up runs a oneshot first to create the data directory and apply the NoCOW attribute, then starts the daemon. Initial sync is the long part, and nothing about it needs attention beyond waiting.

## Actions

Thirteen actions in four groups, plus one hidden.

### Node Info — ungrouped

Reports version, network, connection counts, block height, and sync progress from the running node. Read-only, `only-running`, immediate.

### Network — Configuration

Switches which BCH chain the node runs: mainnet, testnet3, testnet4, scalenet, chipnet, or regtest.

- **What it changes:** `network` in the store, and with it the RPC and P2P ports and the data directory in use.
- **Cost:** restarts, and the newly selected chain syncs from scratch if it has no prior data.
- **Repeat safety:** idempotent. Data for other chains is preserved, not deleted.
- **What to expect:** the interfaces are rebuilt reactively, so the address on the service page changes port when you switch. A `.once()` read here would leave the old chain's ports bound — this is one of the few places in the package where the reactive read is load-bearing rather than convenient.

### Node Settings — Configuration

The transaction index, ZeroMQ, pruning, mempool persistence, and database performance.

- **What it changes:** `bitcoin.conf`.
- **Cost:** a running node restarts when a setting changes. Turning the transaction index on makes that start rebuild it, which takes hours.
- **Repeat safety:** idempotent.
- **The one hard conflict:** pruning and the transaction index are mutually exclusive. Enabling pruning turns the index off, and anything depending on it — Fulcrum, an explorer — stops being able to look up arbitrary transactions.
- **Prune Target is 0 (off), 1 (prune only through the `pruneblockchain` RPC), or a target of at least 550 MiB.** BCHN refuses to start with 2–549, so the package writes any such value as 550. Turning pruning off again on a pruned node makes BCHN refuse to start until **Reindex Blockchain** runs, which downloads the whole chain again.
- **Software Expiry** maps to BCHN's `expire` option; only `expire=0` is ever written. BCHN sets each release to expire at `upgrade2027ActivationTime` (15 May 2027 on mainnet and the other test networks, 15 November 2026 on chipnet). From 30 days before, it logs a warning every hour; once expired it answers every RPC call with "RPC is disabled", so every dependent stops working. The "RPC" health check reports this case by name. Turning expiry off brings the RPC back and nothing else: a release without the upgrade's rules stays on the pre-upgrade chain. On chipnet that is real today — the 2027 upgrade (CHIP-2025-03 Faster Blocks, BCHN MR !2184, unreleased) activated on 15 November 2026, and 29.2.0 stops at block 332,811 (`0000000009b26b3d…`), rejecting the next headers with `bad-diffbits`, while the chain is past 368,000.
- **The form's quoted Block Notify Script is also passed as an argument.** BCHN does not undo the INI quotes when it reads `bitcoin.conf`. Unquoted commands retain BCHN's native shell syntax.
- **Peers are also passed as arguments, and so are wallets on a test network.** On every network but mainnet, BCHN refuses to start with an `addnode` or `wallet` that is only at the top of `bitcoin.conf`, where the form puts it. On mainnet it refuses a wallet it gets twice, but an IPv6 peer needs the argument there too: the INI library writes it in quotes, which BCHN does not undo. `wallet.dat` is passed as the default wallet: as a name, BCHN would make a folder of it where the default wallet belongs.
- **A value in a test network's own section of `bitcoin.conf`, such as `[chip]`, wins over the form.** For `blocknotify` this also holds for `[main]` on mainnet. The package does not mirror negated options or infer precedence through an `includeconf` or an unrecognized section header like `[chip] # mine`. In those cases BCHN reads the options from the file. Keep the header alone on its line before saving the form; the INI writer can change unrecognized headers and add quotes to IPv6 peers and commands in sections.
- **Only plain wallet names without a custom `walletdir` are passed to a test network.** For paths, a custom `walletdir`, or included files, set up the wallets in the network's own configuration. BCHN refuses a default-section wallet on a test network when there is no override.
- **Turning ZeroMQ off disables forwarding on ports 28332 and 28333.** Their allocated bridge addresses remain, but connections to them fail.

### RPC & Peers Settings — Configuration

Connection limits, allowed networks, external addresses, and added nodes.

- **What it changes:** `bitcoin.conf`, and through it the Tor dependency: an `.onion` external address or onion among the allowed networks, which is the default, makes Tor required.
- **Restricting to onion alone changes more than routing.** The package then also routes _everything_ through SOCKS and disables DNS seeding and DNS resolution, so a clearnet seed lookup cannot leak the node's address. That is why onion-only is a meaningfully different mode rather than a filter.

### Mempool & Block Policy — Configuration

Mempool size and expiry, and relay fee. Writes `bitcoin.conf`; a running node restarts when a setting changes. The relay fee must be above 0: BCHN refuses to start with `minrelaytxfee=0`, so a 0 saved by an older release reads as unset. It also refuses exponents and more than 8 decimals, so the fee is rounded to 8 decimals and written out in full (`0.00000050`, not `5e-7`). Options BCHN removed are not offered — the ancestor/descendant limits (23.1.0) and `excessiveblocksize` (29.2.0) — and BCHN refuses to start with any of them set, so the package removes them from `bitcoin.conf` and its direct includes in the data volume on install and upgrade. An upgrade does not rewrite other settings for this. Saving a form drops them from `bitcoin.conf`. An update repairs a relay fee at the top of the file in place, and rewrites the file only for a prune target from 2 to 549.

### Credentials — three actions

**View RPC Credentials** shows the initial credential. **Generate RPC Credentials** creates a new `rpcauth` entry for a named user. **Delete RPC Users** removes entries.

- **A generated password is shown once and cannot be recovered.** Only the salted hash is stored. Re-generating for the same username replaces its entry, which invalidates the old password.
- **Deletion restarts a running node**, because BCHN reads the entries only at start.
- All three are available at any status.

### Maintenance — five actions

| Action                   | Availability   | What it does                                                  |
| ------------------------ | -------------- | ------------------------------------------------------------- |
| Reindex Blockchain       | any            | Restarts, then re-verifies every block from genesis           |
| Reindex Chainstate       | any            | Rebuilds the UTXO set from existing blocks; not when pruning  |
| Delete Peer List         | `only-stopped` | Removes the selected network's cached peer list (`peers.dat`) |
| Delete Transaction Index | `only-stopped` | Removes the selected network's transaction index              |
| Delete Test Network Data | `only-stopped` | Deletes blocks, chainstate, and indexes, not wallets          |

- **Reindex Blockchain is the expensive one** — hours to days. Reach for Reindex Chainstate first: it rebuilds only the UTXO set from blocks already on disk and is far quicker. It is disabled while a Prune Target is set, because BCHN needs every block for it. Both set a one-shot flag and restart.
- **A full reindex retries until BCHN has a saved block index.** BCHN can mark an interrupted scan as finished on shutdown. The package keeps `-reindex` until `getmempoolinfo` reports that BCHN has finished importing and connecting the imported chain, then flushes the index with `gettxoutsetinfo`. A stop or crash before this checkpoint retries the full rebuild; a restart after it does not. `-reindex-chainstate` is removed once the RPC answers. Changing networks cancels the old network's pending request.
- **After a crash, Reindex Chainstate continues from the last save.** While BCHN connects the blocks it has, it saves the coins only when their cache (`dbcache`) is full, so the progress can fall back a long way.
- **Once a release has expired, a pending request stays set.** BCHN then refuses every RPC call except `stop`. The package cannot see how far a rebuild is, so every launch starts it over until Software Expiry is turned off or the network is changed.
- **Delete Transaction Index** is the targeted fix for a corrupted index. With the index still enabled, the next start rebuilds it, which takes hours but does not touch the chain.
- **Delete Peer List** requires the service to be stopped. The node must rediscover peers after it starts.

### Auto-Configure — hidden

**Not user-facing.** It exists so a dependent package can raise a task that sets exactly the BCHN settings it needs, with those fields pre-filled and locked. A user encounters it as a task on this service's page, raised by another service — never as something to go and run.

## Tasks

None. This package raises no tasks, so the service is never held on a prompt and its ordinary controls are always available.

## Health Checks

Five checks. Two probe the node, and three report state that would otherwise be invisible.

| Check              | Displayed as       | Method                                                            |
| ------------------ | ------------------ | ----------------------------------------------------------------- |
| `primary`          | "RPC"              | `getrpcinfo` succeeds; fails by name when the release has expired |
| `sync-progress`    | "Blockchain Sync"  | `getblockchaininfo`                                               |
| `peer-connections` | "Peer Connections" | `getpeerinfo`, counting inbound and outbound                      |
| `tor`              | "Tor"              | Tor's live package status plus the config                         |
| `clearnet`         | "Clearnet"         | Allowed networks plus advertised addresses                        |

**Sync is not reported from `initialblockdownload` alone.** A node at the tip — and regtest permanently — can report that flag true while verification progress is already complete, which would display a nonsensical "Syncing 100%". The check requires both the flag _and_ progress genuinely below completion before it says syncing.

The sync and peer checks poll every 30 seconds normally and every 5 while starting or failing, so a node coming up reports progress quickly and a settled node costs little.

**"Peer Connections" reports `loading`, not failure, below three peers.** A node that has just started legitimately has none, and being briefly under-connected is not a fault.

**"Tor" reports how an onion address is configured for announcement**, not whether peers can reach it. It distinguishes an automatic Peer interface announcement from an onion `externalip` in `bitcoin.conf`. It also reports whether the Tor package is installed and running. **"Clearnet"** looks for a non-onion `externalip` in `bitcoin.conf`. Either reports itself excluded when Allowed Networks rules it out.

## Backups and Restore

The `main` volume is copied with these paths left out at the root of each network's data directory:

| Excluded                             | Contents                               |
| ------------------------------------ | -------------------------------------- |
| `blocks/`, `chainstate/`, `indexes/` | Downloaded or derived chain data       |
| `peers.dat`, `banlist.dat`           | Peer addresses and bans                |
| `fee_estimates.dat`, `mempool.dat`   | Fee estimates and pending transactions |
| `debug.log`                          | Log output                             |

Mainnet uses the volume root; the other networks use `testnet3/`, `testnet4/`, `scalenet/`, `chipnet/`, and `regtest/`. The exclusions match those exact paths, not names inside wallet directories. The backup keeps `wallet.dat` and named wallets, along with `bitcoin.conf` and `store.json`.

The `public` volume is not backed up: it is rewritten from `store.json` on every init, restore included.

**A restored node re-syncs from scratch.** That is the deliberate trade — a backup measured in kilobytes rather than hundreds of gigabytes, at the cost of a full initial sync afterwards. Anything depending on this node's RPC is unusable until that completes, and if the transaction index is on it must rebuild as well. The stored sync status is cleared on restore, so dependent services see the node as unsynced until it has caught up.

The `rpcauth` entries surviving is what stops a restore from breaking every dependent service and external wallet.

## Limitations and Differences

1. **Blockchain data is not backed up**, by design.
2. **A generated RPC password cannot be recovered** — only the hash is stored. Generate a replacement instead.
3. **Pruning and the transaction index are mutually exclusive**, and enabling pruning breaks anything that indexes this node.
4. **testnet4 does not use BCHN's default ports**, because they collide with the ZeroMQ ports; they are remapped.
5. **No ZeroMQ port is reachable from off the server.** All four are bridge-only, for dependents on the same StartOS server.
6. **Inbound onion is published by the Tor service**, not by BCHN — `-listenonion` is disabled because the Tor package offers no TCP control port.
7. **RPC is bound to all interfaces inside the container** and allows any source. Reachability is StartOS's decision, not the daemon's.

---

## Upstream Updates

`check-upstream.yml` looks for a new Bitcoin Cash Node release on GitLab daily. `scripts/auto-bump.sh` then needs the release's signed checksums from `gitlab.com/bitcoin-cash-node/announcements` (`release-sigs/<version>/SHA256SUMS.<version>.asc.<signer>`): it verifies every signature against `scripts/bchn-signing-keys.asc` (BCHN's `contrib/gitian-signing/pubkeys.txt`) and goes on only when at least two maintainers signed the same x86_64 and aarch64 checksums. Until then the run does nothing. It sets `startos/versions/current.ts` to `<upstream>:0`, resets `ALLOW_DOWNGRADE` to `false`, writes the version and both checksums into the `Dockerfile` and the version into the store description, and commits the bump to `master`. The push goes through `scripts/with-deploy-key.sh` with the write deploy key in the `AUTO_BUMP_DEPLOY_KEY` secret, because the branch ruleset rejects a `GITHUB_TOKEN` push; that push starts Tag and Release, which builds and publishes the new version. If `current.ts` carries a migration, the script first moves that version into its own file in `startos/versions/` and registers it, so the migration still runs for users coming from below it. Package-only fixes bump the revision after the colon by hand.

---

## Quick Reference for AI Consumers

```yaml
package_id: bitcoincashd # note: the title is "Bitcoin Cash Node (BCHN)"
image: Dockerfile # official BCHN release tarball, sha256 pinned from maintainer-signed SHA256SUMS
architectures:
  - x86_64
  - aarch64
subcontainers:
  - node-sub
volumes:
  main: /data
  public: rpc/rpc.json for dependents; not backed up
file_models:
  - bitcoin.conf
  - store.json
  - rpc.json
startos_managed_env_vars: [] # settings are passed as bitcoind flags
dependencies:
  - tor # required when the Peer interface or externalip has an .onion, or onion is an allowed network (the default)
interfaces:
  rpc: { type: api, port: 8332 }
  peer: { type: p2p, port: 8333 }
  # zmq, zmq-tx, zmq-dsp-hash, zmq-dsp-raw: no interface; 28332-28335 bridge-only (28332/28333 only when ZeroMQ is enabled)
actions:
  - runtime-info
  - network-config
  - other-config
  - peers-config
  - mempool-config
  - view-credentials
  - generate-rpc-user
  - delete-rpc-user
  - reindex-blockchain
  - reindex-chainstate
  - delete-peers
  - delete-tx-index
  - delete-test-network-data
  - autoconfig # hidden; called by dependent packages
tasks: []
health_checks:
  - primary # displayed "RPC"
  - sync-progress # displayed "Blockchain Sync"
  - peer-connections # displayed "Peer Connections"
  - tor # displayed "Tor"
  - clearnet # displayed "Clearnet"
```
