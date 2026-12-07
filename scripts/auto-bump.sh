#!/usr/bin/env bash
# Bump the package to a new upstream Bitcoin Cash Node release, commit it to
# master and release it.
#
#   scripts/auto-bump.sh <upstream-tag>      e.g. scripts/auto-bump.sh v29.2.0
#
# Sets startos/versions/current.ts to `<upstream>:0` (a new upstream always
# starts at package revision 0), resets ALLOW_DOWNGRADE to false, moves a
# current version that carries a migration into its own file in
# startos/versions/ (registered in index.ts), updates the
# image tag in the manifest and the version in the store description, then
# commits the bump to master; Check Upstream then dispatches Tag and Release.
#
# DRY_RUN=1 edits and commits locally but skips the push.
set -euo pipefail

TAG="${1:-}"
if [ -z "$TAG" ]; then
  echo "Usage: $0 <upstream-tag>" >&2
  exit 1
fi
UPSTREAM="${TAG#v}"
CURRENT_FILE=startos/versions/current.ts
INDEX_FILE=startos/versions/index.ts
MANIFEST=startos/manifest/index.ts
DESCRIPTION=startos/manifest/i18n.ts

CURRENT_VERSION=$(sed -nE "s/^[[:space:]]*version:[[:space:]]*'([^']+)'.*/\1/p" "$CURRENT_FILE" | head -1)
CURRENT_UPSTREAM="${CURRENT_VERSION%%:*}"
if [ "$CURRENT_UPSTREAM" = "$UPSTREAM" ]; then
  echo "Already at $UPSTREAM — no bump needed"
  exit 0
fi
# Never move the version downwards: StartOS cannot migrate to a lower upstream.
HIGHEST=$(printf '%s\n%s\n' "$CURRENT_UPSTREAM" "$UPSTREAM" | sort -V | tail -1)
if [ "$HIGHEST" = "$CURRENT_UPSTREAM" ]; then
  echo "::warning::Tag $TAG is older than the packaged version $CURRENT_UPSTREAM — refusing to downgrade"
  exit 0
fi
# GitLab tags a release before Docker Hub has its image; a bump without the
# image cannot be packed, so wait for it and let the next daily run retry.
if ! curl -fsS -o /dev/null "https://hub.docker.com/v2/repositories/mainnet/bitcoin-cash-node/tags/v${UPSTREAM}"; then
  echo "mainnet/bitcoin-cash-node:v${UPSTREAM} is not on Docker Hub yet — not bumping"
  exit 0
fi
NEW_VERSION="${UPSTREAM}:0"
echo "Bumping $CURRENT_VERSION -> $NEW_VERSION"

python3 - "$CURRENT_FILE" "$INDEX_FILE" "$CURRENT_VERSION" "$NEW_VERSION" "$UPSTREAM" <<'PY'
import os, re, sys
path, index_path, old_version, new_version, upstream = sys.argv[1:]
src = open(path).read()

# A version whose migration is not empty keeps its own file, so the migration
# still runs for installs coming from below it once current.ts moves on.
up = re.search(r"\n    up: (.*?),\n    down:", src, re.S)
assert up, 'migrations.up not found'
if not re.fullmatch(r"async \((\{ effects \})?\) => \{\}", up.group(1).strip()):
    name = 'v_' + re.sub(r'[^0-9A-Za-z]', '_', old_version)
    file = 'v' + re.sub(r'[^0-9A-Za-z]', '.', old_version)
    hist = os.path.join(os.path.dirname(path), file + '.ts')
    assert not os.path.exists(hist), hist + ' already exists'
    open(hist, 'w').write(src.replace('export const current =', f'export const {name} =', 1))
    idx = open(index_path).read()
    idx = idx.replace("import { current } from './current'\n",
                      f"import {{ current }} from './current'\nimport {{ {name} }} from './{file}'\n", 1)
    idx, n = re.subn(r"other: \[([^\]]*)\]",
                     lambda m: 'other: [' + ', '.join([name] + [x.strip() for x in m.group(1).split(',') if x.strip()]) + ']',
                     idx, count=1)
    assert n == 1, 'other: [...] not found in ' + index_path
    open(index_path, 'w').write(idx)
    print('Moved ' + old_version + ' into ' + hist)

# The release notes are a placeholder; translations are added by hand afterwards.
open(path, 'w').write(f"""import {{ IMPOSSIBLE, VersionInfo }} from '@start9labs/start-sdk'

/**
 * Whether users may downgrade from this release to an earlier one. Set it per
 * release: `true` only when earlier versions can still read the data this one
 * leaves behind, `false` when this release is one-way.
 */
const ALLOW_DOWNGRADE = false

export const current = VersionInfo.of({{
  version: '{new_version}',
  releaseNotes: {{
    en_US: 'Updates Bitcoin Cash Node to upstream {upstream}.',
  }},
  migrations: {{
    up: async () => {{}},
    down: ALLOW_DOWNGRADE ? async () => {{}} : IMPOSSIBLE,
  }},
}})
""")
PY

sed -i -E "s|mainnet/bitcoin-cash-node:v[0-9][^']*|mainnet/bitcoin-cash-node:v${UPSTREAM}|" "$MANIFEST"
sed -i -E "s|\(BCHN\) v[0-9][0-9.]*|(BCHN) v${UPSTREAM}|" "$DESCRIPTION"

git config user.name "github-actions[bot]"
git config user.email "github-actions[bot]@users.noreply.github.com"
git add startos/versions "$MANIFEST" "$DESCRIPTION"
git commit -m "feat: bump Bitcoin Cash Node to upstream v${UPSTREAM} (${NEW_VERSION})"

if [ "${DRY_RUN:-0}" = "1" ]; then
  echo "DRY_RUN: committed on master, not pushed"
  exit 0
fi

git push origin master
