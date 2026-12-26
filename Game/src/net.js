// Playing together: a room on the host's computer, or on the website, that passes messages between everyone in it.
/** true on a public website, false on your own computer or network */
export const ONLINE = !/^(localhost|[\d.]+)$/.test(location.hostname)
export class Net {
  constructor() { this.ws = null; this.id = 1; this.peers = new Map(); this.host = true; this.code = ''; this.q = []; this.to = new Map(); this.get = () => { }; this.left = () => { }; this.came = () => { }; this.over = () => { }; this.off = new Map(); this.t = 0; this.ping = 0 }
  get on() { return !!this.ws && this.ws.readyState === 1 && !!this.code }
  get size() { return this.on ? this.peers.size + 1 : 1 }
  /** open a room, or walk into one. where: 'host:port' of the computer that runs it */
  enter({ code, name, where }) {
    this.leave(); return new Promise((ok, no) => {
      let ws; try { ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${where || location.host}/room`) } catch { no(new Error('That address does not look right.')); return } const late = setTimeout(() => { no(new Error('No answer from that address.')); ws.close() }, 8000); this.ws = ws
      ws.onopen = () => ws.send(JSON.stringify(code ? { t: 'join', c: code, n: name } : { t: 'host', n: name })); ws.onerror = () => { clearTimeout(late); no(new Error(ONLINE ? 'Could not reach the server. Wait a moment, then try again.' : 'Could not reach the host. Check the address, and that both computers are on the same network.')) }
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data) } catch { return } if (m.t === 'in') { clearTimeout(late); this.id = m.id; this.code = m.c; this.host = m.id === m.host; this.hostId = m.host; this.peers = new Map(m.peers.map(p => [p.id, { ...p }])); ok(m) } else if (m.t === 'no') { clearTimeout(late); no(new Error(m.why)); ws.close() } else if (m.t === '+') { this.peers.set(m.id, { id: m.id, n: m.n }); this.came(m) } else if (m.t === '-') { const p = this.peers.get(m.id); this.peers.delete(m.id); this.off.delete(m.id); this.left(m.id, p) } else if (m.t === 'end') { this.why = m.why; ws.close() } else if (m.t === 'm') for (const [k, d] of m.m) this.get(k, d, m.f); else if (m.t === 'pong') this.ping = performance.now() - m.at }
      ws.onclose = () => { clearTimeout(late); const was = this.code; if (this.ws !== ws) return; this.ws = null; this.code = ''; this.peers.clear(); this.id = 1; this.host = true; if (was) this.over(this.why || 'The room has closed.'); this.why = null }
    })
  }
  leave() { const ws = this.ws; if (ws) { this.ws = null; try { ws.close() } catch { } } this.code = ''; this.peers.clear(); this.id = 1; this.host = true; this.q.length = 0; this.to.clear(); this.off.clear() }
  /** queue a message for everyone, or for one */
  send(k, d, to) { if (!this.on) return; if (to) { if (!this.to.has(to)) this.to.set(to, []); this.to.get(to).push([k, d]) } else this.q.push([k, d]) }
  flush() { if (!this.on) return; if (this.q.length) { this.ws.send(JSON.stringify({ t: 'm', m: this.q })); this.q = [] } for (const [to, m] of this.to) this.ws.send(JSON.stringify({ t: 'm', to, m })); this.to.clear() }
  /** another computer's clock, in our own time */
  clock(from, t, now) { let o = this.off.get(from); const d = now - t; if (o === undefined || d < o || d - o > 1) o = d; else o += (d - o) * .04; this.off.set(from, o); return t + o }
  step(dt) { this.t += dt; if (this.t > 2 && this.on) { this.t = 0; this.ws.send(JSON.stringify({ t: 'ping', at: performance.now() })) } }
}
/** ask our own computer to let others on this network in; answers with addresses to share */
export async function openDoor() { const r = await fetch('/api/open', { method: 'POST', headers: { 'x-undertoll': '1' } }); if (!r.ok) throw new Error((await r.text()) || 'Only the computer running the game can host.'); return r.json() }
