// Serves the game and passes messages between players. It needs nothing but Node.
//   node server.mjs [--port 8160] [--no-open] [--lan] [--online]
// --online also opens a Cloudflare tunnel: a public link, good until this window closes, that leads friends anywhere to this computer.
// Only this computer can reach it until you press "Host" in the game; then computers on your own network can too.
// On a web host such as Render (it sets RENDER and PORT) it is a public site instead: one fixed port, open to everyone.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const HERE = fs.realpathSync(path.dirname(fileURLToPath(import.meta.url))), arg = (n, or) => { const i = process.argv.indexOf('--' + n); return i < 0 ? or : process.argv[i + 1] ?? true }, HOSTED = !!process.env.RENDER, TUNNEL = !HOSTED && process.argv.includes('--online'), FIRST = Number(HOSTED ? process.env.PORT || 10000 : arg('port', 8160))
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', pak: 'application/octet-stream', nav: 'application/octet-stream' }
const CSP = "default-src 'self'; img-src 'self' blob: data:; connect-src 'self' ws: wss: blob: data:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'"
const local = a => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1'
// real network cards only; the ones virtual machines add are of no use to a friend
const addresses = () => { const all = Object.entries(os.networkInterfaces()).flatMap(([n, l]) => l.filter(i => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.')).map(i => ({ a: i.address, v: /vEthernet|VMware|VMnet|VirtualBox|Hyper-V|WSL|Docker/i.test(n) }))), real = all.filter(i => !i.v); return (real.length ? real : all).map(i => i.a) }
let port = FIRST, wide = null, link = null

async function handle(req, res) {
  const fail = (c, t) => { res.writeHead(c, { 'content-type': 'text/plain; charset=utf-8' }); res.end(t) }
  try {
    res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('content-security-policy', CSP); const url = new URL(req.url, 'http://x'), p = decodeURIComponent(url.pathname)
    if (!known(req.headers.host)) return fail(403, 'Forbidden')
    if (p === '/api/ping') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ game: 'undertoll', online: !!link })) }
    if (HOSTED && p === '/api/open') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ at: [req.headers.host] })) }
    if (p === '/api/open') { if (req.method !== 'POST' || req.headers['x-undertoll'] !== '1' || !local(req.socket.remoteAddress) || req.headers['cf-connecting-ip'] || link && req.headers.host === link) return fail(403, 'Only the computer running the game can open it to others.'); if (TUNNEL) { if (!link) return fail(503, 'The online link is not ready yet. Wait until the black window shows it, then try again.'); res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ port, at: [], link: 'https://' + link })) } await widen(); res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ port, at: addresses().map(a => `${a}:${port}`) })) }
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405, 'Not allowed')
    const rel = p === '/' ? 'index.html' : p.slice(1); if (!/^(index\.html|game\.js|style\.css|icon\.svg|assets\/[\w/.-]+\.(pak|nav|webp))$/.test(rel)) return fail(404, 'Not found')
    const real = await fs.promises.realpath(path.join(HERE, rel)).catch(() => null); if (!real || !real.startsWith(HERE + path.sep)) return fail(404, 'Not found')
    const s = await fs.promises.stat(real), tag = `"${s.size.toString(36)}-${Math.floor(s.mtimeMs).toString(36)}"`, head = { 'content-type': TYPES[path.extname(real).slice(1)] || 'application/octet-stream', 'cache-control': 'no-cache', etag: tag }
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end() } res.writeHead(200, { ...head, 'content-length': s.size }); if (req.method === 'HEAD') return res.end(); fs.createReadStream(real).on('error', () => res.destroy()).pipe(res)
  } catch { if (!res.headersSent) fail(400, 'Bad request'); else res.destroy() }
}
// Pages from other websites must not be able to talk to this server through your browser.
const known = h => { if (!h) return false; if (HOSTED || link && h.toLowerCase() === link) return true; const [n, q] = h.split(':'); return Number(q || 80) === port && (n === 'localhost' || n === '127.0.0.1' || addresses().includes(n)) }

const ours = (from, host) => { if (link && host.toLowerCase() === link) return from === 'https://' + link; if (!HOSTED) return /^http:\/\/(localhost|127\.0\.0\.1|\d+\.\d+\.\d+\.\d+)(:\d+)?$/.test(from); try { return new URL(from).host === host.toLowerCase() } catch { return false } }

