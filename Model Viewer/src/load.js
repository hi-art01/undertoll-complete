// Reads any supported file into { root, clips, notes, units, missing }.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js'
import { ColladaLoader } from 'three/addons/loaders/ColladaLoader.js'
import { ThreeMFLoader } from 'three/addons/loaders/3MFLoader.js'
import { unzipSync } from 'three/addons/libs/fflate.module.js'
import { TGALoader } from 'three/addons/loaders/TGALoader.js'

const decoders = new URL('decoders/', document.baseURI).href, plain = s => { try { return decodeURIComponent(s) } catch { return s } }, base = n => plain(n).split(/[\\/]/).pop().toLowerCase(), text = b => new TextDecoder().decode(b)
let draco, ktx

/** The file's bytes, with progress from 0 to 1. */
export async function bytes(src, tick = () => {}, signal) {
  if (src.file) { const b = await src.file.arrayBuffer(); tick(1); return b }
  const r = await fetch(src.url, { signal }); if (!r.ok) throw new Error(r.status === 404 ? 'The file is no longer in the folder.' : `The file could not be read (${r.status}).`)
  const all = Number(r.headers.get('content-length')) || src.size || 0, parts = [], rd = r.body.getReader(); let n = 0
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; if (all) tick(Math.min(1, n / all)) }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length } return out.buffer
}

const plainName = /mixamo\.com|^take[ _]?\d+|^armature\b|^animation(_?\d+)?$|^default$|^$/i
const tidyClips = (clips, name) => {
  const real = clips.filter(c => c.tracks.length && c.duration > 0.01), generic = real.filter(c => plainName.test(c.name))
  generic.forEach((c, i) => { c.name = name + (generic.length > 1 ? ` ${i + 1}` : '') }); return real
}
/** Older formats carry Phong materials, which ignore the surroundings. Give them a physically based equivalent. */
const modern = m => {
  if (!m || !(m.isMeshPhongMaterial || m.isMeshLambertMaterial)) return m
  const n = new T.MeshStandardMaterial({ name: m.name, color: m.color, map: m.map, normalMap: m.normalMap, bumpMap: m.bumpMap, bumpScale: m.bumpScale, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, aoMap: m.aoMap, alphaMap: m.alphaMap, alphaTest: m.alphaTest, vertexColors: m.vertexColors, flatShading: m.flatShading, side: m.side, opacity: m.opacity, metalness: 0, roughness: m.isMeshPhongMaterial ? T.MathUtils.clamp(Math.sqrt(2 / ((m.shininess || 0) + 2)), 0.35, 1) : 0.9 })
  if (m.normalScale) n.normalScale.copy(m.normalScale); n.transparent = m.opacity < 1 || !!m.alphaMap; m.dispose(); return n
}
const modernise = root => { const seen = new Map(), get = m => { if (!seen.has(m)) seen.set(m, modern(m)); return seen.get(m) }; root.traverse(o => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(get) : get(o.material) }) }

