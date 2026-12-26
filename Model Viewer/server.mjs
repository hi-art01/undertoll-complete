// Small local web server for the Model Viewer. It needs nothing but Node, and only this computer can reach it.
//   node server.mjs [--port 8140] [--root <folder of models>] [--no-open]
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { FORMATS, extOf, keyOf } from './src/shared.js'

const HERE = fs.realpathSync(path.dirname(fileURLToPath(import.meta.url))), arg = (name, or) => { const i = process.argv.indexOf('--' + name); return i < 0 ? or : process.argv[i + 1] }
const ROOT = fs.realpathSync(path.resolve(arg('root', path.join(HERE, '..')))), THUMBS = path.join(HERE, 'thumbs'), FIRST = Number(arg('port', 8140))
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', wasm: 'application/wasm', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', gltf: 'model/gltf+json', glb: 'model/gltf-binary' }
// Only models and the files models point at are ever handed out.
const SERVED = new Set([...FORMATS, 'bin', 'mtl', 'png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'tga', 'dds', 'ktx2', 'tif', 'tiff'])
const CSP = "default-src 'self'; img-src 'self' blob: data:; connect-src 'self' blob: data:; script-src 'self' blob: 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"

/** Every model under the folder, however deep. */
async function library() {
  const items = [], known = new Set((await fs.promises.readdir(THUMBS).catch(() => [])).map(f => f.replace(/\.webp$/, '')))
  const walk = async (dir, rel) => {
    const found = await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])
    await Promise.all(found.map(async e => {
      if (e.name.startsWith('.') || e.name === 'node_modules') return
      const full = path.join(dir, e.name), r = rel ? `${rel}/${e.name}` : e.name
      // a packaged copy brings its own viewer and its own copies of the models, so it is not listed twice
      if (e.isDirectory()) return full === HERE || fs.existsSync(path.join(full, 'Model Viewer', 'server.mjs')) ? null : walk(full, r)
      if (!FORMATS.includes(extOf(e.name))) return
      const s = await fs.promises.stat(full).catch(() => null); if (!s || !s.size) return
      const key = keyOf(r, s.size, s.mtimeMs); items.push({ path: r, size: s.size, mtime: Math.floor(s.mtimeMs), key, thumb: known.has(key) })
    }))
  }
  await walk(ROOT, ''); items.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true })); return items
}

async function send(req, res, base, rel, allow) {
  const file = path.resolve(base, '.' + path.sep + rel), real = await fs.promises.realpath(file).catch(() => null)
  if (!real || !(real + path.sep).startsWith(base + path.sep) || !allow(real)) return fail(res, 404, 'Not found')
  const s = await fs.promises.stat(real); if (!s.isFile()) return fail(res, 404, 'Not found')
  const tag = `"${s.size.toString(36)}-${Math.floor(s.mtimeMs).toString(36)}"`, head = { 'content-type': TYPES[extOf(real)] || 'application/octet-stream', 'cache-control': 'no-cache', etag: tag }
  if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end() }
  res.writeHead(200, { ...head, 'content-length': s.size }); if (req.method === 'HEAD') return res.end()
  fs.createReadStream(real).on('error', () => res.destroy()).pipe(res)
}
const fail = (res, code, text) => { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); res.end(text) }
const json = (res, data) => { res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)) }
const body = (req, max) => new Promise((ok, no) => { const c = []; let n = 0; req.on('data', d => { n += d.length; if (n > max) { no(new Error('too large')); req.destroy() } else c.push(d) }); req.on('end', () => ok(Buffer.concat(c))); req.on('error', no) })

let port = FIRST
const server = http.createServer(async (req, res) => {
  try {
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('content-security-policy', CSP); res.setHeader('cross-origin-resource-policy', 'same-origin')
    // Other websites must not be able to read this folder through the browser.
    const mine = [`127.0.0.1:${port}`, `localhost:${port}`]; if (!mine.includes(req.headers.host)) return fail(res, 403, 'Forbidden')
    const from = req.headers.origin; if (from && !mine.some(m => from === 'http://' + m)) return fail(res, 403, 'Forbidden')
    const url = new URL(req.url, 'http://local'), p = decodeURIComponent(url.pathname)
    if (req.method === 'POST' && p === '/api/thumb') {
      const key = url.searchParams.get('key') || ''; if (!/^[0-9a-f]{16}$/.test(key) || !from) return fail(res, 400, 'Bad name')
      const b = await body(req, 300_000); if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') return fail(res, 400, 'Not a picture')
      await fs.promises.mkdir(THUMBS, { recursive: true }); await fs.promises.writeFile(path.join(THUMBS, key + '.webp'), b); return json(res, { ok: true })
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Not allowed')
    if (p === '/api/library') return json(res, { root: path.basename(ROOT), items: await library() })
    if (p === '/api/ping') return json(res, { app: 'model-viewer', root: ROOT })
    if (p.startsWith('/files/')) return await send(req, res, ROOT, p.slice(7), f => SERVED.has(extOf(f)))
    const page = p === '/' ? 'index.html' : p.slice(1)
    return await send(req, res, HERE, page, f => /^(index\.html|app\.js|style\.css|(thumbs|decoders)[\\/].+)$/.test(path.relative(HERE, f)))
  } catch (e) { if (!res.headersSent) fail(res, 400, 'Bad request'); else res.destroy() }
})

const open = url => { if (process.argv.includes('--no-open')) return; const [cmd, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]]; spawn(cmd, a, { stdio: 'ignore', windowsHide: true }).on('error', () => {}).unref() }
const ping = p => new Promise(ok => http.get({ host: '127.0.0.1', port: p, path: '/api/ping', timeout: 1500 }, r => { let t = ''; r.on('data', d => t += d); r.on('end', () => { try { ok(JSON.parse(t)) } catch { ok(null) } }) }).on('error', () => ok(null)).on('timeout', function () { this.destroy() }))
server.on('error', async e => {
  if (e.code !== 'EADDRINUSE') { console.error(e.message); process.exit(1) }
  const other = await ping(port); if (other?.app === 'model-viewer' && other.root === ROOT) { console.log('The Model Viewer is already running. Opening it.'); open(`http://127.0.0.1:${port}/`); setTimeout(() => process.exit(0), 500); return }
  if (++port > FIRST + 20) { console.error('No free port found.'); process.exit(1) } server.listen(port, '127.0.0.1')
})
server.on('listening', () => { const url = `http://127.0.0.1:${port}/`; console.log(`\n  Model Viewer is open at ${url}\n  Showing models in ${ROOT}\n\n  Close this window when you are finished.\n`); open(url) })
server.listen(port, '127.0.0.1')