// ---- rooms
const rooms = new Map(), LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ', newCode = () => { let c; do c = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); while (rooms.has(c)); return c }
const clean = n => String(n || 'Stranger').replace(/[^\p{L}\p{N} '._-]/gu, '').trim().slice(0, 18) || 'Stranger'
function arrive(c) {
  c.on = m => {
    if (m.t === 'ping') { c.say({ t: 'pong', at: m.at }); return }
    if (!c.room) {
      if (m.t === 'host') { if (rooms.size > 20) return c.no('Too many rooms are open.'); const code = newCode(), r = { code, next: 2, all: new Map([[1, c]]), host: 1 }; rooms.set(code, r); Object.assign(c, { room: r, id: 1, name: clean(m.n) }); c.say({ t: 'in', id: 1, c: code, host: 1, peers: [] }) }
      else if (m.t === 'join') { const r = rooms.get(String(m.c || '').toUpperCase().trim()); if (!r) return c.no('There is no room with that code. Ask the host to read it out again.'); if (r.all.size >= 6) return c.no('That room is full.'); const id = r.next++; const peers = [...r.all].map(([i, p]) => ({ id: i, n: p.name })); Object.assign(c, { room: r, id, name: clean(m.n) }); for (const p of r.all.values()) p.say({ t: '+', id, n: c.name }); r.all.set(id, c); c.say({ t: 'in', id, c: r.code, host: r.host, peers }) }
      return
    }
    if (m.t === 'm') { const s = JSON.stringify({ t: 'm', f: c.id, m: m.m }); if (m.to) c.room.all.get(m.to)?.text(s); else for (const p of c.room.all.values()) if (p !== c) p.text(s) }
    else if (m.t === 'kick' && c.id === c.room.host) { const p = c.room.all.get(m.id); if (p && p !== c) { p.say({ t: 'end', why: 'The host sent you ashore.' }); p.end() } }
  }
  c.gone = () => { const r = c.room; if (!r) return; c.room = null; r.all.delete(c.id); if (c.id === r.host) { for (const p of r.all.values()) { p.say({ t: 'end', why: 'The host has left.' }); p.room = null; p.end() } rooms.delete(r.code) } else for (const p of r.all.values()) p.say({ t: '-', id: c.id }) }
}
// ---- a small WebSocket, straight from the standard
function upgrade(req, sock) {
  const key = req.headers['sec-websocket-key'], from = req.headers.origin; if (new URL(req.url, 'http://x').pathname !== '/room' || !key || !known(req.headers.host) || !from || !ours(from, req.headers.host)) { sock.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return }
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n'); sock.setNoDelay(true); sock.setTimeout(0)
  let buf = Buffer.alloc(0), parts = [], seen = Date.now(), open = true; const MAX = 1 << 19
  const frame = (op, d) => { if (!open || sock.destroyed) return; const n = d.length, h = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | op; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b })(); if (sock.writableLength > 4e6) { sock.destroy(); return } sock.write(Buffer.concat([h, d])) }
  const c = { text: s => frame(1, Buffer.from(s)), say: o => c.text(JSON.stringify(o)), end: () => { frame(8, Buffer.alloc(0)); setTimeout(() => sock.destroy(), 300) }, no: why => { c.say({ t: 'no', why }); c.end() } }; arrive(c); const beat = setInterval(() => { if (Date.now() - seen > 30000) sock.destroy(); else frame(9, Buffer.alloc(0)) }, 9000)
  sock.on('data', d => {
    seen = Date.now(); buf = buf.length ? Buffer.concat([buf, d]) : d; while (buf.length >= 2) {
      const fin = buf[0] & 128, op = buf[0] & 15, masked = buf[1] & 128; let n = buf[1] & 127, o = 2; if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4 } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10 } if (!masked || n > MAX) { sock.destroy(); return } if (buf.length < o + 4 + n) return
      const mask = buf.subarray(o, o + 4), body = Buffer.from(buf.subarray(o + 4, o + 4 + n)); for (let i = 0; i < n; i++) body[i] ^= mask[i & 3]; buf = buf.subarray(o + 4 + n)
      if (op === 8) { c.end(); return } if (op === 9) { frame(10, body); continue } if (op === 10) continue; parts.push(body); if (parts.reduce((a, b) => a + b.length, 0) > MAX) { sock.destroy(); return } if (fin) { const s = Buffer.concat(parts).toString(); parts = []; let m; try { m = JSON.parse(s) } catch { continue } if (m && typeof m === 'object') c.on(m) }
    }
  })
  const bye = () => { if (!open) return; open = false; clearInterval(beat); c.gone() }; sock.on('close', bye); sock.on('error', bye); sock.on('end', bye)
}
const make = () => { const s = http.createServer(handle); s.on('upgrade', upgrade); return s }, listen = (s, p, h) => new Promise((ok, no) => { s.once('error', no); s.listen(p, h, () => { s.off('error', no); ok() }) })
/** let the rest of the network in */
async function widen() { if (wide) return; wide = []; for (const a of addresses()) { const s = make(); try { await listen(s, port, a); wide.push(s) } catch { } } if (!wide.length) { wide = null; throw new Error('no network') } console.log('\nOpen to your network. Friends can go to:'); for (const a of addresses()) console.log(`   http://${a}:${port}`); console.log('If Windows asks, allow Node.js on private networks.\n') }
const show = u => { if (process.argv.includes('--no-open')) return; if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '""', u], { windowsHide: true, detached: true, stdio: 'ignore' }).unref(); else spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [u], { detached: true, stdio: 'ignore' }).unref() }