/** the length unit a 3MF file is written in, which the loader itself does not pass on */
const unit3mf = data => { const z = unzipSync(new Uint8Array(data), { filter: f => /^\/?3D\/[^/]+\.model$/i.test(f.name) }), first = Object.values(z)[0]; return first && /<model[^>]*\bunit\s*=\s*["'](\w+)/.exec(text(first.subarray(0, 4000)))?.[1] }

export async function load(src, options = {}) {
  const missing = new Set(); try { return await read(src, options, missing) } catch (e) { const m = [...missing]; if (m.length && src.file) throw new Error(`It needs ${m.slice(0, 3).join(', ')}${m.length > 3 ? ' and more' : ''}. Open ${m.length > 1 ? 'them' : 'it'} together with the model.`); throw e }
}
async function read(src, { tick, signal, renderer }, missing) {
  const name = src.name, ext = src.ext, blobs = [], manager = new T.LoadingManager()
  let open = 0, wake; manager.itemStart = (f => u => { open++; f(u) })(manager.itemStart); manager.itemEnd = (f => u => { open--; f(u); if (!open) wake?.() })(manager.itemEnd)
  manager.onError = u => { if (!/^(blob|data):/.test(u)) missing.add(base(u)) }
  // Files opened from disk have no folder to look in, so match what they ask for by name among the files opened with them.
  if (src.file) manager.setURLModifier(u => {
    if (/^(blob|data):/.test(u) || u.startsWith(decoders)) return u
    const f = src.beside?.get(base(u)); if (!f) { missing.add(base(u)); return 'data:application/octet-stream;base64,' }
    const b = URL.createObjectURL(f); blobs.push(b); return b
  })
  manager.addHandler(/\.tga$/i, new TGALoader(manager))
  const data = await bytes(src, tick, signal), at = src.url ? src.url.slice(0, src.url.lastIndexOf('/') + 1) : ''
  let root, clips = [], notes = null, units = 'm', scale = 1, zUp = false
  const solid = (g, colours) => { if (!g.attributes.normal) g.computeVertexNormals(); return new T.Mesh(g, new T.MeshStandardMaterial({ color: colours ? '#ffffff' : '#a9aca9', roughness: 0.65, vertexColors: colours, side: T.DoubleSide })) }
  if (ext === 'glb' || ext === 'gltf') {
    const l = new GLTFLoader(manager); draco ||= new DRACOLoader().setDecoderPath(decoders + 'draco/'); l.setDRACOLoader(draco); l.setMeshoptDecoder(MeshoptDecoder)
    if (renderer) { ktx ||= new KTX2Loader().setTranscoderPath(decoders + 'basis/').detectSupport(renderer); l.setKTX2Loader(ktx) }
    const g = await l.parseAsync(ext === 'gltf' ? text(data) : data, at); root = g.scene || g.scenes?.[0]; clips = g.animations; notes = g.asset?.extras || null
    if (!root) throw new Error('The file has no scene in it.')
  } else if (ext === 'fbx') { root = new FBXLoader(manager).parse(data, at); clips = root.animations || []; scale = (root.userData.unitScaleFactor || 1) / 100 }
  else if (ext === 'obj') {
    const t = text(data), l = new OBJLoader(manager), lib = /^\s*mtllib\s+(.+?)\s*$/m.exec(t)?.[1]; units = 'units'
    if (lib) {
      const f = src.file ? src.beside?.get(base(lib)) : null, m = f ? await f.text() : src.url ? await fetch(at + encodeURI(lib), { signal }).then(r => r.ok ? r.text() : null, () => null) : null
      if (m) { const c = new MTLLoader(manager).parse(m, at); c.preload(); l.setMaterials(c) } else missing.add(base(lib))
    }
    root = l.parse(t)
  } else if (ext === 'stl') { const g = new STLLoader(manager).parse(data); root = solid(g, !!g.hasColors); units = 'units'; zUp = true }
  else if (ext === 'ply') { const g = new PLYLoader(manager).parse(data), c = !!g.attributes.color; units = 'units'; root = g.index ? solid(g, c) : new T.Points(g, new T.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: c, color: c ? '#ffffff' : '#30403d' })) }
  else if (ext === 'dae') { const c = new ColladaLoader(manager).parse(text(data), at); root = c.scene; clips = root.animations || c.animations || [] }
  else if (ext === '3mf') { root = new ThreeMFLoader(manager).parse(data); scale = { micron: 1e-6, millimeter: 0.001, centimeter: 0.01, inch: 0.0254, foot: 0.3048, meter: 1 }[unit3mf(data)] || 0.001; zUp = true }
  else throw new Error(`.${ext} files are not supported.`)
  if (open) await Promise.race([new Promise(r => { wake = r }), new Promise(r => setTimeout(r, 12000))])
  if (ext !== 'glb' && ext !== 'gltf') modernise(root)
  // FBX says centimetres by default, even when the character inside was built in metres. Believe it only if the result is a sensible size.
  if (ext === 'fbx' && scale !== 1) { root.updateMatrixWorld(true); const s = new T.Box3().setFromObject(root).getSize(new T.Vector3()), big = Math.max(s.x, s.y, s.z); if (big * scale < 0.08 && big > 0.2) scale = 1 }
  let any = false; root.traverse(o => { if (o.isMesh || o.isPoints || o.isLine) any = true; if (o.isLight || o.isCamera) o.visible = false })
  const holder = new T.Group(); if (zUp) root.rotation.x = -Math.PI / 2; if (scale !== 1) root.scale.multiplyScalar(scale); holder.add(root)
  return { root, holder, any, clips: tidyClips(clips, name), notes, units, missing: [...missing], done: () => blobs.forEach(b => URL.revokeObjectURL(b)) }
}
