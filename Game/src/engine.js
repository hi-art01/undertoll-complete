// Rendering: HDR scene, ambient occlusion, bloom, colour grade, sharpening, moving shadows, a small pool of lights and automatic resolution.
import * as T from 'three'
import { G, loadTiles, makeNoise, makeSky } from './look.js'
import { clamp, lerp, damp } from './vec.js'

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const pass = (fragmentShader, uniforms, o = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o })
export const QUALITY = { low: { px: 900, shadow: 1024, ao: 0, tiles: 512, lights: 4, bloom: 4, far: 90, grass: .35 }, medium: { px: 1280, shadow: 1536, ao: 1, tiles: 1024, lights: 6, bloom: 5, far: 130, grass: .7 }, high: { px: 1920, shadow: 2048, ao: 1, tiles: 1024, lights: 8, bloom: 6, far: 170, grass: 1 } }

export class Engine {
  constructor(canvas, quality = 'medium') {
    this.Q = QUALITY[quality] || QUALITY.medium; this.quality = quality
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.setPixelRatio(1); r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.info.autoReset = false
    makeNoise(); this.ready = loadTiles(r); this.scene = new T.Scene(); this.sky = makeSky(); this.scene.add(this.sky); this.cam = new T.PerspectiveCamera(58, 1, .08, 600)
    this.hemi = new T.HemisphereLight('#28424c', '#0c0b09', .5); this.sun = new T.DirectionalLight('#9fc4d6', 1.6); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(this.Q.shadow, this.Q.shadow); s.bias = -.0006; s.normalBias = .035; s.radius = 2.2; this.reach = 26; this.scene.add(this.hemi, this.sun, this.sun.target)
    this.pool = Array.from({ length: this.Q.lights }, () => { const l = new T.PointLight('#fff', 0, 10, 1.9); this.scene.add(l); return l }); this.lamps = new Set()
    this.pm = new T.PMREMGenerator(r); this.shake = 0; this.kick = new T.Vector3(); this.fx = { ca: 0, dark: 0, grey: 0, red: 0, flash: 0, speed: 0 }; this.scale = 1; this.auto = true; this.ms = 12; this.frames = 0; this.grade = { exposure: 1.15, lift: new T.Color('#050b0e'), gain: new T.Color('#ffffff'), sat: 1.0, con: 1.06, bloom: .75, vig: .42 }
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.qs = new T.Scene(); this.qs.add(this.quad); this.build(); this.resize()
  }
  build() {
    const t = { value: null }, px = { value: new T.Vector2() }
    this.M = {
      down: pass('uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv; vec3 g(vec2 o) { vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(24.)); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 1.6, l); c /= 1. + .25 * l; } return c; } void main() { vec3 c = g(vec2(0.)) * .25 + (g(vec2(-1., -1.)) + g(vec2(1., -1.)) + g(vec2(-1., 1.)) + g(vec2(1., 1.))) * .125 + (g(vec2(-2., 0.)) + g(vec2(2., 0.)) + g(vec2(0., 2.)) + g(vec2(0., -2.))) * .0625; gl_FragColor = vec4(c, 1.); }', { t, px, first: { value: 0 } }),
      up: pass('uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv; void main() { vec3 c = texture2D(t, vUv).rgb * 4.; for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) if (x != 0 || y != 0) c += texture2D(t, vUv + vec2(x, y) * px).rgb * (x == 0 || y == 0 ? 2. : 1.); gl_FragColor = vec4(c / 16. * k, 1.); }', { t, px, k: { value: 1 } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true }),
      ao: pass(`uniform sampler2D tD; uniform vec2 px; uniform vec4 cam; uniform mat4 ip; varying vec2 vUv;
        float lin(vec2 u) { float d = texture2D(tD, u).x; return cam.x * cam.y / (cam.y - d * (cam.y - cam.x)); } vec3 pos(vec2 u) { float z = lin(u); return vec3((u * 2. - 1.) * cam.zw * z, -z); }
        void main() { float z0 = lin(vUv); if (z0 > 70.) { gl_FragColor = vec4(1., z0, 0., 1.); return; } vec3 p = pos(vUv), dx = pos(vUv + vec2(px.x, 0.)) - p, ex = p - pos(vUv - vec2(px.x, 0.)), dy = pos(vUv + vec2(0., px.y)) - p, ey = p - pos(vUv - vec2(0., px.y)); if (abs(ex.z) < abs(dx.z)) dx = ex; if (abs(ey.z) < abs(dy.z)) dy = ey; vec3 n = normalize(cross(dx, dy));
          float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, occ = 0., R = .75; float sr = clamp(R / (z0 * cam.w * 2.), .004, .14); for (int i = 0; i < 9; i++) { float f = (float(i) + .5) / 9., an = a + float(i) * 2.4; vec2 o = vec2(cos(an), sin(an)) * sr * sqrt(f) * vec2(cam.w / cam.z, 1.); vec3 q = pos(vUv + o) - p; float l = length(q); occ += max(0., dot(n, q / (l + .001)) - .12) * smoothstep(R * 1.6, 0., l); } gl_FragColor = vec4(clamp(1. - occ / 9. * 2.6, 0., 1.), z0, 0., 1.); }`, { tD: { value: null }, px: { value: new T.Vector2() }, cam: { value: new T.Vector4() }, ip: { value: new T.Matrix4() } }),
      blur: pass('uniform sampler2D t; uniform vec2 px; varying vec2 vUv; void main() { vec2 c = texture2D(t, vUv).rg; float s = c.r, w = 1.; for (int i = -2; i < 3; i++) for (int j = -2; j < 3; j++) { if (i == 0 && j == 0) continue; vec2 q = texture2D(t, vUv + vec2(i, j) * px).rg; float k = exp(-abs(q.g - c.g) * 6. / (1. + c.g * .1)); s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0., 1.); }', { t, px }),
      comp: pass(`uniform sampler2D t, tB, tA; uniform float exposure, sat, con, bloom, vig, time, ca, dark, grey, red, flash, ao, speed; uniform vec3 lift, gain; varying vec2 vUv;
        vec3 aces(vec3 x) { x = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * x; vec3 a = x * (x + .0245786) - .000090537, b = x * (.983729 * x + .4329510) + .238081; x = a / b; return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * x, 0., 1.); }
        void main() { vec2 d = vUv - .5; float r2 = dot(d, d); vec3 c; if (ca > .001) { c = vec3(texture2D(t, vUv - d * ca * r2 * .035).r, texture2D(t, vUv).g, texture2D(t, vUv + d * ca * r2 * .035).b); } else c = texture2D(t, vUv).rgb;
          if (speed > .01) { vec3 s = c; for (int i = 1; i < 6; i++) s += texture2D(t, vUv - d * r2 * speed * .12 * float(i)).rgb; c = s / 6.; }
          if (ao > .5) c *= mix(1., texture2D(tA, vUv).r, .85); c += texture2D(tB, vUv).rgb * bloom; c *= exposure * (1. - dark); c = c * gain + lift * .05; c = aces(c); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, sat * (1. - grey)); 
          c = mix(c, c * vec3(1.25, .35, .32), red * smoothstep(.10, .42, r2)); c *= 1. - vig * smoothstep(.12, .62, r2); c += flash; c = pow(clamp(c, 0., 1.), vec3(1. / 2.2)); c = clamp((c - .4) * con + .4, 0., 1.); float g = fract(sin(dot(gl_FragCoord.xy + time * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5; c += g * .022 * (1. - l * .7); gl_FragColor = vec4(c, l); }`, { t, tB: { value: null }, tA: { value: null }, exposure: { value: 1 }, sat: { value: 1 }, con: { value: 1 }, bloom: { value: 1 }, vig: { value: .4 }, time: G.time, ca: { value: 0 }, dark: { value: 0 }, grey: { value: 0 }, red: { value: 0 }, flash: { value: 0 }, speed: { value: 0 }, ao: { value: 0 }, lift: { value: this.grade.lift }, gain: { value: this.grade.gain } }),
      aa: pass(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv; float L(vec2 o) { vec3 c = texture2D(t, vUv + o * px).rgb; return dot(c, vec3(.299, .587, .114)); }
        void main() { vec3 m = texture2D(t, vUv).rgb; float lm = dot(m, vec3(.299, .587, .114)), a = L(vec2(-.5, -.5)), b = L(vec2(.5, -.5)), c = L(vec2(-.5, .5)), d = L(vec2(.5, .5)), lo = min(lm, min(min(a, b), min(c, d))), hi = max(lm, max(max(a, b), max(c, d))); vec3 o = m;
          if (hi - lo > max(.045, hi * .11)) { vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = 1. / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * .03125, .0078)); g = clamp(g * k, -8., 8.) * px; vec3 A = .5 * (texture2D(t, vUv + g * (-1. / 6.)).rgb + texture2D(t, vUv + g / 6.).rgb), B = A * .5 + .25 * (texture2D(t, vUv - g * .5).rgb + texture2D(t, vUv + g * .5).rgb); float lb = dot(B, vec3(.299, .587, .114)); o = lb < lo || lb > hi ? A : B; }
          else { vec3 n = texture2D(t, vUv + vec2(0., 1.) * px).rgb + texture2D(t, vUv - vec2(0., 1.) * px).rgb + texture2D(t, vUv + vec2(1., 0.) * px).rgb + texture2D(t, vUv - vec2(1., 0.) * px).rgb; o = clamp(m + (m - n * .25) * .32, 0., 1.); } gl_FragColor = vec4(o, 1.); }`, { t, px }),
    }
  }
  resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h) return; const k = Math.min(1, this.Q.px / Math.max(w, h * 1.6)) * Math.min(devicePixelRatio || 1, 1.5) * this.scale, W = Math.max(320, Math.round(w * k) & ~1), H = Math.max(180, Math.round(h * k) & ~1)
    this.r.setSize(Math.round(w * Math.min(devicePixelRatio || 1, 1.5)), Math.round(h * Math.min(devicePixelRatio || 1, 1.5)), false); this.r.domElement.style.width = w + 'px'; this.r.domElement.style.height = h + 'px'; this.cam.aspect = w / h; this.cam.updateProjectionMatrix()
    if (this.W === W && this.H === H) return; this.W = W; this.H = H; for (const q of this.rts || []) q.dispose()
    const mk = (a, b, o = {}) => new T.WebGLRenderTarget(Math.max(2, a), Math.max(2, b), { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o })
    const dt = new T.DepthTexture(W, H, T.UnsignedIntType); this.main = mk(W, H, { depthBuffer: true, depthTexture: dt }); this.ldr = mk(W, H, { type: T.UnsignedByteType }); this.ao1 = mk(W >> 1, H >> 1); this.ao2 = mk(W >> 1, H >> 1); this.bl = []; let a = W >> 1, b = H >> 1; for (let i = 0; i < this.Q.bloom; i++) { this.bl.push(mk(a, b)); a >>= 1; b >>= 1 } this.rts = [this.main, this.ldr, this.ao1, this.ao2, ...this.bl]
  }
  draw(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.qs, this.oc) }
  /** sky and ambient light for a place */
  mood(o) {
    const c = (u, x) => u.value.set(x), S = this.sky.U; this.moodNow = o; c(G.fogA, o.fogA); c(G.fogB, o.fogB); G.fogP.value.set(o.fog ?? .03, o.fall ?? .25, o.base ?? 0, o.sunPow ?? 6); G.sunDir.value.set(...o.dir).normalize(); c(G.sunCol, o.halo); c(G.rim, o.rim || '#3d6a80'); G.wet.value = o.wet ?? .6; G.grim.value = o.grim ?? .8; c(G.tint, o.tint || '#8fb3b5')
    c(S.uTop, o.top); c(S.uMid, o.mid); c(S.uMoon, o.moon || '#cfe8f0'); S.uMoonS.value = o.moonS ?? .035; S.uCloud.value = o.cloud ?? .7; S.uStars.value = o.stars ?? 1; this.sun.color.set(o.sun); this.sun.intensity = o.sunK ?? 1.6; this.hemi.color.set(o.sky || o.mid); this.hemi.groundColor.set(o.ground || '#0c0b09'); this.hemi.intensity = o.amb ?? .5; Object.assign(this.grade, { exposure: 1.6, sat: 1.04, con: 1.06, bloom: .75, vig: .42 }, o.grade || {}); this.grade.lift.set(o.lift || '#050b0e'); this.grade.gain.set(o.gain || '#ffffff')
    const s = new T.Scene(); s.add(this.sky); const rt = this.pm.fromScene(s, .02); this.env?.dispose(); this.env = rt; this.scene.add(this.sky); this.scene.environment = rt.texture; this.scene.environmentIntensity = o.env ?? 1
  }
  /** register a light; the nearest few are the ones really drawn */
  lamp(o) { const l = { p: new T.Vector3(...o.p), c: new T.Color(o.c || '#ffb060'), i: o.i ?? 20, r: o.r ?? 10, fl: o.fl ?? .25, on: 1, s: Math.random() * 99, life: o.life, k: o.k || 1 }; this.lamps.add(l); return l }
  bump(k) { this.shake = Math.min(1.6, Math.max(this.shake, k)) }
  step(dt, focus) {
    G.time.value += dt; const t = G.time.value, cp = this.cam.position
    // lights
    const L = []; for (const l of this.lamps) { if (l.life !== undefined) { l.life -= dt; if (l.life <= 0) { this.lamps.delete(l); continue } l.on = Math.min(1, l.life / (l.fade || .3)) } if (l.on > .001) { const d = l.p.distanceTo(focus) - l.r * .5; if (d < 60) L.push([d / l.k, l]) } } L.sort((a, b) => a[0] - b[0]); this.last ??= new Set()
    this.pool.forEach((p, i) => { const e = L[i]?.[1]; if (!e) { p.intensity = 0; return } const f = 1 - e.fl * (.5 + .5 * Math.sin(t * 11 + e.s) * Math.sin(t * 7.3 + e.s * 2)); p.position.copy(e.p); p.color.copy(e.c); p.distance = e.r; const far = clamp((62 - L[i][0]) / 12); p.intensity = e.i * f * e.on * far })
    // shadows follow the action, snapped to whole texels so edges do not crawl
    const s = this.sun, R = this.reach, d = G.sunDir.value, tx = R * 2 / this.Q.shadow, c = s.shadow.camera; if (c.right !== R) { Object.assign(c, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 140 }); c.updateProjectionMatrix() }
    const fwd = this.tmp ??= new T.Vector3(); this.cam.getWorldDirection(fwd); fwd.y = 0; fwd.normalize().multiplyScalar(R * .35).add(focus); const rt = new T.Vector3(0, 1, 0).cross(d).normalize(), up = new T.Vector3().crossVectors(d, rt), a = Math.round(fwd.dot(rt) / tx) * tx, b = Math.round(fwd.dot(up) / tx) * tx, z = fwd.dot(d); s.target.position.copy(rt).multiplyScalar(a).addScaledVector(up, b).addScaledVector(d, z); s.position.copy(s.target.position).addScaledVector(d, 70)
    if (this.shake > .002) { const k = this.shake * this.shake * (this.shakeK ?? 1), n = (a, b, c) => Math.sin(t * a + c) * .6 + Math.sin(t * b + c * 2) * .4, r = this.cam; cp.x += k * .07 * n(47, 83, 0); cp.y += k * .08 * n(53, 91, 1); cp.z += k * .07 * n(43, 79, 2); r.rotateX(k * .017 * n(41, 97, 3)); r.rotateY(k * .015 * n(37, 89, 4)); r.rotateZ(k * .022 * n(31, 71, 5)); this.shake = damp(this.shake, 0, 4.5, dt) } this.cam.updateMatrixWorld()
    const fx = this.fx; fx.ca = damp(fx.ca, 0, 5, dt); fx.flash = damp(fx.flash, 0, 9, dt); fx.red = damp(fx.red, fx.redTo || 0, 4, dt); fx.speed = damp(fx.speed, 0, 6, dt); this.sky.U.uPulse.value = damp(this.sky.U.uPulse.value, 0, 1.5, dt)
  }
  render(dt) {
    const r = this.r, M = this.M, Q = this.Q, g = this.grade; r.info.reset(); r.setRenderTarget(this.main); r.clear(); r.render(this.scene, this.cam); this.stats = { calls: r.info.render.calls, tris: r.info.render.triangles }
    let ao = 0; if (Q.ao) { const c = this.cam, th = Math.tan(c.fov * Math.PI / 360), u = M.ao.uniforms; u.tD.value = this.main.depthTexture; u.px.value.set(1 / this.W, 1 / this.H); u.cam.value.set(c.near, c.far, th * c.aspect, th); this.draw(M.ao, this.ao1); M.blur.uniforms.t.value = this.ao1.texture; M.blur.uniforms.px.value.set(2 / this.W, 2 / this.H); this.draw(M.blur, this.ao2); ao = 1 }
    let src = this.main; this.bl.forEach((b, i) => { const u = M.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.draw(M.down, b); src = b })
    r.autoClear = false; for (let i = this.bl.length - 1; i > 0; i--) { const u = M.up.uniforms; u.t.value = this.bl[i].texture; u.px.value.set(1 / this.bl[i].width, 1 / this.bl[i].height); u.k.value = .85; this.draw(M.up, this.bl[i - 1]) } r.autoClear = true
    const u = M.comp.uniforms; u.t.value = this.main.texture; u.tB.value = this.bl[0].texture; u.tA.value = this.ao2.texture; u.ao.value = ao; for (const k of ['exposure', 'sat', 'con', 'bloom', 'vig']) u[k].value = g[k]; u.bloom.value *= .32; for (const k of ['ca', 'dark', 'grey', 'red', 'flash', 'speed']) u[k].value = this.fx[k]; this.draw(M.comp, this.ldr)
    M.aa.uniforms.t.value = this.ldr.texture; M.aa.uniforms.px.value.set(1 / this.W, 1 / this.H); this.draw(M.aa, null)
    // give up resolution before giving up smoothness
    this.ms = lerp(this.ms, dt * 1000, .04); this.frames++; // (unless it buys nothing: then something else, such as a laptop's battery saver, is holding the frames back, and full sharpness is free)
    if (this.auto && this.frames > 90) { if (this.cap) { if (Math.abs(this.ms - this.cap) > this.cap * .2) this.cap = 0 } else if (this.ms > 21 && this.scale > .55) { if (this.scale === 1) this.ms1 = this.ms; if (this.scale < .75 && this.ms > this.ms1 * .92) { this.cap = this.ms; this.scale = 1 } else this.scale = Math.max(.55, this.scale - .1); this.frames = 0; this.resize() } else if (this.ms < 15.5 && this.scale < 1 && this.frames > 600) { this.scale = Math.min(1, this.scale + .05); this.frames = 0; this.resize() } }
  }
}