// ---- a public link, by way of Cloudflare
const finder = () => [...(process.env.PATH || '').split(path.delimiter), process.env['ProgramFiles(x86)'] + '/cloudflared', process.env.ProgramFiles + '/cloudflared', process.env.LOCALAPPDATA + '/Microsoft/WinGet/Links', '/usr/local/bin', '/opt/homebrew/bin'].flatMap(d => [path.join(d, 'cloudflared.exe'), path.join(d, 'cloudflared')]).find(f => { try { return fs.statSync(f).isFile() } catch { return false } })
let tube = null; const nap = t => new Promise(r => setTimeout(r, t))
async function tunnel(tries = 0) {
  const exe = finder(); if (!exe) { console.log('\nCloudflare\'s tunnel program is not installed. Install it with:\n   winget install Cloudflare.cloudflared\nthen open this file again.'); process.exit(1) }
  if (!tries) console.log('Asking Cloudflare for a public link. This takes a few seconds...'); let at = null, up = false, tail = ''; tube = spawn(exe, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] })
  tube.stderr.on('data', d => { tail = (tail + d).slice(-6000); at ??= tail.match(/https:\/\/((?!api\.)[a-z0-9-]+\.trycloudflare\.com)/)?.[1] || null; if (/Registered tunnel connection/.test(tail) && at && !up) { up = true; ready(at) } })
  tube.on('error', e => console.log('The tunnel could not start:', e.message)); tube.on('exit', async () => { const was = link; link = null; tube = null; if (closing) return; if (tries >= 4) { console.log('\nCloudflare did not give a link. Check your internet connection, or a firewall or VPN that may block it, then open this file again.\nThe last thing it said:\n' + tail.trim().split('\n').slice(-4).join('\n')); return } console.log(was ? '\nThe link was lost. Asking for a new one: your friends will need it.' : 'No answer yet. Trying again...'); await nap(3000); tunnel(tries + (was ? 0 : 1) || 1) })
}
async function ready(at) {
  link = at; for (let i = 0; i < 12; i++) { await nap(i ? 1500 : 2500); if (await fetch(`https://${at}/api/ping`, { signal: AbortSignal.timeout(4000) }).then(r => r.json()).then(j => j.game === 'undertoll').catch(() => false)) break }
  console.log(`\n============================================================\n  Undertoll is online. Your friends can join at:\n\n     https://${at}\n\n  The game opens a room for you and shows a link with the room\n  code already in it. Send them that one.\n\n  Anyone who has the link can open the game. Keep this window\n  open while you play. Close it to stop sharing.\n============================================================\n`); show(`http://localhost:${port}/?host=1`)
}
let closing = false; for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) try { process.on(s, () => { closing = true; tube?.kill(); process.exit(0) }) } catch { } process.on('exit', () => { closing = true; tube?.kill() })

const server = make()
if (HOSTED) {
  // the models are kept in Git LFS; without it a copy of the project holds only short text notes in their place
  if (fs.readFileSync(path.join(HERE, 'assets/world/fir.pak')).subarray(0, 40).toString().startsWith('version https://git-lfs')) { console.error('The models were not downloaded: Game/assets holds Git LFS pointers instead of files. Check the Git LFS allowance of the GitHub account, then deploy again.'); process.exit(1) }
  await listen(server, port, '0.0.0.0'); console.log(`Undertoll is running on port ${port}`)
} else {
  for (let i = 0; ; i++) {
    try { await listen(server, port, '127.0.0.1'); break } catch (e) {
      if (e.code !== 'EADDRINUSE' || i > 12) throw e; if (TUNNEL && i === 0) { console.log('Undertoll is already open in another window. Close that black window first, then open this file again.'); process.exit(1) } const same = await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(700) }).then(r => r.json()).then(j => j.game === 'undertoll').catch(() => false)
      if (same && !process.argv.includes('--no-open')) { console.log('Undertoll is already running. Opening it.'); show(`http://localhost:${port}/`); setTimeout(() => process.exit(0), 800); await new Promise(() => { }) } port++
    }
  }
  console.log(`Undertoll is running at http://localhost:${port}\nKeep this window open while you play. Close it to stop.`); if (process.argv.includes('--lan')) await widen().catch(() => { }); if (TUNNEL) tunnel(); else show(`http://localhost:${port}/`)
}
