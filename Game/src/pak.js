// Reads the game's packed models: one file with geometry, textures, bones and captured motion.
import * as T from 'three'

const nap = t => new Promise(r => setTimeout(r, t))
/** the bytes of a file, asked for again (up to five times, waiting longer each time) when the connection drops or the server is busy */
export async function grab(url) {
  for (let i = 0; ; i++) {
    let why; try { const r = await fetch(url); if (r.ok) return await r.arrayBuffer(); why = new Error(`${url}: ${r.status}`); if (r.status < 500 && r.status !== 429 && r.status !== 408) i = 9 } catch (e) { why = e } if (i >= 4) throw Object.assign(new Error(why.message), { lost: true }); await nap(400 * 2 ** i)
  }
}
const tex = async (bytes, srgb, near) => {
  const t = new T.Texture(await createImageBitmap(new Blob([bytes.slice()]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
  t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb) t.colorSpace = T.SRGBColorSpace
  if (near) { t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false } else t.anisotropy = 4
  t.needsUpdate = true; return t
}
export async function readPak(url, make = m => new T.MeshStandardMaterial(m)) {
  const buf = await grab(url), dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x314b5055) throw new Error('not a pak: ' + url)
  const jl = dv.getUint32(4, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl))), base = 8 + jl
  const bytes = i => new Uint8Array(buf, base + J.images[i].o, J.images[i].l)
  const T8 = { f: Float32Array, b: Int8Array, B: Uint8Array, H: Uint16Array, h: Int16Array, I: Uint32Array }
  const arr = ([t, o, n]) => new T8[t](buf, base + o, n)
  const mats = await Promise.all(J.mats.map(async m => {
    const near = m.palette, [map, normalMap, orm, emissiveMap] = await Promise.all([m.base !== undefined && tex(bytes(m.base), true, near), m.normal !== undefined && tex(bytes(m.normal), false), m.orm !== undefined && tex(bytes(m.orm), false, near), m.emit !== undefined && tex(bytes(m.emit), true, near)])
    const o = { name: m.name, color: m.color ? new T.Color().setRGB(...m.color) : 0xffffff, metalness: m.metal ?? 1, roughness: m.rough ?? 1, side: m.double ? T.DoubleSide : T.FrontSide, vertexColors: !!m.vcol }
    if (map) o.map = map; if (normalMap) o.normalMap = normalMap; if (orm) { o.roughnessMap = o.metalnessMap = orm; if (!near) { o.aoMap = orm; o.aoMapIntensity = 1 } }
    if (emissiveMap) { o.emissiveMap = emissiveMap; o.emissive = 0xffffff; o.emissiveIntensity = m.glow || 1 } else if (m.emissive) { o.emissive = new T.Color().setRGB(...m.emissive); o.emissiveIntensity = m.glow || 1 }
    if (m.cut) o.alphaTest = m.cut; return make(o, m)
  }))
  const geos = J.meshes.map(m => {
    const g = new T.BufferGeometry(), a = (k, s, n = false) => m[k] && new T.BufferAttribute(arr(m[k]), s, n)
    g.setAttribute('position', a('pos', 3)); g.setAttribute('normal', a('nrm', 4, true)); if (m.uv) g.setAttribute('uv', a('uv', 2)); if (m.col) g.setAttribute('color', a('col', 4, true))
    if (m.ji) { g.setAttribute('skinIndex', a('ji', 4)); g.setAttribute('skinWeight', a('jw', 4, true)) }
    g.setIndex(new T.BufferAttribute(arr(m.idx), 1)); if (m.ji) { g.boundingBox = new T.Box3(new T.Vector3(...J.box[0]), new T.Vector3(...J.box[1])); g.boundingSphere = g.boundingBox.getBoundingSphere(new T.Sphere()) } else { g.computeBoundingBox(); g.computeBoundingSphere() } return g
  })
  const clips = {}; for (const [k, c] of Object.entries(J.clips || {})) clips[k] = { ...c, hips: arr(c.hips), q: arr(c.q) }
  const bakes = {}; for (const [k, c] of Object.entries(J.bakes || {})) { const tr = {}; for (const [b, t] of Object.entries(c.tr)) { tr[b] = {}; for (const [ch, d] of Object.entries(t)) tr[b][ch] = arr(d) } bakes[k] = { ...c, tr } }
  return { ...J, geos, mats, clips, bakes, tris: J.meshes.reduce((s, m) => s + m.idx[2] / 3, 0) }
}
/** a fresh copy of a packed model: { root, meshes, bones: Map(name -> Bone) } */
export function spawn(P, mats = P.mats) {
  const root = new T.Group(), out = { root, meshes: [], bones: new Map(), P }; root.name = P.name
  if (!P.bones) { out.nodes = {}; P.meshes.forEach((m, i) => { const o = new T.Mesh(P.geos[i], mats[m.mat]); o.name = m.name; out.meshes.push(o); let to = root; if (m.node) { to = out.nodes[m.node]; if (!to) { to = out.nodes[m.node] = new T.Group(); to.position.set(...m.at); root.add(to) } } to.add(o) }); return out }
  const heads = new Map(P.bones.map(b => [b.name, b.head]))
  const list = P.bones.map(b => { const o = new T.Bone(); o.name = b.name; out.bones.set(b.name, o); const h = b.parent ? heads.get(b.parent) : [0, 0, 0]; o.position.set(b.head[0] - h[0], b.head[1] - h[1], b.head[2] - h[2]); (b.parent ? out.bones.get(b.parent) : root).add(o); return o })
  const sk = out.skeleton = new T.Skeleton(list, P.bones.map(b => new T.Matrix4().makeTranslation(-b.head[0], -b.head[1], -b.head[2])))
  P.meshes.forEach((m, i) => { const o = new T.SkinnedMesh(P.geos[i], mats[m.mat]); o.name = m.name; o.bind(sk, new T.Matrix4()); o.frustumCulled = false; out.meshes.push(o); root.add(o) })
  return out
}