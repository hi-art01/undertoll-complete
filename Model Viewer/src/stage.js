// The 3D side: lights, floor, camera, view modes, playback and pictures. Knows nothing about the page around it.
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import person from './person.glb'

/** bg: middle, edge, floor side of the backdrop. boxes: [colour, strength, position, size] soft lights that also show up in reflections. */
export const LIGHTS = {
  overcast: { name: 'Overcast', tone: 'light', bg: ['#c6cfcc', '#9aa7a3', '#7c8a86'], sky: ['#dfe8ea', '#aab6b6', '#4c524f'], boxes: [['#fff3e2', 5, [-9, 10, 9], [9, 9]], ['#dcebff', 4, [12, 6, -8], [5, 10]]], key: ['#fff1df', 2.7], rim: ['#d5e5ff', 1.1], shadow: 0.34, exposure: 1 },
  studio: { name: 'Studio', tone: 'dark', bg: ['#4d5655', '#2a3130', '#1d2322'], sky: ['#59646a', '#2a2f31', '#121414'], boxes: [['#ffe6c8', 12, [-9, 9, 9], [7, 7]], ['#cfe2ff', 8, [12, 5, -8], [3, 9]], ['#e4eef5', 3, [11, 1, 9], [4, 7]]], key: ['#ffe8cf', 2.7], rim: ['#b9d4ff', 1.7], shadow: 0.5, exposure: 1.05 },
  moon: { name: 'Moonlight', tone: 'dark', bg: ['#31465a', '#142230', '#0c1620'], sky: ['#3c5873', '#1a2a38', '#0a0f13'], boxes: [['#bcd8ff', 9, [8, 11, -7], [6, 8]], ['#7fb0d8', 2.4, [-11, 4, 7], [5, 7]]], key: ['#c4dcff', 2.5], rim: ['#8fc3ff', 2.2], shadow: 0.55, exposure: 1.05, turn: 95 },
  fire: { name: 'Firelight', tone: 'dark', bg: ['#4a3327', '#1d1613', '#130f0e'], sky: ['#241d1c', '#2b1d16', '#33190c'], boxes: [['#ff9a4a', 15, [-8, 2, 9], [5, 5]], ['#ffc48a', 5, [9, 1, 6], [3, 4]], ['#6d8fb5', 2.4, [6, 8, -10], [5, 6]]], key: ['#ffab66', 3.4], rim: ['#7d9dc4', 1.2], shadow: 0.6, exposure: 1.05, low: 0.42 },
}
export const MODES = { textured: 'Textured', clay: 'Clay', wire: 'Wireframe', base: 'Colour only', normals: 'Normals' }
const calm = matchMedia('(prefers-reduced-motion: reduce)'), each = (m, f) => Array.isArray(m) ? m.map(f) : f(m), DEG = Math.PI / 180

