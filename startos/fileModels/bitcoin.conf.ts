import { FileHelper, T, z } from '@start9labs/start-sdk'
import { execFile } from 'node:child_process'
import {
  lstat,
  mkdir,
  open,
  readFile,
  realpath,
  rename,
  rm,
  stat,
} from 'node:fs/promises'
import { promisify } from 'node:util'
import { totalmem } from 'os'
import { bchnImageId } from '../manifest'
import { sdk } from '../sdk'
import {
  confSection,
  dspZmqBundle,
  mainMounts,
  Network,
  rootDir,
  zmqBundle,
} from '../utils'
import { i18n } from '../i18n'

// INI coercion helpers: INI parsing returns strings, with duplicate keys producing arrays.
const iniString = z
  .union([z.array(z.string()).transform((a) => a.at(-1)!), z.string()])
  .optional()
  .catch(undefined)

const iniStringArray = z
  .union([z.array(z.string()), z.string().transform((s) => [s])])
  .optional()
  .catch(undefined)

const iniNumber = z
  .union([
    z.array(z.string()).transform((a) => Number(a.at(-1))),
    z.string().transform(Number),
    z.number(),
  ])
  // A transform's output is not validated, so a non-numeric value would come
  // through as NaN. z.number() rejects NaN and Infinity, and .catch() then
  // falls back.
  .pipe(z.number())
  .optional()
  .catch(undefined)

const iniBoolean = z
  .union([
    z.string().transform((s) => !!Number(s)),
    z.number().transform((n) => !!n),
    z.boolean(),
  ])
  .optional()
  .catch(undefined)

export const shape = z.looseObject({
  server: z.literal(true).catch(true),
  listen: z.literal(true).catch(true),
  rpcbind: z.string().catch('0.0.0.0'),
  rpcallowip: z.string().catch('0.0.0.0/0'),
  rpcuser: iniString,
  rpcpassword: iniString,
  rpcauth: iniStringArray,
  zmqpubrawblock: iniString,
  zmqpubhashblock: iniString,
  zmqpubrawtx: iniString,
  zmqpubhashtx: iniString,
  zmqpubhashds: iniString,
  zmqpubrawds: iniString,
  txindex: iniBoolean,
  maxconnections: iniNumber,
  rpcservertimeout: iniNumber,
  rpcthreads: iniNumber,
  rpcworkqueue: iniNumber,
  prune: iniNumber,
  maxmempool: iniNumber,
  minrelaytxfee: iniNumber,
  mempoolexpiry: iniNumber,
  persistmempool: iniBoolean,
  expire: iniBoolean,
  doublespendproof: iniBoolean,
  dbcache: iniNumber,
  dbbatchsize: iniNumber,
  peerbloomfilters: iniBoolean,
  onlynet: iniStringArray,
  externalip: iniStringArray,
  addnode: iniStringArray,
  maxuploadtarget: iniNumber,
  blocknotify: iniString,
  wallet: iniStringArray,
})

// Options this package once wrote and BCHN has removed: the two limits in 23.1.0,
// the block size in 29.2.0. It refuses to start with any of them, in every
// section.
const removedOptionKey =
  /^(?:[^.]*\.)?(?:no)?(?:excessiveblocksize|limitancestorcount|limitdescendantcount)$/

