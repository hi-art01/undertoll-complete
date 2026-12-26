// The page: library, panels, playback bar, opening files.
import { Stage, LIGHTS, MODES } from './stage.js'
import { load } from './load.js'
import { FORMATS, extOf, keyOf } from './shared.js'

const $ = s => document.querySelector(s), served = location.protocol.startsWith('http')
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const k in props) k in e && k !== 'list' ? e[k] = props[k] : e.setAttribute(k, props[k]); e.append(...kids.filter(k => k != null)); return e }
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('viewer.' + k)) ?? d } catch { return d } }, set: (k, v) => { try { localStorage.setItem('viewer.' + k, JSON.stringify(v)) } catch { /* private window */ } } }
const nf = new Intl.NumberFormat('en'), size = b => b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0)} MB`
const later = window.requestIdleCallback || (f => setTimeout(f, 200))

let stage
try { stage = new Stage($('#view'), sync) } catch (e) { $('#empty').hidden = false; $('#empty h2').textContent = 'This browser cannot show 3D'; $('#empty p').textContent = 'The viewer needs WebGL 2. Try Chrome, Edge or Firefox with graphics acceleration turned on.'; throw e }

// ---- library
let items = [], opened = [], rootName = '', current = null, job = null, shut = new Set(store.get('shut', []))
const describe = (path, extra) => { const parts = path.split('/'), file = parts.pop(); return { path, dir: parts.join('/'), name: file.replace(/\.[^.]+$/, ''), ext: extOf(file), ...extra } }
const all = () => [...opened, ...items]

async function refresh(first) {
  if (!served) return
  const r = await fetch('api/library').then(r => r.json()).catch(() => null); if (!r) return
  const old = new Map(items.map(i => [i.path, i])), next = r.items.map(i => { const o = old.get(i.path); return o && o.key === i.key ? o : describe(i.path, { ...i, url: 'files/' + i.path.split('/').map(encodeURIComponent).join('/'), pic: i.thumb ? `thumbs/${i.key}.webp` : null }) })
  const changed = first || next.length !== items.length || next.some((n, i) => n !== items[i]); rootName = r.root; items = next; if (changed) list()
  if (current && !current.file) { const n = items.find(i => i.path === current.path); if (n && n !== current) show(n, { keep: true, quiet: true }) } // the file was saved again
}

function list() {
  const words = $('#search').value.toLowerCase().split(/\s+/).filter(Boolean), hit = i => words.every(w => `${i.dir}/${i.name}.${i.ext}`.toLowerCase().includes(w)), groups = new Map()
  for (const i of all()) if (hit(i)) { const k = i.file && !i.root ? '\u0001' : i.dir; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i) }
  const top = k => k.split('/')[0], fresh = new Map(); for (const i of items) fresh.set(top(i.dir), Math.max(fresh.get(top(i.dir)) || 0, i.mtime || 0))
  // newest work first, folders of one set kept together
  const keys = [...groups.keys()].sort((a, b) => (b === '\u0001') - (a === '\u0001') || (fresh.get(top(b)) || 0) - (fresh.get(top(a)) || 0) || a.localeCompare(b, undefined, { numeric: true }))
  const box = $('#list'), y = box.scrollTop; box.replaceChildren(...keys.map((k, n) => {
    const found = groups.get(k), open = words.length > 0 || !shut.has(k), id = 'g' + n, [head, ...rest] = k === '\u0001' ? ['Opened files'] : k ? k.split('/') : [rootName || 'Folder']
    const b = el('button', { ariaExpanded: String(open), 'aria-controls': id }, head, rest.length ? el('span', {}, rest.join(' / ')) : null, el('i', {}, String(found.length)))
    const tiles = el('div', { className: 'tiles', id, hidden: !open }, ...found.map(tile)); b.onclick = () => { shut.has(k) ? shut.delete(k) : shut.add(k); store.set('shut', [...shut]); tiles.hidden = shut.has(k); b.ariaExpanded = String(!tiles.hidden) }
    return el('section', { className: 'group' }, b, tiles)
  }))
  if (!keys.length) box.append(el('p', {}, words.length ? `Nothing matches “${$('#search').value.trim()}”.` : served ? 'There are no 3D models in this folder yet.' : 'Open a folder to list its models here.')); box.scrollTop = y
}
function tile(i) {
  const pic = el('div'), b = el('button', { className: 'tile', title: `${i.path}\n${size(i.size)}`, ariaCurrent: String(i === current) }, pic, el('b', {}, i.name)); b.onclick = () => { show(i); closeSheets() }; i.tile = b; paint(i); seen.observe(b); b.item = i; return b
}
function paint(i) {
  const pic = i.tile?.firstChild; if (!pic) return; if (!i.pic) { pic.replaceChildren('.' + i.ext); return }
  const m = el('img', { alt: '', loading: 'lazy', decoding: 'async', src: i.pic }); m.onerror = () => { i.pic = null; paint(i); want(i) }; pic.replaceChildren(m)
}
const mark = () => all().forEach(i => { if (i.tile) i.tile.ariaCurrent = String(i === current) })

// ---- previews for models that have none yet, made one at a time while nothing else is going on
const queue = new Set(), seen = new IntersectionObserver(es => es.forEach(e => { const i = e.target.item; if (e.isIntersecting && !i.pic) want(i); else queue.delete(i) }), { root: $('#list'), rootMargin: '100px' })
let active = 0, making = false, touched = 0; for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(e, () => { touched = performance.now() }, { passive: true })
const want = i => { if (!i.tried && i.size < 80e6) queue.add(i) }
setInterval(async () => {
  if (making || active || document.hidden || performance.now() - touched < 1200) return; const i = queue.values().next().value; if (!i) return; queue.delete(i); i.tried = true; making = true
  try { const m = await load(i, { renderer: stage.r }); if (m.any && !active) await keepPic(i, m); stage.drop(m) } catch { /* it will say why when it is opened */ } making = false
}, 400)
async function keepPic(i, model) {
  const b = await stage.thumb(model); if (!b) return; i.pic = URL.createObjectURL(b); paint(i)
  if (served && !i.file) fetch(`api/thumb?key=${i.key}`, { method: 'POST', body: b }).catch(() => {})
}

// ---- opening a model
async function show(i, { keep = false, quiet = false } = {}) {
  job?.abort(); const me = job = new AbortController(), wait = setTimeout(() => { if (job === me) $('#load').hidden = false }, 180); active++; stage.busy = true; $('#load p').textContent = `Opening ${i.name}`; $('#load .bar i').style.setProperty('--p', 0); if (!quiet) hush(); $('#empty').hidden = true
  try {
    const m = await load(i, { signal: me.signal, renderer: stage.r, tick: p => { if (job === me) { $('#load .bar i').style.setProperty('--p', p); if (p >= 1) $('#load p').textContent = `Preparing ${i.name}` } } })
    if (job !== me) return stage.drop(m); if (!m.any && !m.clips.length) throw new Error('There is nothing to show in this file.')
    if (!m.any) { stage.drop(m); throw new Error('This file only holds an animation. Open its character first, then use “Add animations from a file”.') }
    current = i; hush(); stage.setModel(m, { keep }); stage.busy = false; about(m); if (!keep) { room(); stage.frame(stage.view, false) } mark(); if (!keep) i.tile?.scrollIntoView({ block: 'nearest' }); document.title = `${i.name} · Model Viewer`
    if (!i.file) { history.replaceState(null, '', '#' + i.path.split('/').map(encodeURIComponent).join('/')); store.set('last', i.path) }
    if (m.missing.length) say(`Shown without ${m.missing.length === 1 ? 'a file it asks for' : `${m.missing.length} files it asks for`}: ${m.missing.slice(0, 4).join(', ')}${m.missing.length > 4 ? '…' : ''}.${i.file ? ' Open them together with the model.' : ''}`)
    if (!i.pic) later(() => { if (current === i && stage.model === m) keepPic(i, m) })
  } catch (e) {
    if (e.name === 'AbortError' || job !== me) return; console.error(e); stage.busy = false; say(`${i.name}.${i.ext} could not be opened. ${/[.!]$/.test(e.message) && e.message.length < 160 ? e.message : 'The file may be damaged or use a feature this viewer does not know.'}`); if (!stage.model) empty()
  } finally { active--; clearTimeout(wait); if (job === me) { $('#load').hidden = true; stage.busy = false } }
}
function about(m) {
  const f = stage.facts(), i = current, d = f.size.map(v => v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(3) : v.toPrecision(2)), rows = [['Width', `${d[0]} ${m.units}`], ['Height', `${d[1]} ${m.units}`], ['Depth', `${d[2]} ${m.units}`]]
  if (f.tris) rows.push(['Triangles', nf.format(Math.round(f.tris))]); if (f.points) rows.push(['Points', nf.format(f.points)]); rows.push(['Vertices', nf.format(f.verts)], ['Meshes', nf.format(f.meshes)], ['Materials', nf.format(f.materials.size)]); if (f.bones) rows.push(['Bones', nf.format(f.bones)]); rows.push(['File', `${i.ext.toUpperCase()}, ${size(i.size)}`])
  $('#facts').replaceChildren(...rows.flatMap(([a, b]) => [el('dt', {}, a), el('dd', {}, b)])); $('#details').hidden = false; const note = typeof m.notes?.note === 'string' ? m.notes.note : ''; $('#notes').textContent = note; $('#notes').hidden = !note
  $('#title').hidden = false; $('#title h2').textContent = i.name; $('#title p').textContent = i.file && !i.root ? 'Opened from your computer' : i.dir.split('/').join(' / ') || rootName; $('#bonesRow').classList.toggle('off', !f.bones); $('#bonesRow input').disabled = !f.bones; $('#addClips').hidden = !f.bones && !m.clips.length
  const tex = [...f.textures.values()].filter(t => t.image?.width); $('#texBox').hidden = !tex.length; $('#textures').replaceChildren(...tex.slice(0, 48).map(t => {
    const c = el('canvas', { width: 144, height: 144 }), slots = [...t.slots].join(', '), res = `${t.image.width} × ${t.image.height}`; draw(c, t, 144, 144); const b = el('button', { title: `${slots}, ${res}` }, c, slots, el('br'), res); b.onclick = () => { const k = Math.min(1, 2048 / Math.max(t.image.width, t.image.height)), big = $('#texture canvas'); big.width = t.image.width * k; big.height = t.image.height * k; draw(big, t, big.width, big.height); $('#texture figcaption').textContent = `${slots}, ${res}${t.texture.name ? `, ${t.texture.name}` : ''}`; $('#texture').showModal() }; return b
  })); clips()
}
const room = () => { const p = $('#player'), t = $('#title'); stage.inset = { top: t.hidden ? 0 : t.offsetTop + t.offsetHeight, bottom: p.hidden ? 12 : $('#stage').clientHeight - p.offsetTop } }; addEventListener('resize', () => room())
const draw = (c, t, w, h) => { try { c.getContext('2d').drawImage(t.image, 0, 0, w, h) } catch { /* compressed for the graphics card, so it has no plain picture */ } }

// ---- playback bar
let drawn = -1
function clips() {
  $('#stillRow').hidden = !stage.travel
  const m = stage.model, on = !!m?.clips.length; $('#player').hidden = !on; if (!on) return; $('#clips').hidden = m.clips.length < 2 && /^(turn|animation)?$/i.test(m.clips[0].name)
  $('#clips').replaceChildren(...m.clips.map(c => { const b = el('button', { ariaPressed: String(c === stage.clip) }, c.name || 'Animation'); b.onclick = () => { stage.play(c.name); clips(); $('#time').focus({ preventScroll: true }) }; return b })); $('#clips [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); drawn = -1
}
function sync() {
  if (!stage?.clip) return; const t = stage.action.time, d = stage.clip.duration, k = t + (stage.playing ? 1000 : 0); if (k === drawn) return; drawn = k
  const r = $('#time'); r.max = d; r.value = t; r.style.setProperty('--p', `${t / d * 100}%`); $('#clock').textContent = `${t.toFixed(2)} / ${d.toFixed(2)} s`; const b = $('#play'), l = stage.playing ? 'Pause' : 'Play'; if (b.ariaLabel !== l) { b.ariaLabel = l; b.querySelector('use').setAttribute('href', stage.playing ? '#i-pause' : '#i-play') }
}
$('#play').onclick = () => stage.toggle(); $('#time').oninput = e => stage.seek(+e.target.value); $('#speed').onchange = e => { stage.speed = +e.target.value }
$('#loop').onclick = e => { stage.setLoop(!stage.loop); e.currentTarget.ariaPressed = String(stage.loop) }
const nudge = n => { if (stage.clip) stage.seek(stage.action.time + n / 30) }

// ---- look
const pressed = (box, key, val) => box.querySelectorAll('button').forEach(b => { b.ariaPressed = String(b.dataset[key] === val) })
const mode = m => { stage.setMode(m); pressed($('#modes'), 'mode', m) }
Object.entries(MODES).forEach(([k, n], j) => { const b = el('button', {}, n, el('kbd', {}, String(j + 1))); b.dataset.mode = k; b.onclick = () => mode(k); $('#modes').append(b) })
const light = k => { stage.light(k); const L = LIGHTS[stage.lightName]; $('#stage').dataset.tone = L.tone; pressed($('#lights'), 'light', stage.lightName); store.set('light', stage.lightName) }
Object.entries(LIGHTS).forEach(([k, L]) => { const b = el('button', {}, L.name); b.dataset.light = k; b.dataset.tone = L.tone; b.style.background = `linear-gradient(160deg, ${L.bg[0]}, ${L.bg[1]})`; b.onclick = () => light(k); $('#lights').append(b) })
const slide = (id, f, text) => { const r = $(id), go = () => { const v = +r.value; r.style.setProperty('--p', `${(v - r.min) / (r.max - r.min) * 100}%`); r.nextElementSibling.textContent = text(v); f(v) }; r.oninput = go; r.ondblclick = () => { r.value = 0; go() }; go() }
slide('#angle', v => { stage.angle = v; stage.aimLights() }, v => `${v}°`); slide('#expo', v => { stage.expo = v; stage.aimLights() }, v => (v > 0 ? '+' : '') + +v.toFixed(2))
document.querySelectorAll('[data-show]').forEach(c => { c.onchange = () => { const k = c.dataset.show; stage.show[k] = c.checked; if (k === 'bones') stage.setBones(c.checked); else stage.place(); if (k === 'still') { stage.carry(); stage.stir() } if (k === 'person' && !stage.touched) stage.frame(stage.view); stage.dirty = true } })
const flip = k => { const c = $(`[data-show=${k}]`); if (!c.disabled) { c.checked = !c.checked; c.onchange() } }
document.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => stage.frame(b.dataset.view.split(',').map(Number)) })
stage.ctl.addEventListener('start', () => { stage.touched = true })
$('#upright').onclick = () => { stage.turnUp(); if (stage.model) about(stage.model) }

// ---- pictures
document.querySelectorAll('[data-shot]').forEach(b => { b.onclick = async () => { $('#shots').hidePopover(); if (!stage.model) return; const p = await stage.picture(b.dataset.shot === 'clear'), a = el('a', { href: URL.createObjectURL(p), download: `${current.name}.png` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) } })
$('#texture button').onclick = () => $('#texture').close(); $('#texture').onclick = e => { if (e.target === e.currentTarget) e.currentTarget.close() }

// ---- opening files and folders from the computer
const say = t => { $('#note p').textContent = t; $('#note').hidden = false }, hush = () => { $('#note').hidden = true }; $('#note button').onclick = hush
function empty() { $('#empty').hidden = false; $('#title').hidden = $('#player').hidden = true; $('#empty p').textContent = served ? `Pick one from the list, or drop a file here. These formats open: ${FORMATS.join(', ')}.` : 'Drop files here, or choose the folder your models are in to list them all. To have that happen by itself, start the viewer with “Open Model Viewer”.' }
function take(files, { folder = false } = {}) {
  const beside = new Map(files.map(f => [f.name.toLowerCase(), f])), made = files.filter(f => FORMATS.includes(extOf(f.name))).map(f => { const rel = folder ? (f.webkitRelativePath || f.rel || f.name).split('/').slice(1).join('/') || f.name : f.name, key = keyOf(rel, f.size, f.lastModified); return describe(rel, { file: f, beside, size: f.size, mtime: f.lastModified, key, root: folder, pic: folder && !served ? `thumbs/${key}.webp` : null }) })
  if (!made.length) return say(files.length ? `None of those files are 3D models. These formats open: ${FORMATS.join(', ')}.` : 'That folder is empty.')
  if (folder && !served) { items = made.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true })); rootName = (files[0].webkitRelativePath || files[0].rel || '').split('/')[0] } else { made.forEach(m => { m.root = false; m.dir = '' }); opened = [...made, ...opened.filter(o => !made.some(m => m.name === o.name && m.ext === o.ext))] } $('#search').value = ''; list(); show(made[0])
}
const pick = id => () => { $(id).value = ''; $(id).click() }; $('#pick').accept = [...FORMATS.map(f => '.' + f), '.bin', '.mtl', '.png', '.jpg', '.jpeg', '.webp', '.tga'].join(); $('#pick').onchange = e => take([...e.target.files]); $('#pickDir').onchange = e => take([...e.target.files], { folder: true })
$('#open').onclick = pick('#pick'); $('#folder').onclick = pick('#pickDir'); $('#addClips').onclick = pick('#pickClips')
$('#pickClips').onchange = async e => {
  const f = e.target.files[0]; if (!f || !stage.model) return; hush()
  try { const m = await load(describe(f.name, { file: f, beside: new Map(), size: f.size })), got = stage.addClips(m.clips); stage.drop(m); if (got.length) { stage.play(got[0].name); clips() } else say(m.clips.length ? `The animations in ${f.name} are for a different skeleton.` : `${f.name} has no animations in it.`) } catch (x) { console.error(x); say(`${f.name} could not be opened.`) }
}
const crawl = async (e, at = '') => { if (e.isFile) return new Promise((ok, no) => e.file(f => { f.rel = at + f.name; ok([f]) }, no)); const r = e.createReader(), out = []; for (;;) { const b = await new Promise((ok, no) => r.readEntries(ok, no)); if (!b.length) break; out.push(...b) } return (await Promise.all(out.map(x => crawl(x, `${at}${e.name}/`)))).flat() }
let over = 0; const isFiles = e => e.dataTransfer?.types.includes('Files')
addEventListener('dragenter', e => { if (isFiles(e)) { over++; $('#drop').hidden = false } }); addEventListener('dragleave', e => { if (isFiles(e) && --over <= 0) { over = 0; $('#drop').hidden = true } }); addEventListener('dragover', e => { if (isFiles(e)) e.preventDefault() })
addEventListener('drop', async e => { if (!isFiles(e)) return; e.preventDefault(); over = 0; $('#drop').hidden = true; const es = [...e.dataTransfer.items].map(x => x.webkitGetAsEntry?.()).filter(Boolean), flat = [...e.dataTransfer.files]; try { const fs = es.length ? (await Promise.all(es.map(x => crawl(x)))).flat() : flat; take(fs, { folder: es.length === 1 && es[0].isDirectory }) } catch { take(flat) } })

// ---- buttons, keys, small windows
const sheet = id => { const a = $('#' + id), on = !a.classList.contains('shown'); closeSheets(); a.classList.toggle('shown', on) }, closeSheets = () => document.querySelectorAll('aside.shown').forEach(a => a.classList.remove('shown'))
const acts = { fit: () => stage.frame(), panels: () => document.body.classList.toggle('bare'), full: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(), library: () => sheet('library'), inspector: () => sheet('inspector'), open: pick('#pick'), folder: pick('#pickDir') }
document.querySelectorAll('[data-do]').forEach(b => { b.onclick = () => acts[b.dataset.do]() }); document.querySelectorAll('[data-close]').forEach(b => { b.onclick = closeSheets }); $('#view').addEventListener('pointerdown', closeSheets)
const step = n => { const l = [...document.querySelectorAll('.tiles:not([hidden]) .tile')].map(t => t.item), at = l.indexOf(current); if (l.length) show(l[(at + n + l.length) % l.length]) }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || $('#texture').open) return; const t = e.target, typing = t.matches('input[type=search], select'), onButton = t.matches('button, input[type=checkbox]'), range = t.matches('input[type=range]')
  if (e.key === 'Escape') { closeSheets(); hush(); if (t.id === 'search') { t.value = ''; list(); t.blur() } return } if (typing) { if (e.key === 'Enter' && t.id === 'search') { const f = $('.tiles:not([hidden]) .tile'); if (f) show(f.item) } return }
  const k = e.key.toLowerCase(), m = Object.keys(MODES)[+k - 1], go = m ? () => mode(m) : k === ' ' && !onButton ? () => stage.toggle() : (k === 'arrowleft' || k === 'arrowright') && !range ? () => step(k === 'arrowleft' ? -1 : 1) : { f: acts.fit, h: acts.panels, r: () => flip('spin'), p: () => flip('person'), '/': () => { if (matchMedia('(max-width: 1020px)').matches) { closeSheets(); sheet('library') } document.body.classList.remove('bare'); $('#search').focus() }, '?': () => $('#help').togglePopover(), ',': () => nudge(-1), '.': () => nudge(1) }[k]
  if (go) { e.preventDefault(); go() }
})
$('#search').oninput = list; mode('textured'); light(store.get('light', 'overcast'))

// ---- start
const fromLink = () => { let p = ''; try { p = decodeURIComponent(location.hash.slice(1)) } catch { /* not one of ours */ } return items.find(i => i.path === p) }
addEventListener('hashchange', () => { const i = fromLink(); if (i && i !== current) show(i) })
if (served) {
  refresh(true).then(() => { const f = fromLink() || items.find(i => i.path === store.get('last')) || $('.tile')?.item; if (f) show(f); else { list(); empty() } })
  const look = () => { if (!document.hidden) refresh() }; addEventListener('focus', look); setInterval(look, 5000)
} else { $('#folder').classList.replace('soft', 'solid'); $('#open').classList.replace('solid', 'soft'); list(); empty() }
if (new URLSearchParams(location.search).has('test')) Object.assign(window, { viewer: { stage, show, get items() { return items }, get current() { return current }, get queued() { return queue.size + active + (making ? 1 : 0) }, load, keepPic, take } })