export class Stage {
  constructor(canvas, onTick) {
    this.canvas = canvas; this.onTick = onTick; const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    r.toneMapping = T.NeutralToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setClearColor(0, 0)
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 1, 0.01, 100); this.ctl = new OrbitControls(this.cam, canvas); Object.assign(this.ctl, { enableDamping: !calm.matches, dampingFactor: 0.09, zoomToCursor: true, screenSpacePanning: true, zoomSpeed: 1.1 })
    this.ctl.addEventListener('change', () => { this.dirty = true }); this.ctl.addEventListener('start', () => { this.fly = null })
    this.key = new T.DirectionalLight(); this.key.castShadow = true; this.key.shadow.mapSize.set(2048, 2048); this.key.shadow.radius = 3; this.rim = new T.DirectionalLight(); this.scene.add(this.key, this.key.target, this.rim, this.rim.target)
    this.floor = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShadowMaterial({ depthWrite: false })); this.floor.receiveShadow = true; this.floor.renderOrder = -2
    this.grid = new T.Mesh(this.floor.geometry, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { size: { value: 1 }, reach: { value: 5 }, ink: { value: new T.Color() }, strength: { value: 0.4 } },
      vertexShader: 'varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'varying vec2 p; uniform float size, reach, strength; uniform vec3 ink; float ln(float s, float w){ vec2 c = p / s, d = fwidth(c) * w, g = abs(fract(c - .5) - .5) / d; return (1. - min(min(g.x, g.y), 1.)) * (1. - smoothstep(.25, .6, max(d.x, d.y))); } void main(){ float f = 1. - smoothstep(.15, 1., length(p) / reach); gl_FragColor = vec4(ink, strength * f * f * max(ln(size, 1.) * .55, ln(size * 5., 1.5))); if (gl_FragColor.a < .003) discard; }' })); this.grid.renderOrder = -1
    this.scene.add(this.floor, this.grid); this.mode = 'textured'; this.show = { floor: true, person: false, bones: false, spin: false, still: true }; this.inset = { top: 0, bottom: 0 }; this.angle = 0; this.expo = 0; this.speed = 1; this.loop = true; this.playing = false; this.envs = {}; this.timer = new T.Timer()
    new GLTFLoader().parseAsync(person.buffer.slice(person.byteOffset, person.byteOffset + person.byteLength), '').then(g => { const m = new T.MeshStandardMaterial({ color: '#8c9895', roughness: 0.9 }); g.scene.traverse(o => { if (o.isMesh) { o.material = m; o.castShadow = true } }); this.person = g.scene; this.place() })
    this.light('overcast'); new ResizeObserver(() => this.resize()).observe(canvas.parentElement); this.resize(); r.setAnimationLoop(() => this.tick())
    canvas.addEventListener('dblclick', e => this.aim(e)); canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { this.envs = {}; this.light(this.lightName) })
  }
  resize() { const b = this.canvas.parentElement.getBoundingClientRect(); if (!b.width || !b.height) return; const was = this.cam.aspect; this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); this.r.setSize(b.width, b.height, false); this.cam.aspect = b.width / b.height; this.offset(); this.dirty = true; if (this.model && !this.touched && Math.abs(was - this.cam.aspect) > 0.02) this.frame(this.view || [32, 10], false) }

  // ---- lighting
  env(name) {
    if (this.envs[name]) return this.envs[name]
    const L = LIGHTS[name], s = new T.Scene(), col = c => new T.Color(c), dome = new T.Mesh(new T.SphereGeometry(40, 32, 24), new T.ShaderMaterial({ side: T.BackSide, uniforms: { a: { value: col(L.sky[0]) }, b: { value: col(L.sky[1]) }, c: { value: col(L.sky[2]) } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 d; uniform vec3 a, b, c; void main(){ float y = normalize(d).y; gl_FragColor = vec4(mix(mix(c, b, smoothstep(-.35, .02, y)), a, smoothstep(.0, .8, y)), 1.); }' })); s.add(dome)
    for (const [c, i, p, d] of L.boxes) { const o = new T.Mesh(new T.PlaneGeometry(...d), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(i), side: T.DoubleSide })); o.position.set(...p); o.lookAt(0, 0, 0); s.add(o) }
    const g = new T.PMREMGenerator(this.r), e = g.fromScene(s, 0.02).texture; g.dispose(); s.traverse(o => { o.geometry?.dispose(); o.material?.dispose() }); return this.envs[name] = e
  }
  backdrop(name) {
    const [a, b, c] = LIGHTS[name].bg, W = 640, H = 480, cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = cv.getContext('2d'), n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
    const im = x.createImageData(W, H), A = [0, 1, 2].map(i => n(a, i)), B = [0, 1, 2].map(i => n(b, i)), C = [0, 1, 2].map(i => n(c, i))
    for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k += 4) { const u = (i / W - 0.5) * 1.15, v = j / H - 0.44, d = Math.min(1, Math.hypot(u, v) / 0.72), e = d * d * (3 - 2 * d), low = Math.max(0, (j / H - 0.5) * 2) ** 1.5 * 0.6; for (let q = 0; q < 3; q++) im.data[k + q] = (A[q] * (1 - e) + B[q] * e) * (1 - low) + C[q] * low + Math.random() * 1.6 - 0.8; im.data[k + 3] = 255 }
    x.putImageData(im, 0, 0); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; this.scene.background?.dispose?.(); this.scene.background = t; this.bgCanvas = cv
  }
  light(name) {
    const L = LIGHTS[name] || LIGHTS.overcast; this.lightName = LIGHTS[name] ? name : 'overcast'; this.scene.environment = this.env(this.lightName); this.backdrop(this.lightName)
    this.key.color.set(L.key[0]); this.key.intensity = L.key[1]; this.rim.color.set(L.rim[0]); this.rim.intensity = L.rim[1]; this.floor.material.opacity = L.shadow
    this.grid.material.uniforms.ink.value.set(L.tone === 'light' ? '#22302d' : '#dfeae6'); this.grid.material.uniforms.strength.value = L.tone === 'light' ? 0.42 : 0.26; this.aimLights()
  }
  aimLights() {
    const L = LIGHTS[this.lightName], turn = (this.angle + (L.turn || 0)) * DEG, c = this.box ? this.box.getCenter(new T.Vector3()) : new T.Vector3(), rad = this.rad || 1, put = (l, x, y, z) => { l.position.set(x, y, z).applyAxisAngle(new T.Vector3(0, 1, 0), turn).multiplyScalar(rad * 3).add(c); l.target.position.copy(c); l.target.updateMatrixWorld() }
    put(this.key, -0.6, L.low ?? 0.95, 0.75); put(this.rim, 0.8, 0.5, -0.9); this.scene.environmentRotation.set(0, turn - (L.turn || 0) * DEG, 0); const s = this.key.shadow, k = rad * 1.25; Object.assign(s.camera, { left: -k, right: k, top: k, bottom: -k, near: rad * 0.2, far: rad * 7 }); s.camera.updateProjectionMatrix(); s.bias = -0.0003; s.normalBias = rad * 0.0025
    this.r.toneMappingExposure = L.exposure * 2 ** this.expo; this.stir()
  }
  /** something other than the camera moved, so shadows need redrawing too */
  stir() { this.dirty = true; this.r.shadowMap.needsUpdate = true }

  // ---- the model
  measure(holder = this.model?.holder) {
    holder.updateMatrixWorld(true); const box = new T.Box3(), b = new T.Box3()
    holder.traverse(o => { if (!o.geometry || !o.visible || o.userData.helper) return; if (o.isSkinnedMesh) { o.computeBoundingBox(); b.copy(o.boundingBox) } else if (o.isInstancedMesh) { o.computeBoundingBox(); b.copy(o.boundingBox) } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox) } if (!b.isEmpty()) box.union(b.applyMatrix4(o.matrixWorld)) })
    return box
  }
  prepare(model) { model.holder.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.isSkinnedMesh) o.frustumCulled = false } }) }
  setModel(model, { keep = false } = {}) {
    this.clear(); this.model = model; this.prepare(model); this.scene.add(model.holder); this.mixer = new T.AnimationMixer(model.root); this.clip = this.action = this.travel = this.size = null; this.touched = keep && this.touched
    const first = model.clips.find(c => /idle|rest|breathe|vigil/i.test(c.name)) || model.clips[0]; if (first) this.play(first.name, 0); this.mixer.update(0)
    this.fit(); if (this.mode !== 'textured') this.setMode(this.mode); this.setBones(this.show.bones); if (!keep) { this.view = [32, 10]; this.frame(this.view, false) } this.stir(); this.tick(true)
  }
  fit() {
    this.box = this.measure(); if (this.box.isEmpty()) this.box.setFromCenterAndSize(new T.Vector3(), new T.Vector3(1, 1, 1)); const s = this.size = this.box.getSize(new T.Vector3()); this.rad = Math.max(s.length() / 2, 1e-4)
    const reach = Math.max(this.rad * 4.5, 0.4), y = this.box.min.y, step = 10 ** Math.floor(Math.log10(Math.max(this.rad, 1e-4) * 1.6)); this.floor.scale.setScalar(this.rad * 14); this.floor.position.y = y - this.rad * 0.001; this.grid.scale.setScalar(reach * 2); this.grid.position.y = y - this.rad * 0.0005; this.grid.material.uniforms.reach.value = reach; this.grid.material.uniforms.size.value = step
    this.big = this.rad > 40; this.place(); this.aimLights()
  }
  place() {
    const on = !!this.model; this.floor.visible = this.grid.visible = on && this.show.floor && !this.big; if (!this.person) return
    this.person.removeFromParent(); if (!on || !this.show.person) return this.stir(); this.person.position.set(this.box.min.x - 0.55, this.box.min.y, T.MathUtils.clamp(0, this.box.min.z, this.box.max.z)); this.scene.add(this.person); this.stir()
  }
  turnUp() { const h = this.model?.holder; if (!h) return; h.rotation.x = (h.rotation.x - Math.PI / 2) % (Math.PI * 2); this.fit(); this.frame([32, 10]) }
  clear() {
    const m = this.model; if (!m) return; this.setBones(false, true); this.unwire(); this.mixer.stopAllAction(); this.mixer.uncacheRoot(m.root); this.scene.remove(m.holder); this.swapped?.forEach((orig, o) => { o.material = orig }); this.drop(m); this.made?.forEach(x => x.dispose()); this.swapped = this.made = null; this.model = null; this.playing = false
  }
  drop(m) { const seen = new Set(); m.holder.traverse(o => { o.geometry?.dispose(); o.skeleton?.dispose?.(); if (o.material) each(o.material, q => { for (const t of Object.values(q)) if (t?.isTexture && !seen.has(t)) { seen.add(t); t.dispose(); t.source?.data?.close?.(); t.source.data = null; t.version = 0 } q.dispose() }) }); m.done?.() }
  facts() {
    const m = this.model, f = { tris: 0, verts: 0, meshes: 0, points: 0, bones: 0, materials: new Set(), textures: new Map(), clips: m.clips.length }, bones = new Set(), seen = new Set(), SLOT = { map: 'Colour', normalMap: 'Normal', roughnessMap: 'Roughness', metalnessMap: 'Metalness', aoMap: 'Occlusion', emissiveMap: 'Glow', alphaMap: 'Opacity', bumpMap: 'Bump', transmissionMap: 'Transmission', clearcoatMap: 'Clear coat', specularColorMap: 'Specular', sheenColorMap: 'Sheen' }
    m.holder.traverse(o => {
      if (!o.geometry || o.userData.helper) return; const g = o.geometry, n = g.index ? g.index.count : g.attributes.position?.count || 0, k = o.isInstancedMesh ? o.count : 1
      if (o.isMesh) { f.meshes++; f.tris += n / 3 * k } else if (o.isPoints) f.points += n; if (!seen.has(g)) { seen.add(g); f.verts += g.attributes.position?.count || 0 } o.skeleton?.bones.forEach(b => bones.add(b))
      each(this.swapped?.get(o) || o.material, q => { f.materials.add(q); for (const s in SLOT) if (q[s]?.source) { const e = f.textures.get(q[s].source) || { image: q[s].image, texture: q[s], slots: new Set() }; e.slots.add(SLOT[s]); f.textures.set(q[s].source, e) } })
    }); f.bones = bones.size; f.size = this.size.toArray(); return f
  }

  // ---- view modes
  setMode(mode) {
    this.mode = mode; const m = this.model; if (!m) return; this.unwire(); this.swapped?.forEach((orig, o) => { o.material = orig }); this.made?.forEach(x => x.dispose()); this.swapped = null; this.made = null; this.stir(); if (mode === 'textured') return
    this.swapped = new Map(); this.made = new Map(); const make = o => {
      const id = o.uuid + mode; if (this.made.has(id)) return this.made.get(id); const c = { side: o.side, name: o.name }; let q
      if (mode === 'clay') q = new T.MeshStandardMaterial({ ...c, color: '#bdb9b1', roughness: 0.78, flatShading: !!o.flatShading })
      else if (mode === 'wire') q = new T.MeshStandardMaterial({ ...c, color: '#4d5a57', roughness: 0.95, flatShading: !!o.flatShading, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
      else if (mode === 'normals') q = new T.MeshNormalMaterial({ ...c, normalMap: o.normalMap || null, normalScale: o.normalScale?.clone() || new T.Vector2(1, 1), flatShading: !!o.flatShading })
      else q = new T.MeshBasicMaterial({ ...c, color: o.color?.clone() || '#fff', map: o.map || null, vertexColors: o.vertexColors, transparent: o.transparent, opacity: o.opacity, alphaTest: o.alphaTest, toneMapped: false })
      this.made.set(id, q); return q
    }
    const meshes = []; m.holder.traverse(o => { if (o.isMesh && !o.userData.helper) meshes.push(o) })
    for (const o of meshes) { this.swapped.set(o, o.material); o.material = each(o.material, make) }
    if (mode === 'wire') { const w = new T.MeshBasicMaterial({ color: '#ff9a72', wireframe: true, transparent: true, opacity: 0.34, toneMapped: false }); this.made.set('wire', w); this.wires = meshes.filter(o => !o.isInstancedMesh).map(o => { const k = o.isSkinnedMesh ? new T.SkinnedMesh(o.geometry, w) : new T.Mesh(o.geometry, w); if (o.isSkinnedMesh) { k.bind(o.skeleton, o.bindMatrix); k.frustumCulled = false } if (o.morphTargetInfluences) { k.morphTargetInfluences = o.morphTargetInfluences; k.morphTargetDictionary = o.morphTargetDictionary } k.userData.helper = true; o.add(k); return k }) }
  }
  unwire() { this.wires?.forEach(w => w.removeFromParent()); this.wires = null }
  setBones(on, quiet) { if (!quiet) this.show.bones = on; if (this.rigLines) { this.rigLines.removeFromParent(); this.rigLines.dispose(); this.rigLines = null } if (on && this.model) { const h = new T.SkeletonHelper(this.model.holder); if (h.bones.length) { h.setColors(new T.Color('#ff6a3d'), new T.Color('#ffe9d9')); h.material.depthTest = false; h.material.transparent = true; h.renderOrder = 9; h.userData.helper = true; this.rigLines = h; this.scene.add(h) } } this.dirty = true }

  // ---- playback
  play(name, fade = 0.22) {
    const c = this.model?.clips.find(x => x.name === name); if (!c) return; const a = this.mixer.clipAction(c), was = this.action; if (was && was !== a) { if (!fade) was.stop() }
    this.travel = this.travels(c); a.enabled = true; a.setLoop(this.loop ? T.LoopRepeat : T.LoopOnce, Infinity); a.clampWhenFinished = true; a.reset(); a.setEffectiveWeight(1); if (was && was !== a && fade) { was.fadeOut(fade); a.fadeIn(fade) } a.play(); a.paused = false; this.action = a; this.clip = c; this.playing = true; this.dirty = true
  }
  /** how far a clip carries the character over the ground, if it ends upright somewhere else */
  travels(c) {
    for (const t of c.tracks) {
      const { nodeName, propertyName } = T.PropertyBinding.parseTrackName(t.name); if (propertyName !== 'position' || t.values.length < 6) continue; const b = T.PropertyBinding.findNode(this.model.root, nodeName); if (!b?.isBone || b.parent?.isBone) continue
      b.parent.updateWorldMatrix(true, false); const m = new T.Matrix3().setFromMatrix4(b.parent.matrixWorld), n = t.values.length, d = new T.Vector3(t.values[n - 3] - t.values[0], t.values[n - 2] - t.values[1], t.values[n - 1] - t.values[2]).applyMatrix3(m), flat = Math.hypot(d.x, d.z), tall = this.size?.y || 1.8
      if (flat > tall * 0.25 && Math.abs(d.y) < tall * 0.12) return new T.Vector3(d.x, 0, d.z)
    } return null
  }
  carry() { const h = this.model?.holder; if (!h) return; const d = this.travel, k = d && this.show.still && this.clip ? -this.action.time / this.clip.duration : 0; h.position.set(d ? d.x * k : 0, 0, d ? d.z * k : 0) }
  toggle(on = !this.playing) { if (!this.action) return; if (on && this.action.time >= this.clip.duration - 1e-3 && !this.loop) this.action.reset().play(); this.action.paused = !on; this.playing = on; this.dirty = true }
  seek(t) { if (!this.action) return; this.mixer.stopAllAction(); const a = this.action; a.reset(); a.setEffectiveWeight(1); a.play(); a.time = T.MathUtils.clamp(t, 0, this.clip.duration); a.paused = true; this.playing = false; this.mixer.update(0); this.carry(); this.stir() }
  setLoop(on) { this.loop = on; if (!this.action) return; this.action.setLoop(on ? T.LoopRepeat : T.LoopOnce, Infinity); this.action.clampWhenFinished = true }
  addClips(clips) { const have = new Set(); this.model.root.traverse(o => have.add(T.PropertyBinding.sanitizeNodeName(o.name))); const fits = clips.filter(c => { const n = c.tracks.filter(t => have.has(T.PropertyBinding.parseTrackName(t.name).nodeName)).length; return n >= c.tracks.length * 0.6 }); for (const c of fits) { let n = c.name, i = 2; while (this.model.clips.some(x => x.name === n)) n = `${c.name} ${i++}`; c.name = n; this.model.clips.push(c) } return fits }

  // ---- camera
  /** Closest distance from which the whole box is visible along a direction. az and el in degrees. */
  spot([az, el], box = this.box, cam = this.cam, room = 1.12) {
    const a = az * DEG, e = el * DEG, d = new T.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)), c = box.getCenter(new T.Vector3()), right = new T.Vector3(Math.cos(a), 0, -Math.sin(a)), up = new T.Vector3().crossVectors(d, right), full = Math.tan(cam.fov * DEG / 2), th = full * cam.aspect, tv = full * (cam === this.cam ? this.free() : 1), p = new T.Vector3(); let need = 0
    for (let i = 0; i < 8; i++) { p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c); need = Math.max(need, p.dot(d) + Math.max(Math.abs(p.dot(right)) * room / th, Math.abs(p.dot(up)) * room / tv)) }
    return { at: d.multiplyScalar(need).add(c), to: c }
  }
  /** share of the height left over by the title and the playback bar */
  free() { const h = this.canvas.clientHeight || 1, { top, bottom } = this.inset; return Math.max(0.4, 1 - (top + bottom) / h) }
  offset() { const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1; this.cam.setViewOffset(w, h, 0, this.free() > 0.4 ? (this.inset.bottom - this.inset.top) / 2 : 0, w, h) }
  frame(view = [32, 10], smooth = true) {
    if (!this.model) return; this.view = view; this.touched = false; this.offset(); const box = this.show.person && this.person ? this.box.clone().union(new T.Box3().setFromObject(this.person)) : this.box, s = this.spot(view, box); this.cam.near = this.rad * 0.004; this.cam.far = this.rad * 60; this.cam.updateProjectionMatrix(); this.ctl.minDistance = this.rad * 0.02; this.ctl.maxDistance = this.rad * 25
    if (smooth && !calm.matches) this.fly = { a: this.cam.position.clone(), b: s.at, c: this.ctl.target.clone(), d: s.to, t: 0 }; else { this.fly = null; this.cam.position.copy(s.at); this.ctl.target.copy(s.to); this.ctl.update() } this.dirty = true
  }
  /** double-click: look closer at that spot */
  aim(e) { if (!this.model) return; const b = this.canvas.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); const h = ray.intersectObject(this.model.holder, true)[0]; if (!h) return; const off = this.cam.position.clone().sub(this.ctl.target).multiplyScalar(0.5); this.touched = true; this.fly = { a: this.cam.position.clone(), b: h.point.clone().add(off), c: this.ctl.target.clone(), d: h.point.clone(), t: 0 } }

  tick(force) {
    this.timer.update(); const dt = Math.min(this.timer.getDelta(), 0.1), moving = this.playing && this.action && !this.busy
    if (moving) { this.mixer.update(dt * this.speed); this.carry(); if (!this.loop && this.action.time >= this.clip.duration - 1e-4) this.playing = false; this.stir() }
    if (this.show.spin && this.model && !this.busy) { const o = this.cam.position.clone().sub(this.ctl.target).applyAxisAngle(new T.Vector3(0, 1, 0), dt * 0.35); this.cam.position.copy(this.ctl.target).add(o); this.dirty = true }
    if (this.fly) { const f = this.fly; f.t = Math.min(1, f.t + dt / 0.45); const k = 1 - (1 - f.t) ** 3; this.ctl.target.lerpVectors(f.c, f.d, k); const p = f.a.clone().sub(f.c).setLength(1).lerp(f.b.clone().sub(f.d).setLength(1), k).normalize(), L = T.MathUtils.lerp(f.a.distanceTo(f.c), f.b.distanceTo(f.d), k); this.cam.position.copy(this.ctl.target).addScaledVector(p, L); if (f.t >= 1) this.fly = null; this.dirty = true }
    this.ctl.update(); if (this.dirty || force) { this.dirty = false; this.r.render(this.scene, this.cam) } this.onTick?.()
  }

  // ---- pictures
  /** Draw a scene once at another size, then put the page's own view straight back. */
  still(w, h, out, scene, cam, after) { const r = this.r, pr = r.getPixelRatio(), z = r.getSize(new T.Vector2()), cv = Object.assign(document.createElement('canvas'), { width: out, height: Math.round(out * h / w) }), x = cv.getContext('2d'); r.setPixelRatio(1); r.setSize(w, h, false); r.render(scene, cam); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, cv.width, cv.height); after(); r.setPixelRatio(pr); r.setSize(z.x, z.y, false); this.stir(); r.render(this.scene, this.cam); return cv }
  picture(clear) {
    const s = this.r.getSize(new T.Vector2()), k = Math.min(2, 4096 / Math.max(s.x, s.y)), w = Math.round(s.x * k), h = Math.round(s.y * k), bg = this.scene.background, g = this.grid.visible, f = this.floor.visible; if (clear) { this.scene.background = null; this.grid.visible = this.floor.visible = false }
    const cv = this.still(w, h, w, this.scene, this.cam, () => { this.scene.background = bg; this.grid.visible = g; this.floor.visible = f }); return new Promise(r => cv.toBlob(r, 'image/png'))
  }
  /** Small see-through preview for the library. Works on the model on stage or on one that was only loaded for this. */
  thumb(model) {
    const own = model === this.model, h = model.holder, L = LIGHTS.studio, s = new T.Scene(), px = 224; if (!own) { this.prepare(model); if (model.clips[0]) { const c = model.clips.find(x => /idle|rest|breathe|vigil/i.test(x.name)) || model.clips[0], m = new T.AnimationMixer(model.root); m.clipAction(c).play(); m.update(0) } }
    const box = this.measure(h); if (box.isEmpty()) return Promise.resolve(null); const c = box.getCenter(new T.Vector3()), rad = box.getSize(new T.Vector3()).length() / 2, cam = new T.PerspectiveCamera(26, 1, rad * 0.01, rad * 40), v = this.spot([32, rad > 40 ? 32 : 10], box, cam, 1.05); cam.position.copy(v.at); cam.lookAt(v.to)
    const key = new T.DirectionalLight(L.key[0], 3), rim = new T.DirectionalLight(L.rim[0], 1.5); key.position.set(-0.6, 0.95, 0.75).multiplyScalar(rad * 3).add(c); rim.position.set(0.8, 0.5, -0.9).multiplyScalar(rad * 3).add(c); key.target.position.copy(c); rim.target.position.copy(c)
    const swapped = own && this.swapped ? new Map([...this.swapped].map(([o]) => [o, o.material])) : null; swapped?.forEach((_, o) => { o.material = this.swapped.get(o) }); this.wires?.forEach(w => { w.visible = false })
    s.environment = this.env('overcast'); s.add(h, key, key.target, rim, rim.target); const ex = this.r.toneMappingExposure; this.r.toneMappingExposure = 1.05; const cv = this.still(px * 2, px * 2, px, s, cam, () => { this.r.toneMappingExposure = ex; swapped?.forEach((m, o) => { o.material = m }); this.wires?.forEach(w => { w.visible = true }); if (own) this.scene.add(h); else s.remove(h) }); key.dispose(); rim.dispose()
    return new Promise(r => cv.toBlob(r, 'image/webp', 0.86))
  }
}