function isConfigSection(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function encodeBchnConfigValues(a: unknown): unknown {
  if (Array.isArray(a)) return a.map(encodeBchnConfigValues)
  if (isConfigSection(a)) {
    return Object.fromEntries(
      Object.entries(a)
        .filter(
          ([key, value]) =>
            isConfigSection(value) || !removedOptionKey.test(key),
        )
        .map(([key, value]) => [key, encodeBchnConfigValues(value)]),
    )
  } else if (typeof a === 'boolean') {
    return a ? 1 : 0
  }
  return a
}

const minimumRelayFee = 0.00000001

// BCHN requires fixed-point text and rejects zero.
function relayFeeText(fee: number | null | undefined) {
  const text = Math.max(fee ?? 0, 0).toFixed(8)
  return Number(text) ? text : undefined
}

const { InputSpec, Value, List } = sdk

const ONLYNET_VALUES = {
  ipv4: 'IPv4',
  ipv6: 'IPv6',
  onion: 'Tor (.onion)',
} as const
type OnlynetKey = keyof typeof ONLYNET_VALUES
const ALL_ONLYNETS = Object.keys(ONLYNET_VALUES) as OnlynetKey[]

export const fullConfigSpec = InputSpec.of({
  raw: Value.hidden(shape),

  // ── Node Settings ──────────────────────────────────────────────────────────
  zmqEnabled: Value.toggle({
    name: i18n('ZeroMQ Enabled'),
    description: i18n(
      'Enable ZeroMQ notifications for block and transaction events. Required by Fulcrum, block explorers, and similar tools.',
    ),
    default: true,
  }),
  txindex: Value.toggle({
    name: i18n('Transaction Index'),
    description: i18n(
      'Build a full transaction index. Required for Fulcrum and other indexers. Cannot be enabled with pruning.',
    ),
    default: true,
  }),
  prune: Value.number({
    name: i18n('Prune Target'),
    description: i18n(
      'Keep stored blocks under this size by deleting old ones. 0 keeps every block. BCHN accepts no target below 550 MiB, so 2 to 549 is saved as 550; 1 deletes blocks only when the pruneblockchain RPC asks.',
    ),
    required: false,
    default: 0,
    min: 0,
    max: null,
    integer: true,
    units: 'MiB',
    placeholder: i18n('0 (disabled)'),
    warning: i18n(
      'Pruning turns off the Transaction Index. Turning pruning off again needs Reindex Blockchain, which downloads the whole chain again.',
    ),
  }),
  persistmempool: Value.toggle({
    name: i18n('Persist Mempool'),
    description: i18n(
      'Save the mempool to disk on shutdown and reload it on startup. Reduces re-propagation work after restarts.',
    ),
    default: true,
  }),

  // ── Performance ────────────────────────────────────────────────────────────
  dbcache: Value.number({
    name: i18n('Database Cache'),
    description: i18n(
      'Size of the in-memory UTXO database cache. Larger values speed up IBD and general operation. Defaults to 25% of system RAM (max 5120 MB).',
    ),
    required: false,
    default: null,
    min: 4,
    max: 16384,
    integer: true,
    units: 'MB',
    placeholder: String(
      Math.min(Math.floor((totalmem() * 0.25) / (1024 * 1024)), 5120),
    ),
  }),
  dbbatchsize: Value.number({
    name: i18n('Database Batch Size'),
    description: i18n(
      'Maximum database write batch size in bytes. Increasing this can improve IBD performance at the cost of peak memory usage.',
    ),
    required: false,
    default: null,
    min: 1024,
    max: null,
    integer: true,
    units: 'bytes',
    placeholder: '16777216',
  }),

  // ── RPC ───────────────────────────────────────────────────────────────────
  rpcservertimeout: Value.number({
    name: i18n('RPC Server Timeout'),
    description: i18n(
      'Raise it if a service using RPC reports timeouts on long requests.',
    ),
    required: false,
    default: null,
    min: 5,
    max: 300,
    integer: true,
    units: 'seconds',
    placeholder: '30',
  }),
  rpcthreads: Value.number({
    name: i18n('RPC Threads'),
    description: i18n(
      'How many RPC requests the node serves at the same time. Raise it if several services query the node heavily.',
    ),
    required: false,
    default: 4,
    min: 1,
    max: 64,
    integer: true,
    units: 'threads',
    placeholder: '4',
  }),
  rpcworkqueue: Value.number({
    name: i18n('RPC Work Queue'),
    description: i18n(
      'How many RPC requests can wait for a free thread. Raise it if a service reports that the work queue depth was exceeded.',
    ),
    required: false,
    default: 64,
    min: 8,
    max: 256,
    integer: true,
    units: 'requests',
    placeholder: '64',
  }),

  // ── Peer Connections ───────────────────────────────────────────────────────
  maxconnections: Value.number({
    name: i18n('Maximum Connections'),
    description: i18n(
      'Each connection uses bandwidth and memory. Lower it on a constrained connection or device.',
    ),
    default: 125,
    required: false,
    min: 8,
    max: 1000,
    integer: true,
    placeholder: '125',
  }),
  maxuploadtarget: Value.number({
    name: i18n('Max Upload Target'),
    description: i18n(
      'Limit total outbound bandwidth per 24 hours. 0 = unlimited.',
    ),
    required: false,
    default: null,
    min: 0,
    max: null,
    integer: true,
    units: 'MB/day',
    placeholder: i18n('0 (unlimited)'),
  }),
  peerbloomfilters: Value.toggle({
    name: i18n('Serve Bloom Filters (BIP37)'),
    description: i18n(
      'Serve BIP37 bloom filters to peers. Useful for SPV wallets but can be a DoS vector on public-facing nodes.',
    ),
    default: true,
  }),
  onlynet: Value.multiselect({
    name: i18n('Allowed Networks'),
    description: i18n(
      'Uncheck a network to stop connecting to peers over it.\n- IPv4: peers at IPv4 addresses\n- IPv6: peers at IPv6 addresses\n- Tor (.onion): onion peers, reached through the Tor service\nWith only Tor checked, every connection goes through Tor and DNS lookups are turned off.',
    ),
    default: ALL_ONLYNETS,
    values: ONLYNET_VALUES,
  }),
  addnode: Value.list(
    List.text(
      {
        name: i18n('Add Peers'),
        description: i18n(
          'Manually add specific peers by address (ip:port or hostname:port). The node will always maintain connections to these peers.',
        ),
        default: [],
        minLength: null,
        maxLength: null,
      },
      {
        masked: false,
        placeholder: '192.168.1.10:8333',
      },
    ),
  ),

  // ── Mempool & Relay ───────────────────────────────────────────────────────
  maxmempool: Value.number({
    name: i18n('Max Mempool Size'),
    description: i18n(
      'Memory for unconfirmed transactions. When it is full, the lowest-fee transactions are dropped first.',
    ),
    required: false,
    default: null,
    min: 5,
    max: null,
    integer: true,
    units: 'MB',
    placeholder: '300',
  }),
  minrelaytxfee: Value.number({
    name: i18n('Minimum Relay Fee'),
    description: i18n(
      'Transactions paying a lower fee rate are not relayed or kept in the mempool. Must be above 0; BCHN refuses to start with 0.',
    ),
    required: false,
    default: null,
    min: minimumRelayFee,
    max: null,
    integer: false,
    units: 'BCH/kB',
    placeholder: '0.00001',
    step: minimumRelayFee,
  }),
  mempoolexpiry: Value.number({
    name: i18n('Mempool Expiry'),
    description: i18n('Hours before unconfirmed transactions are evicted.'),
    required: false,
    default: null,
    min: 1,
    max: 720,
    integer: true,
    units: 'hours',
    placeholder: '336',
  }),

  // ── Advanced ──────────────────────────────────────────────────────────────
  expire: Value.toggle({
    name: i18n('Software Expiry'),
    description: i18n(
      'BCHN turns off its RPC when the next network upgrade activates, because a release without that upgrade no longer follows the network. Services that use this node then stop working. Turning this off brings the RPC back, but the node still cannot follow the new rules: update BCHN as soon as a release with the upgrade is available.',
    ),
    default: true,
  }),
  blocknotify: Value.text({
    name: i18n('Block Notify Script'),
    description: i18n(
      'Execute this shell command when a new block is received. Use %s as a placeholder for the block hash.',
    ),
    required: false,
    default: null,
    masked: false,
    placeholder: '/path/to/script.sh %s',
  }),
  wallet: Value.list(
    List.text(
      {
        name: i18n('Wallet Files'),
        description: i18n(
          'Specify wallet file names to load on startup. Leave empty to use the default wallet.',
        ),
        default: [],
        minLength: null,
        maxLength: null,
      },
      {
        masked: false,
        placeholder: 'wallet.dat',
      },
    ),
  ),
})

function fileToForm(
  input: z.infer<typeof shape>,
): T.DeepPartial<typeof fullConfigSpec._TYPE> {
  const {
    zmqpubhashblock,
    zmqpubhashtx,
    zmqpubrawblock,
    zmqpubrawtx,
    txindex,
    persistmempool,
    maxconnections,
    peerbloomfilters,
    onlynet,
    addnode,
    maxuploadtarget,
    rpcservertimeout,
    rpcthreads,
    rpcworkqueue,
    prune,
    maxmempool,
    minrelaytxfee,
    mempoolexpiry,
    expire,
    dbcache,
    dbbatchsize,
    blocknotify,
    wallet,
  } = input

  // When no onlynet is written in conf, all networks are allowed — show all checked
  const onlynetFromConf = onlynet?.filter((v): v is string => !!v) ?? []
  const onlynetForm =
    onlynetFromConf.length === 0
      ? ALL_ONLYNETS
      : (onlynetFromConf as OnlynetKey[])

  return {
    raw: input ?? {},
    zmqEnabled: !!(
      zmqpubhashblock &&
      zmqpubhashtx &&
      zmqpubrawblock &&
      zmqpubrawtx
    ),
    txindex,
    persistmempool,
    maxconnections,
    peerbloomfilters,
    onlynet: onlynetForm,
    addnode: addnode?.filter((v): v is string => !!v) ?? [],
    maxuploadtarget,
    rpcservertimeout,
    rpcthreads,
    rpcworkqueue,
    prune: prune ?? 0,
    maxmempool,
    minrelaytxfee: Number(relayFeeText(minrelaytxfee)) || undefined,
    mempoolexpiry,
    expire: expire ?? true,
    dbcache,
    dbbatchsize,
    blocknotify: blocknotify?.trim() || undefined,
    wallet: wallet?.filter((v): v is string => !!v) ?? [],
  }
}

function formToFile(
  input: T.DeepPartial<typeof fullConfigSpec._TYPE>,
): Record<string, unknown> {
  const {
    raw,
    zmqEnabled,
    txindex,
    persistmempool,
    maxconnections,
    peerbloomfilters,
    onlynet,
    addnode,
    maxuploadtarget,
    rpcservertimeout,
    rpcthreads,
    rpcworkqueue,
    prune,
    maxmempool,
    minrelaytxfee,
    mempoolexpiry,
    expire,
    dbcache,
    dbbatchsize,
    blocknotify,
    wallet,
  } = input

  const effectiveTxindex = prune && prune > 0 ? false : (txindex ?? false)
  // If all networks selected (or none specified), don't write onlynet (means allow all)
  const onlynetList = (onlynet as string[] | undefined)?.filter(Boolean) ?? []
  const allSelected = ALL_ONLYNETS.every((n) => onlynetList.includes(n))
  const writeOnlynet =
    onlynetList.length > 0 && !allSelected ? onlynetList : undefined

  return {
    ...raw,
    server: true,
    listen: true,
    rpcbind: '0.0.0.0',
    rpcallowip: '0.0.0.0/0',
    rpcuser: raw?.rpcuser,
    rpcpassword: raw?.rpcpassword,
    rpcauth: raw?.rpcauth?.filter((v): v is string => typeof v === 'string'),
    externalip: raw?.externalip?.filter(
      (v): v is string => typeof v === 'string',
    ),
    txindex: effectiveTxindex,
    persistmempool: persistmempool ?? true,
    // ZMQ block/tx — conditional
    ...(zmqEnabled
      ? zmqBundle
      : {
          zmqpubrawblock: undefined,
          zmqpubhashblock: undefined,
          zmqpubrawtx: undefined,
          zmqpubhashtx: undefined,
        }),
    // ZMQ DSP — ALWAYS ON
    ...dspZmqBundle,
    maxconnections: maxconnections ?? undefined,
    peerbloomfilters: peerbloomfilters ?? undefined,
    onlynet: writeOnlynet,
    addnode:
      addnode && (addnode as string[]).length > 0
        ? (addnode as string[]).filter(Boolean)
        : undefined,
    maxuploadtarget: maxuploadtarget ?? undefined,
    rpcservertimeout: rpcservertimeout ?? undefined,
    rpcthreads: rpcthreads ?? undefined,
    rpcworkqueue: rpcworkqueue ?? undefined,
    // BCHN refuses to start with a prune target from 2 to 549.
    prune:
      !prune || prune < 0 ? undefined : prune === 1 ? 1 : Math.max(prune, 550),
    maxmempool: maxmempool ?? undefined,
    minrelaytxfee: relayFeeText(minrelaytxfee),
    mempoolexpiry: mempoolexpiry ?? undefined,
    // Written only when turned off; BCHN's own default is expire=1.
    expire: expire === false ? false : undefined,
    dbcache: dbcache ?? undefined,
    dbbatchsize: dbbatchsize ?? undefined,
    // The ini library reads only quoted values back unchanged, and quotes one
    // that ends with a space.
    blocknotify: blocknotify ? `${blocknotify} ` : undefined,
    wallet:
      wallet && (wallet as string[]).length > 0
        ? (wallet as string[]).filter(Boolean)
        : undefined,
    // DSP relay — always forced on
    doublespendproof: true,
  }
}

export const bitcoinConfFile = FileHelper.ini(
  { base: sdk.volumes.main, subpath: '/bitcoin.conf' },
  fullConfigSpec.partialValidator,
  { bracketedArray: false },
  {
    // The ini library makes a section an object without a prototype, and the SDK
    // never takes two of those for equal. The service would restart whenever
    // something touches the file, as chattr in the nocow step does.
    onRead: (a) => fileToForm(shape.parse(structuredClone(a))),
    onWrite: (a) =>
      encodeBchnConfigValues(formToFile(a)) as Record<string, unknown>,
  },
)

const bitcoinConfText = FileHelper.string(bitcoinConfFile.path)
const bchnAmount = /^(?:\d{1,10}(?:\.\d{0,8})?|\.\d{1,8})$/
const decimalLiteral = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i

function defaultSection(text: string) {
  const section = text.search(/^[ \t]*\[[^#\r\n]*\][ \t]*(?:#[^\r\n]*)?\r?$/m)
  return section < 0 ? text : text.slice(0, section)
}

const execFileAsync = promisify(execFile)

type BchnConfigFile = { path: Buffer; text: string }

/** A Latin-1 byte view of a regular file in the main volume. */
async function readBchnConfigFile(
  path: Buffer,
): Promise<BchnConfigFile | null> {
  const target = await realpath(path, { encoding: 'buffer' }).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return null
      throw error
    },
  )
  if (!target) return null
  const base = await realpath(sdk.volumes.main.path, { encoding: 'buffer' })
  if (!target.toString('latin1').startsWith(`${base.toString('latin1')}/`))
    return null
  if (!(await stat(target)).isFile()) return null
  return { path: target, text: await readFile(target, 'latin1') }
}

async function syncDirectory(path: string) {
  const directory = await open(Buffer.from(path, 'latin1'), 'r')
  try {
    await directory.sync()
  } finally {
    await directory.close()
  }
}

async function isDirectory(path: Buffer) {
  return lstat(path).then(
    (entry) => entry.isDirectory(),
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return false
      throw error
    },
  )
}

/** Reclaims interrupted writes only inside package-owned staging directories. */
async function configStagingDirectory(parent: string) {
  for (let index = 0; ; index++) {
    const path = `${parent}/.startos-bchn-config-${index}`
    const directory = Buffer.from(path, 'latin1')
    const owner = Buffer.from(`${path}/.owned-by-bitcoincashd`, 'latin1')
    try {
      await mkdir(directory, { mode: 0o700 })
      await mkdir(owner, { mode: 0o700 })
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
      if (!(await isDirectory(directory)) || !(await isDirectory(owner)))
        continue
    }
    await syncDirectory(path)
    await syncDirectory(parent)
    return path
  }
}

/** Replaces the bytes of a stopped service's config file atomically. */
async function writeBchnConfigFile(file: BchnConfigFile, text: string) {
  if (text === file.text) return
  const path = file.path.toString('latin1')
  const parent = path.slice(0, path.lastIndexOf('/'))
  const staging = await configStagingDirectory(parent)
  const temp = Buffer.from(`${staging}/replacement`, 'latin1')
  await rm(temp, { force: true })
  const handle = await open(temp, 'wx', 0o600)
  try {
    try {
      await handle.writeFile(text, 'latin1')
      // The sentinel preserves trailing newlines in file names.
      await execFileAsync('sh', [
        '-ec',
        `source=$(printf '%s' "$1" | base64 -d; printf .)
         target=$(printf '%s' "$2" | base64 -d; printf .)
         cp --attributes-only --preserve=mode,ownership,xattr -- "\${source%.}" "\${target%.}"`,
        'bchn-config-attrs',
        file.path.toString('base64'),
        temp.toString('base64'),
      ])
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(temp, file.path)
    await syncDirectory(parent)
    await syncDirectory(staging)
  } finally {
    await rm(temp, { force: true })
  }
}

function repairLegacyRelayFeeLine(text: string) {
  return text.replace(
    // BCHN trims carriage returns around keys and values.
    /^([ \t\r]*)(minrelaytxfee[ \t\r]*=[ \t\r]*)([^#\n]*?)([ \t\r]*(?:#[^\n]*)?)(?=\n?$)/,
    (
      line: string,
      indent: string,
      key: string,
      value: string,
      tail: string,
    ) => {
      if (!decimalLiteral.test(value)) return line
      const fee = Number(value)
      if (!Number.isFinite(fee) || (fee > 0 && bchnAmount.test(value)))
        return line
      const fixed = relayFeeText(fee)
      if (fixed && !bchnAmount.test(fixed)) return line
      return `${indent}${fixed ? key + fixed : ''}${tail}`
    },
  )
}

/** Repairs legacy default-section fees without reserializing other settings. */
export async function repairLegacyRelayFee() {
  const config = await readBchnConfigFile(Buffer.from(bitcoinConfText.path))
  if (!config) return
  const repaired = [...bchnConfigLines(config.text)]
    .map(({ line, key }) =>
      key === 'minrelaytxfee' ? repairLegacyRelayFeeLine(line) : line,
    )
    .join('')
  await writeBchnConfigFile(config, repaired)
}

const bchnConfigWhitespace = /^[ \t\r\n]+|[ \t\r\n]+$/g

function* bchnConfigLines(text: string) {
  let prefix = ''
  for (const [line] of text.matchAll(/[^\n]*\n|[^\n]+$/g)) {
    const content = line.split('#', 1)[0].replace(bchnConfigWhitespace, '')
    const equalsAt = content.indexOf('=')
    if (content.startsWith('[') && content.endsWith(']')) {
      prefix = `${content.slice(1, -1)}.`
    } else if (!content.startsWith('-') && equalsAt > 0) {
      const key = content.slice(0, equalsAt).replace(bchnConfigWhitespace, '')
      const value = content
        .slice(equalsAt + 1)
        .replace(bchnConfigWhitespace, '')
      yield { line, key: prefix + key, value }
      continue
    }
    yield { line, key: '', value: '' }
  }
}

const includePrefixes = new Set([
  '',
  ...Object.values(confSection).map((section) => `${section}.`),
])

function directIncludes(text: string) {
  const byPrefix = new Map<string, string[]>()
  for (const { key, value } of bchnConfigLines(text)) {
    const match = /^(.*\.)?(no)?includeconf$/.exec(key)
    if (!match) continue
    const prefix = match[1] ?? ''
    if (!includePrefixes.has(prefix)) continue
    const negated =
      match[2] && (value === '' || /^[ \t\r\v\f]*[+-]?0*[1-9]/.test(value))
    if (negated) {
      byPrefix.delete(prefix)
      continue
    }
    const paths = byPrefix.get(prefix) ?? []
    // A false noincludeconf adds an include named "1".
    paths.push(match[2] ? '1' : value)
    byPrefix.set(prefix, paths)
  }
  return [...new Set([...byPrefix.values()].flat())]
}

/** Returns direct include targets that resolve within BCHN's mounted main volume. */
async function localIncludeFiles(effects: T.Effects, paths: string[]) {
  if (paths.length === 0) return []
  const mountPrefix = `${rootDir}/`
  const input = Buffer.from(
    paths
      .map((path) => {
        const absolute = path.startsWith('/') ? path : mountPrefix + path
        return absolute.split('\0', 1)[0] + '\0'
      })
      .join(''),
    'latin1',
  )
  const { exitCode, stdout } = await sdk.SubContainer.withTemp(
    effects,
    { imageId: bchnImageId },
    mainMounts,
    'config-migration',
    (sub) =>
      sub.exec(
        [
          'bash',
          '-o',
          'pipefail',
          '-c',
          'xargs -0 -r realpath -ez -- | base64 -w0',
        ],
        { input },
      ),
  )
  // xargs returns 123 if an include cannot be resolved.
  if (exitCode !== 0 && exitCode !== 123) {
    throw new Error('Failed to resolve BCHN config includes')
  }
  const resolved = Buffer.from(stdout.toString(), 'base64').toString('latin1')
  return resolved
    .split('\0')
    .filter((target) => target.startsWith(mountPrefix))
    .map((target) =>
      Buffer.from(
        sdk.volumes.main.subpath(target.slice(mountPrefix.length)),
        'latin1',
      ),
    )
}

function withoutRemovedOptions(text: string) {
  return [...bchnConfigLines(text)]
    .filter(({ key }) => !removedOptionKey.test(key))
    .map(({ line }) => line)
    .join('')
}

/** Takes options that BCHN removed out of bitcoin.conf and its direct includes in the volume. Every other byte stays as it is. */
export async function clearRemovedOptions(effects: T.Effects) {
  const primary = await readBchnConfigFile(Buffer.from(bitcoinConfText.path))
  if (!primary) return
  const paths = await localIncludeFiles(effects, directIncludes(primary.text))
  const edited = new Set([primary.path.toString('latin1')])
  await writeBchnConfigFile(primary, withoutRemovedOptions(primary.text))
  for (const path of paths) {
    const file = await readBchnConfigFile(path)
    if (!file) continue
    const canonical = file.path.toString('latin1')
    if (edited.has(canonical)) continue
    await writeBchnConfigFile(file, withoutRemovedOptions(file.text))
    edited.add(canonical)
  }
}

/** The decoded form command, or null for commands BCHN reads natively. */
export const quotedBlockNotify = bitcoinConfText.read((text) => {
  const entries = Array.from(
    defaultSection(text).matchAll(/^[ \t]*blocknotify[ \t]*=([^\r\n]*)/gm),
  )
  if (entries.length !== 1) return null
  const encoded = entries[0][1].trim()
  if (!encoded.startsWith('"')) return null
  try {
    const command: unknown = JSON.parse(encoded)
    if (typeof command !== 'string') return null
    if (command.endsWith(' ')) return command.slice(0, -1) || null
    // Legacy INI writes quote commands containing = without padding.
    return command.includes('=') ? command : null
  } catch {
    return null
  }
})

// The INI model normalizes listen and strips quotes that BCHN preserves.
export const customListen = bitcoinConfText.read((text) =>
  Array.from(
    text.matchAll(/^[ \t]*(?:\w+\.)?listen[ \t]*=([^#\r\n]*)/gm),
    ([, value]) => value.trim(),
  ).some((value) => value !== '' && value !== '1'),
)

function unrecognizedSection(raw: Record<string, unknown>): boolean {
  return Object.entries(raw).some(
    ([key, value]) =>
      key.startsWith('[') ||
      (isConfigSection(value) && unrecognizedSection(value)),
  )
}

/** What the user's own bitcoin.conf sets for a network. */
function userOptions(
  conf: T.DeepPartial<typeof fullConfigSpec._TYPE>,
  network: Network,
) {
  const raw: Record<string, unknown> = conf.raw ?? {}
  const section = confSection[network]
  const sectionValues = raw[section] as Record<string, unknown> | undefined
  const inSection = (key: string) =>
    sectionValues?.[key] !== undefined || raw[`${section}.${key}`] !== undefined
  const negated = (key: string) =>
    raw[`no${key}`] !== undefined || inSection(`no${key}`)
  return {
    raw,
    inSection,
    negated,
    has: (key: string) =>
      raw[key] !== undefined || inSection(key) || negated(key),
    /** BCHN may read options from the file that the package cannot see. */
    incomplete:
      raw.includeconf !== undefined ||
      inSection('includeconf') ||
      unrecognizedSection(raw),
  }
}

/** Mirrors form options only where the package can honor BCHN's precedence. */
export function bitcoinConfArgs(
  conf: T.DeepPartial<typeof fullConfigSpec._TYPE> | null,
  network: Network,
  blocknotify: string | null,
): string[] {
  if (!conf) return []
  const { raw, inSection, negated, incomplete } = userOptions(conf, network)
  if (incomplete) return []

  const passPeers =
    !negated('addnode') && (network === 'mainnet' || !inSection('addnode'))
  const passWallets =
    network !== 'mainnet' &&
    !negated('wallet') &&
    !inSection('wallet') &&
    raw.walletdir === undefined &&
    !inSection('walletdir')

  return [
    ...(blocknotify && !negated('blocknotify') && !inSection('blocknotify')
      ? [`-blocknotify=${blocknotify}`]
      : []),
    ...(passPeers
      ? (conf.addnode ?? []).map((peer) => `-addnode=${peer}`)
      : []),
    ...(passWallets ? (conf.wallet ?? []) : [])
      .filter(
        (name) => name && !name.includes('/') && name !== '.' && name !== '..',
      )
      .map((name) => `-wallet=${name === 'wallet.dat' ? '' : name}`),
  ]
}

/** Supplies Peer onion addresses without overriding manual announcement policy. */
export function onionArgs(
  conf: T.DeepPartial<typeof fullConfigSpec._TYPE> | null,
  network: Network,
  onions: string[],
  torOnly: boolean,
  nonDefaultListen: boolean,
): string[] {
  if (!conf || nonDefaultListen || onions.length === 0) return []
  const { has, inSection, negated, incomplete } = userOptions(conf, network)
  if (
    incomplete ||
    has('connect') ||
    inSection('onlynet') ||
    ['externalip', 'listen', 'onlynet'].some(negated)
  )
    return []

  // An automatic externalip must not change clearnet discovery.
  const keepDiscover =
    !torOnly && !['discover', 'externalip', 'proxy'].some(has)
  return [
    ...onions.map((onion) => `-externalip=${onion}`),
    ...(keepDiscover ? ['-discover=1'] : []),
  ]
}
