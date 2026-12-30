import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import ts from 'typescript'

// Count both snapshots with the same rules. Never execute the comparison
// checkout's code, use its worktree, or write into its object database.
export const original = '3368693a49edcf8386f27e70ae2347b0f40f3f5b'
type Snapshot = Map<string, Buffer>
const roots = ['src', 'tests', 'tools', 'assets', 'server', 'api']
const codeExtensions = new Set([
  '.ts', '.tsx', '.js', '.mjs', '.cjs', '.html', '.css', '.vert', '.frag',
  '.glsl', '.wgsl', '.py', '.sh', '.cpp', '.h', '.c', '.cu'
])
const shaderExtensions = new Set(['.vert', '.frag', '.glsl', '.wgsl'])
const ignoredDirectories = new Set(['node_modules', 'vendor', 'vendored', 'dist', 'generated', 'test-web', 'coverage'])
function group(path: string) {
  if (path === 'index.html') return 'html'
  if (path === 'privacy.html') return 'server'
  if (path.split('/').some(part => ignoredDirectories.has(part) || part.startsWith('.'))) return
  if (path.startsWith('assets/')) return 'assets'
  const extension = extname(path)
  if (!codeExtensions.has(extension) || /\.min\.(js|css)$/.test(path)) return
  if (path.startsWith('api/') || path.startsWith('server/')) return 'server'
  if (path.startsWith('tools/')) return 'tools'
  if (path.startsWith('tests/')) return 'tests'
  if (!path.startsWith('src/')) return
  if (path === 'src/voyage/pelagos/view.portable.ts') return // alternate copy of the web view
  if (shaderExtensions.has(extension)) return 'shaders'
  if (extension === '.css') return 'styles'
  return 'logic'
}
export function readCandidate(root: string) {
  const files: Snapshot = new Map()
  function read(directory: string) {
    for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
      if (ignoredDirectories.has(entry.name) || entry.name.startsWith('.')) continue
      const name = directory + '/' + entry.name
      if (entry.isDirectory()) read(name)
      else if (entry.isFile() && group(name)) files.set(name, readFileSync(join(root, name)))
    }
  }
  for (const directory of roots) read(directory)
  files.set('index.html', readFileSync(join(root, 'index.html')))
  files.set('privacy.html', readFileSync(join(root, 'privacy.html')))
  return files
}
export function readOriginal(repo: string) {
  const files: Snapshot = new Map()
  const git = (args: string[], input?: string) => execFileSync('git', ['-C', repo, ...args],
    { maxBuffer: 96 * 1024 ** 2, input })
  const tree = git(['ls-tree', '-rz', '--name-only', original, '--', ...roots, 'index.html', 'privacy.html'])
  const paths = tree.toString().split('\0').filter(path => group(path))
  const blobs = git(['cat-file', '--batch'], paths.map(path => original + ':' + path + '\n').join(''))
  let offset = 0
  for (const name of paths) {
    const lf = blobs.indexOf(10, offset)
    const header = blobs.toString('ascii', offset, lf).split(' ')
    assert.equal(header[1], 'blob', name)
    const end = lf + 1 + Number(header[2])
    assert.equal(blobs[end], 10, name)
    files.set(name, blobs.subarray(lf + 1, end))
    offset = end + 1
  }
  assert.equal(offset, blobs.length)
  return files
}

// WebP image dimensions from the VP8, VP8L and VP8X chunk headers.
function imageSize(data: Buffer) {
  assert.equal(data.toString('ascii', 8, 12), 'WEBP')
  switch (data.toString('ascii', 12, 16)) {
    case 'VP8 ': return [data.readUInt16LE(26) & 16383, data.readUInt16LE(28) & 16383]
    case 'VP8L': return [(data.readUInt16LE(21) & 16383) + 1, ((data.readUIntLE(22, 3) >> 6) & 16383) + 1]
    case 'VP8X': return [data.readUIntLE(24, 3) + 1, data.readUIntLE(27, 3) + 1]
    default: throw Error('Unrecognized WebP header')
  }
}
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')
export function assets(files: Snapshot, probeRoot?: string) {
  const types: Record<string, { files: number, bytes: number }> = {}
  const rows = []
  let pixels = 0, bytes = 0
  for (const name of [...files.keys()].sort()) {
    if (group(name) !== 'assets') continue
    const data = files.get(name)!
    const extension = extname(name).slice(1)
    const type = types[extension] ??= { files: 0, bytes: 0 }
    type.files++
    type.bytes += data.length
    bytes += data.length
    const size = extension === 'webp' ? imageSize(data) : undefined
    if (size) pixels += size[0] * size[1]
    let audio: unknown
    if (probeRoot && extension === 'mp3') {
      audio = JSON.parse(execFileSync('ffprobe', [
        '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate,channels,duration',
        '-of', 'json', join(probeRoot, name)
      ], { encoding: 'utf8' })).streams[0]
    }
    rows.push({ name, bytes: data.length, sha256: hash(data), size, audio })
  }
  return { files: rows.length, bytes, types, webpPixels: pixels, rows }
}

