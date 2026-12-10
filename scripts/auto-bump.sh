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
# release and its signed checksums in the Dockerfile and the version in the
# store description, then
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
# The Dockerfile installs the official release tarballs. Their checksums are
# taken only from a SHA256SUMS that at least two BCHN maintainers signed with
# keys pinned in scripts/bchn-signing-keys.asc (BCHN's own
# contrib/gitian-signing/pubkeys.txt). GitLab tags a release before its
# signatures are published, so a release without them waits for the next run.
REQUIRED_SIGNERS=2
SIG_DIR="release-sigs/${UPSTREAM}"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
export GNUPGHOME="$WORK/gnupg"
mkdir -m 700 "$GNUPGHOME"
gpg --batch --quiet --import scripts/bchn-signing-keys.asc

SIG_FILES=$(curl -fsS "https://gitlab.com/api/v4/projects/bitcoin-cash-node%2Fannouncements/repository/tree?path=${SIG_DIR}&per_page=100" \
  | python3 -c "import json,sys; [print(e['name']) for e in json.load(sys.stdin) if e['type']=='blob' and e['name'].startswith('SHA256SUMS.')]" || true)
if [ -z "$SIG_FILES" ]; then
  echo "No signed SHA256SUMS for ${UPSTREAM} yet — not bumping"
  exit 0
fi

: > "$WORK/verified"
for f in $SIG_FILES; do
  curl -fsS -o "$WORK/$f" "https://gitlab.com/bitcoin-cash-node/announcements/-/raw/master/${SIG_DIR}/${f}" || continue
  # Read the checksums from the signed text only, never from the raw file.
  if gpg --batch --status-fd 3 --output "$WORK/$f.txt" --decrypt "$WORK/$f" 3>"$WORK/$f.status" 2>/dev/null; then
    PRIMARY=$(awk '$2=="VALIDSIG" {print $NF}' "$WORK/$f.status" | head -1)
    X86=$(awk -v n="bitcoin-cash-node-${UPSTREAM}-x86_64-linux-gnu.tar.gz" '$2==n {print $1}' "$WORK/$f.txt")
    ARM=$(awk -v n="bitcoin-cash-node-${UPSTREAM}-aarch64-linux-gnu.tar.gz" '$2==n {print $1}' "$WORK/$f.txt")
    if [ -n "$PRIMARY" ] && [ -n "$X86" ] && [ -n "$ARM" ]; then
      echo "$PRIMARY $X86 $ARM" >> "$WORK/verified"
      echo "Good signature on $f from $PRIMARY"
    fi
  fi
done

# Checksums that the most distinct maintainers signed, and how many signed them.
read -r SIGNERS SHA_X86_64 SHA_AARCH64 < <(sort -u "$WORK/verified" \
  | awk '{print $2, $3}' | sort | uniq -c | sort -rn | head -1) || true
if [ "${SIGNERS:-0}" -lt "$REQUIRED_SIGNERS" ]; then
  echo "::warning::Only ${SIGNERS:-0} maintainer signature(s) agree on the ${UPSTREAM} checksums; ${REQUIRED_SIGNERS} required — not bumping"
  exit 0
fi
echo "${SIGNERS} maintainers signed the ${UPSTREAM} checksums"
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

sed -i -E \
  -e "s|^ARG BCHN_VERSION=.*|ARG BCHN_VERSION=${UPSTREAM}|" \
  -e "s|^ARG BCHN_SHA256_X86_64=.*|ARG BCHN_SHA256_X86_64=${SHA_X86_64}|" \
  -e "s|^ARG BCHN_SHA256_AARCH64=.*|ARG BCHN_SHA256_AARCH64=${SHA_AARCH64}|" \
  Dockerfile
sed -i -E "s|\(BCHN\) v[0-9][0-9.]*|(BCHN) v${UPSTREAM}|" "$DESCRIPTION"

git config user.name "github-actions[bot]"
git config user.email "github-actions[bot]@users.noreply.github.com"
git add startos/versions Dockerfile "$DESCRIPTION"
git commit -m "feat: bump Bitcoin Cash Node to upstream v${UPSTREAM} (${NEW_VERSION})"

if [ "${DRY_RUN:-0}" = "1" ]; then
  echo "DRY_RUN: committed on master, not pushed"
  exit 0
fi

git push origin master