const blank = () => ({ files: 0, physical: 0, nonblank: 0 })
type Count = ReturnType<typeof blank>
function add(a: Count, b: Count, sign = 1) {
  a.files += sign * b.files
  a.physical += sign * b.physical
  a.nonblank += sign * b.nonblank
  return a
}
type Bucket = Exclude<ReturnType<typeof group>, undefined | 'assets'>
function buckets() {
  return { logic: blank(), shaders: blank(), styles: blank(), html: blank(), tests: blank(), tools: blank(), server: blank() }
}
export function difference(newer: ReturnType<typeof source>, older: ReturnType<typeof source>) {
  const counts = { ...buckets(), game: blank(), total: blank() }
  for (const key of Object.keys(counts) as (keyof typeof counts)[]) {
    add(add(counts[key], newer.counts[key]), older.counts[key], -1)
  }
  return counts
}

// An entry-point source is a distinct authored main-bearing string or file.
// Macro variants and program links are renderer decisions and are not counted.
function shaderInventory() {
  const standalone = new Map<string, string>()
  const inline = new Map<string, string>()
  const wgsl = new Set<string>()
  let inlineOccurrences = 0
  function collect(body: string, location: string, embedded: boolean) {
    const canonical = body.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ').replace(/\s+/g, ' ').trim()
    if (/@compute\b/.test(canonical) && /\bfn\s+main\s*\(/.test(canonical)) wgsl.add(canonical)
    if (!/\bvoid\s+main\s*\(/.test(canonical)) return
    if (embedded) inlineOccurrences++
    const entries = embedded ? inline : standalone
    if (!entries.has(canonical)) entries.set(canonical, location)
  }
  return {
    visit(path: string, code: string, bucket: Bucket) {
      if (bucket === 'shaders') return collect(code, path, false)
      if (bucket !== 'logic' || !/(void\s+main|@compute)/.test(code)) return
      const file = ts.createSourceFile(path, code, ts.ScriptTarget.Latest)
      function visit(node: ts.Node) {
        if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node)) {
          const body = ts.isTemplateExpression(node) ? node.getText(file).slice(1, -1) : node.text
          const line = file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1
          collect(body, path + ':' + line, true)
        }
        ts.forEachChild(node, visit)
      }
      visit(file)
    },
    result(details: boolean) {
      const extra = [...inline].filter(([body]) => !standalone.has(body))
      return {
        glslFilesWithMain: standalone.size, inlineOccurrences, additionalInlineBodies: extra.length,
        glslEntrySources: standalone.size + extra.length, wgslComputeSources: wgsl.size,
        inlineLocations: details ? extra.map(([, path]) => path) : undefined
      }
    }
  }
}

export function source(files: Snapshot, details: boolean) {
  const counts = { ...buckets(), game: blank(), total: blank() }
  const extensions: Record<string, Count> = {}
  const seen = new Map<string, string>()
  const duplicates = [], rows = []
  const shader = shaderInventory()
  // Prefer the live implementation when identical content occurs in a tool or test.
  const order = (path: string) => path.startsWith('tools/') ? 2 : path.startsWith('tests/') ? 1 : 0
  for (const name of [...files.keys()].sort().sort((a, b) => order(a) - order(b))) {
    const bucket = group(name)
    if (!bucket || bucket === 'assets') continue
    const body = files.get(name)!.toString().replace(/\r\n?/g, '\n')
    const sha256 = hash(body)
    const previous = seen.get(sha256)
    if (previous) {
      duplicates.push({ name, duplicateOf: previous })
      continue
    }
    seen.set(sha256, name)
    const lines = body.split('\n')
    if (!lines.at(-1)) lines.pop()
    const value = { files: 1, physical: lines.length, nonblank: lines.filter(s => s.trim()).length }
    if (details) rows.push({ name, bucket, ...value, sha256 })
    shader.visit(name, body, bucket)
    add(counts[bucket], value)
    add(counts.total, value)
    if (bucket !== 'tools' && bucket !== 'tests' && bucket !== 'server') add(counts.game, value)
    add(extensions[extname(name)] ??= blank(), value)
  }
  return { counts, extensions, duplicates, shader: shader.result(details), files: details ? rows : undefined }
}
