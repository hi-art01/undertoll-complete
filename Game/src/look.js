// Shared look: fog that pools in low ground, weathering, rim light, dissolves, and ground and stone made on the graphics card.
import * as T from 'three'
import { grab } from './pak.js'

export const G = {
  time: { value: 0 }, fogA: { value: new T.Color('#0c1a20') }, fogB: { value: new T.Color('#16303a') }, fogP: { value: new T.Vector4(0.03, 0.25, 0, 6) }, sunDir: { value: new T.Vector3(0.4, 0.5, -0.6).normalize() }, sunCol: { value: new T.Color('#28465a') },
  // walls that stand between the eye and you are looked through: two lines on the ground, and how much of each is gone
  cutA: { value: new T.Vector4(0, 0, 0, 0) }, cutB: { value: new T.Vector4(0, 0, 0, 0) }, cutK: { value: new T.Vector4(0, 0, 0, 0) },
  rim: { value: new T.Color('#3d6a80') }, wet: { value: 0.6 }, grim: { value: 0.75 }, tint: { value: new T.Color('#8fb3b5') }, tiles: { value: null }, tilesN: { value: null }, noise: { value: null }, snow: { value: 0 }, wind: { value: new T.Vector3(1, 0.4, 0.6) }, fill: { value: new T.Color('#9ab4c0').multiplyScalar(1.5) },
}
/** how fine the surfaces are, set once from the picture quality: steps for relief, and how much is varnished */
export const FINE = { relief: 0, coat: 0 }
/** a surface with a clear layer over it: polished steel, crystal, wet stone */
const glaze = (o, coat, rough) => FINE.coat && coat ? new T.MeshPhysicalMaterial({ ...o, clearcoat: coat, clearcoatRoughness: rough }) : new T.MeshStandardMaterial(o)
export const coated = (m, name, kind) => /frost|tollglass|crystals/.test(name) ? glaze(m, 1, .06) : /^(cinder|rime|wyrm)$/.test(name) ? glaze(m, .7, .22) : kind === 'who' ? glaze(m, .65, .16) : new T.MeshStandardMaterial(m)
const FOG = /* glsl */`
uniform vec3 uFogA, uFogB, uSunDir, uSunCol, uRim, uTint; uniform vec4 uFogP; uniform float uTime, uWet, uGrim, uSnow;
varying vec3 vWp;
vec3 fogged(vec3 c, vec3 wp) {
  vec3 d = wp - cameraPosition; float L = length(d); vec3 r = d / max(L, 1e-3);
  float k = clamp(uFogP.y * r.y * L, -9., 40.), I = exp(-uFogP.y * max(cameraPosition.y - uFogP.z, -3.)) * L * (abs(k) > .01 ? (1. - exp(-k)) / k : 1.);
  float f = 1. - exp(-uFogP.x * (I + .25 * L)); vec3 fc = mix(uFogA, uFogB, smoothstep(-.15, .5, r.y)) + uSunCol * pow(max(dot(r, uSunDir), 0.), uFogP.w);
  return mix(c, fc, clamp(f, 0., 1.));
}
`
export const FOG_UNIFORMS = { uTime: G.time, uFogA: G.fogA, uFogB: G.fogB, uFogP: G.fogP, uSunDir: G.sunDir, uSunCol: G.sunCol, uRim: G.rim, uWet: G.wet, uGrim: G.grim, uTint: G.tint, uSnow: G.snow }
export const FOG_GLSL = FOG
const VERT_WP = '#include <project_vertex>\n vWp = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz + cameraPosition;'

/** surface detail for flat-coloured models: grain, pitting, scratches and weave chosen from the colour under it, or scales for dragons */
const DETAIL = scales => /* glsl */`
  float dn(vec3 p, vec3 w) { return texture2D(uNoise, p.zy).r * w.x + texture2D(uNoise, p.xz).r * w.y + texture2D(uNoise, p.xy).r * w.z; }
  ${scales ? `vec2 scl(vec2 u) { float r = floor(u.y); u.x += .5 * mod(r, 2.); vec2 f = vec2(fract(u.x) - .5, fract(u.y)); float d = length(vec2(f.x * 1.1, f.y - .12)); return vec2(1. - smoothstep(.32, .60, d) * .8 - f.y * .35, fract(sin(dot(floor(vec2(u.x, r)), vec2(12.9, 78.2))) * 437.5)); }
  vec2 dscl(vec3 p, vec3 w) { return scl(vec2(p.z, -p.y)) * w.x + scl(vec2(p.x, p.z)) * w.y + scl(vec2(p.x, -p.y)) * w.z; }` : ''}
  float dHgt, dRgh, dWd = 0.; vec3 dCol;
  void detail(vec3 c, float met) {
    vec3 w = pow(abs(normalize(vOn)), vec3(4.)); w /= w.x + w.y + w.z; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, .001);
    float big = dn(vOp * .31 + .13, w), mid = dn(vOp * 1.05 + (big - .5) * vec3(.24, -.16, .2), w), fine = dn(vOp * 4.3 + .4, w), m = smoothstep(.3, .65, met);
    float wood = (1. - m) * smoothstep(.22, .40, sat) * step(c.b * 1.10, c.g) * step(c.g * 1.08, c.r) * smoothstep(.75, .6, hi), g = dn(vOp * vec3(2.6, .24, 2.6) + mid * .05, w), gr = 1. - abs(2. * fract(g * 5.) - 1.), pit = smoothstep(.40, .22, mid) * smoothstep(.62, .40, big), scr = smoothstep(.60, .74, dn(vOp * vec3(.7, 6., .7) + fine * .04, w));
    dWd = wood; dHgt = mix(mid * .7 + fine * .35 - pit * .45, g * .5 + gr * .32 + fine * .12, wood); dHgt = mix(dHgt, mid * .30 + fine * .10 - scr * .12, m);
    dCol = vec3(mix((.58 + .62 * big) * (.70 + .50 * mid) * (1. - .28 * pit), (.62 + .5 * big) * (.62 + .62 * gr * g * 1.6), wood)); dCol = mix(dCol, vec3(.72 + .5 * big) * (1. - .16 * scr), m); dCol *= mix(vec3(1.06, 1., .92), vec3(.94, 1., 1.07), big);
    dRgh = mix((mid - .5) * .35 + pit * .12, (big - .5) * .75 + scr * .22, m);
    ${scales ? `vec2 s = dscl(vOp * 7.5 + (mid - .5) * .25, w); dHgt = s.x * 1.5 + fine * .25; dCol = vec3((.55 + .55 * big) * (.45 + .62 * s.x) * (.82 + .36 * s.y)); dRgh = -.18 * s.x + (mid - .5) * .3;` : ''}
  }
`
/** wrap a standard material with the shared look. kind: 'who' (characters), 'prop', 'plain' */
export function dress(mat, kind = 'prop', extra = {}) {
  const U = { ...FOG_UNIFORMS, uNoise: G.noise, uDis: { value: 0 }, uDisCol: { value: new T.Color('#46ffe0') }, uFlash: { value: new T.Color(0, 0, 0) }, uRimK: { value: kind === 'who' ? 1 : 0 }, uFill: G.fill, uAura: { value: new T.Color(0, 0, 0) }, uGrimK: { value: extra.grim ?? (kind === 'prop' ? 1 : 0) }, uGhost: { value: new T.Vector4(0, 0, 0, 0) }, uDye: { value: new T.Vector4(1, 1, 1, 0) }, uEmber: { value: new T.Vector4(0, 0, 0, 0) } }
  const cut = kind !== 'who'; if (cut) { U.uCutA = G.cutA; U.uCutB = G.cutB; U.uCutK = G.cutK } mat.userData.U = U; mat.fog = false
  const pal = extra.pal || 0, leaf = extra.leaf || 0
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vOp;' + (pal ? ' varying vec3 vOn;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n vOp = position;' + (pal ? ' vOn = normal;' : '')).replace('#include <project_vertex>', VERT_WP)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FOG}\nuniform sampler2D uNoise; uniform float uDis, uRimK, uGrimK; uniform vec3 uDisCol, uFlash, uFill, uAura; uniform vec4 uGhost, uDye, uEmber;${cut ? ' uniform vec4 uCutA, uCutB; uniform vec4 uCutK;' : ''}
      float nz(vec3 p) { return texture2D(uNoise, p.xz).r * .4 + texture2D(uNoise, p.xy + .37).r * .3 + texture2D(uNoise, p.zy + .71).r * .3; }
      varying vec3 vOp;${pal ? ' varying vec3 vOn; vec3 pCol;' + DETAIL(pal > 1) : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${pal ? '\n pCol = diffuseColor.rgb;' : ''}
        ${cut ? 'if (uCutK.x + uCutK.y > .01 && vWp.y > uCutK.z) { float ca = uCutK.x * smoothstep(0., .12, uCutA.w - dot(uCutA.xyz, vWp)), cb = uCutK.y * smoothstep(0., .12, uCutB.w - dot(uCutB.xyz, vWp)); if (max(ca, cb) * (1. - smoothstep(uCutK.w + .8, uCutK.w + 2.6, distance(vWp, cameraPosition))) > .02 + .96 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))) discard; }' : ''}
        if (uDye.w > 0.) { float dl = dot(diffuseColor.rgb, vec3(.3, .55, .15)); diffuseColor.rgb = mix(diffuseColor.rgb, uDye.rgb * pow(dl, .8) * 2.1, uDye.w); }
        float dsN = 0.; if (uDis > 0.) { dsN = nz(vOp * .55) + .12 * vOp.y - .1; if (dsN < uDis * 1.25 - .12) discard; }
        float gk = uGrimK * uGrim, gUp = 0.; if (gk > 0.) { vec3 gn = normalize(cross(dFdx(vWp), dFdy(vWp))); gUp = smoothstep(.45, .95, gn.y); float a = nz(vWp * .11), b = nz(vWp * .47 + (a - .5) * vec3(1.3, .7, -1.1)), l = dot(diffuseColor.rgb, vec3(.3, .55, .15));
          vec3 q = mix(vec3(l), diffuseColor.rgb, 1. - .5 * gk) * mix(vec3(1.), uTint, .55 * gk); q *= mix(1., (.42 + .75 * a) * (.62 + .6 * b), gk);
          q = mix(q, vec3(.055, .075, .045) * (.5 + b), gk * gUp * smoothstep(.42, .62, a) * .85); q = mix(q, vec3(.62, .69, .78) * (.7 + .4 * b), uSnow * smoothstep(.35, .8, gUp) * smoothstep(.25, .45, b + a * .4)); diffuseColor.rgb = q; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, roughnessFactor * mix(.95, .38, gUp), uWet * step(.01, uGrimK)); roughnessFactor = clamp(roughnessFactor, .08, 1.);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n if (uEmber.w > 0.) totalEmissiveRadiance = mix(totalEmissiveRadiance, uEmber.rgb * max(max(totalEmissiveRadiance.r, totalEmissiveRadiance.g), totalEmissiveRadiance.b), uEmber.w);`)
      .replace('#include <opaque_fragment>', `
        if (uRimK > 0.) { float fv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.); outgoingLight += (diffuseColor.rgb * .8 + .018) * uFill * (.25 + .75 * fv * fv); float fr = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.2); outgoingLight += uAura * (fr * 1.4 + .03) + uRim * uRimK * fr * (.35 + .65 * smoothstep(-.3, .8, (vec4(normal, 0.) * viewMatrix).y)); }
        outgoingLight += uFlash * (.18 + .9 * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 1.5)); if (uDis > 0.) outgoingLight += uDisCol * 6. * smoothstep(.10, 0., dsN - uDis * 1.25 + .12);
        if (uGhost.w > 0.) { float f2 = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 1.6); outgoingLight = mix(outgoingLight, uGhost.rgb * (.12 + 1.7 * f2) + outgoingLight * .25, uGhost.w); }
        #include <opaque_fragment>\n gl_FragColor.rgb = fogged(gl_FragColor.rgb, vWp);${extra.mirror ? ' gl_FragColor.a = clamp(1. - mir, 0., 1.);' : ''}`)
      // the clear layer sits on metal, and as a thin wet film on whatever the damp has reached
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>\n #ifdef USE_CLEARCOAT\n material.clearcoat *= ${extra.film || (kind === 'who' && pal < 2 ? 'mix(.22 * uWet, 1., smoothstep(.3, .7, metalnessFactor))' : '1.')};\n #endif`)
    if (pal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { detail(pCol, metalnessFactor); float far = 1. - smoothstep(14., 48., length(vViewPosition)); diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.35, .5, .15)) * vec3(1.10, 1., .84), dWd * .45); diffuseColor.rgb *= mix(vec3(.9), dCol, .35 + .65 * far) * 1.12; roughnessFactor = clamp(roughnessFactor + dRgh, .1, 1.); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gd = sign(dt) * (dFdx(dHgt) * r1 + dFdy(dHgt) * r2) * ${pal > 1 ? '.030' : '.022'} * far; normal = normalize(abs(dt) * normal - gd); }`)
    // leaves keep the soft shading of the whole crown on both sides, and move with the wind
    if (leaf) { s.uniforms.uWind = G.wind; s.vertexShader = s.vertexShader.replace('varying vec3 vOp;', 'varying vec3 vOp; uniform float uTime; uniform vec3 uWind;').replace(' vOp = position;', ' vOp = position;\n { vec3 at = vec3(0.);\n#ifdef USE_INSTANCING\n at = instanceMatrix[3].xyz;\n#endif\n float h = max(position.y, 0.) * .2, r = length(position.xz), ph = at.x * .31 + at.z * .23; transformed.xz += uWind.xz * h * h * (.05 + .07 * sin(uTime * 1.1 + ph)); transformed.y += r * .035 * sin(uTime * 2.3 + ph + position.x * 1.7 + position.z * 1.3) * length(uWind.xz); }'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal *= faceDirection;') }
    extra.patch?.(s)
  }
  mat.customProgramCacheKey = () => 'dress:' + kind + (extra.key || '') + (pal ? 'pal' + pal : '') + (leaf ? 'leaf' : ''); return mat
}

export const LAYER = { sand: 0, cobble: 1, wall: 2, rock: 3, soil: 4, plank: 5, flag: 6, snow: 7 }
export async function loadTiles(r) {
  const pic = async n => createImageBitmap(new Blob([await grab(`assets/tiles/${n}.webp`)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const mk = async k => {
    const im = await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(i => pic(k + i))), S = im[0].width, gl = r.getContext(), t = new T.DataArrayTexture(null, S, S, 8); t.format = T.RGBAFormat; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; t.source.dataReady = false; t.needsUpdate = true
    r.initTexture(t); const h = r.properties.get(t).__webglTexture; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D_ARRAY, h); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    im.forEach((b, i) => { gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close() }); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); r.state.unbindTexture(); return t
  }
  ;[G.tiles.value, G.tilesN.value] = await Promise.all([mk('c'), mk('n')])
}
export function makeNoise() {
  // small grey noise shared by weathering, dissolves and smoke
  const N = 256, d = new Uint8Array(N * N), F = new Float32Array(N * N); let m = 0, q = 0
  // slopes, not heights, at the grid points: rounder shapes that do not line up in rows
  const v = (x, y, n, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, h = (a, b) => { const q = Math.sin((((i + a) % n + n) % n) * 127.1 + (((j + b) % n + n) % n) * 311.7 + s) * 43758.5453, r = (q - Math.floor(q)) * Math.PI * 2; return Math.cos(r) * (f - a) + Math.sin(r) * (g - b) }, a = f * f * f * (f * (f * 6 - 15) + 10), b = g * g * g * (g * (g * 6 - 15) + 10); return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, a = .5, n = 4; for (let o = 0; o < 6; o++) { s += a * v(x / N * n, y / N * n, n, o * 17); a *= .5; n *= 2 } F[y * N + x] = s; m += s; q += s * s }
  m /= N * N; const sd = Math.sqrt(q / N / N - m * m); for (let i = 0; i < N * N; i++) d[i] = Math.min(1, Math.max(0, (F[i] - m) / sd * 0.202 + 0.513)) * 255
  const t = new T.DataTexture(d, N, N, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; G.noise.value = t
}

/** stone, wood or rock mapped from world space, so modelled pieces need no texture coordinates */
export function stone(layer = 2, o = {}) {
  const m = glaze({ color: o.color || '#ffffff', metalness: 0, roughness: 1, side: o.double ? T.DoubleSide : T.FrontSide }, FINE.coat > 1 && !o.double ? 1 : 0, .2), deep = o.double ? 0 : FINE.relief, U = { uTiles: G.tiles, uTilesN: G.tilesN, uLay: { value: layer }, uSc: { value: o.scale || .4 }, uMoss: { value: o.moss ?? .8 }, uBump: { value: o.bump ?? 1 } }
  return dress(m, 'stone', {
    key: 'tri' + deep, grim: 0, mirror: 1, film: '.7 * uWet * smoothstep(.25, .95, vWn.y) * (1. - uSnow)', patch: s => {
      Object.assign(s.uniforms, U)
      s.vertexShader = s.vertexShader.replace('varying vec3 vOp;', 'varying vec3 vOp; varying vec3 vWn;').replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vWn = (vec4(transformedNormal, 0.) * viewMatrix).xyz;')
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vOp;', `varying vec3 vOp; varying vec3 vWn; uniform highp sampler2DArray uTiles, uTilesN; uniform float uLay, uSc, uMoss, uBump; vec4 tA; vec3 tN; float tR, mir = 0.;
        void tri() { vec3 n = normalize(vWn), w = pow(abs(n), vec3(6.)); w /= w.x + w.y + w.z; vec3 p = vWp * uSc, px = dFdx(p), py = dFdy(p);
          ${deep ? `{ vec3 V = cameraPosition - vWp; float far = length(V), top = max(w.x, max(w.y, w.z)), vn = dot(V, n) / far, dp = .055 * uSc * smoothstep(13., 8., far) * smoothstep(.55, .85, top) * smoothstep(.05, .3, vn); if (dp > .0004) { V /= far; vec3 st = -(V - n * vn) / max(vn, .35) * dp / ${deep}.; float L = w.y == top && uLay == 2. ? 6. : uLay, lay = 0., h = 0., hp = 0., lp = 0.;
            for (int i = 0; i <= ${deep}; i++) { vec2 u = w.x == top ? p.zy : w.y == top ? p.xz : p.xy, gx = w.x == top ? px.zy : w.y == top ? px.xz : px.xy, gy = w.x == top ? py.zy : w.y == top ? py.xz : py.xy; h = 1. - textureGrad(uTilesN, vec3(u, L), gx, gy).z; if (h <= lay) { float k = (lay - h) / max(lay - h + hp - lp, 1e-4); p -= st * k; break; } hp = h; lp = lay; lay += 1. / ${deep}.; p += st; } } }` : ''} vec4 a = vec4(0.); vec3 nn = vec3(0.); float ho = 0.;
          if (w.x > .02) { vec2 u = p.zy; a += textureGrad(uTiles, vec3(u, uLay), px.zy, py.zy) * w.x; vec4 t = textureGrad(uTilesN, vec3(u, uLay), px.zy, py.zy); vec2 q = t.xy * 2. - 1.; nn += vec3(0., q.y, q.x) * w.x; ho += t.z * w.x; }
          if (w.y > .02) { float L = uLay == 2. ? 6. : uLay; vec2 u = p.xz; a += textureGrad(uTiles, vec3(u, L), px.xz, py.xz) * w.y; vec4 t = textureGrad(uTilesN, vec3(u, L), px.xz, py.xz); vec2 q = t.xy * 2. - 1.; nn += vec3(q.x, 0., q.y) * w.y; ho += t.z * w.y; }
          if (w.z > .02) { vec2 u = p.xy; a += textureGrad(uTiles, vec3(u, uLay), px.xy, py.xy) * w.z; vec4 t = textureGrad(uTilesN, vec3(u, uLay), px.xy, py.xy); vec2 q = t.xy * 2. - 1.; nn += vec3(q.x, q.y, 0.) * w.z; ho += t.z * w.z; }
          a.rgb *= a.rgb; float mo = uMoss * smoothstep(.35, .9, n.y + (nz(vWp * .23) - .5) * 1.1) * smoothstep(.35, .6, nz(vWp * .07)); a.rgb = mix(a.rgb, vec3(.040, .060, .028) * (.6 + ho), mo * .8); float big = nz(vWp * .035); a.rgb *= .6 + .8 * big; a.rgb *= .35 + .65 * smoothstep(-.1, 1.5, vWp.y - uFogP.z + big * 1.5);
          a.rgb = mix(a.rgb, vec3(.62, .69, .78) * (.75 + .35 * ho), uSnow * smoothstep(.35, .75, n.y + (nz(vWp * .3) - .5) * .5)); tA = a; tR = mix(a.a, a.a * .45, uWet * smoothstep(.3, .9, n.y)); mir = .34 * uWet * uWet * smoothstep(.96, .995, n.y) * (1. - uSnow) * (1. - .6 * ho); tN = normalize(n + nn * uBump * .9); }`)
        .replace('#include <map_fragment>', 'tri(); diffuseColor.rgb *= tA.rgb;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(tR, .1, 1.);')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(tN, 0.)).xyz);')
    },
  })
}
/** open ground: four layers blended by vertex colour, with rock wherever it is steep */
export function groundMat(layers, o = {}) {
  const m = new T.MeshStandardMaterial({ metalness: 0, roughness: 1, vertexColors: true }), deep = FINE.relief, U = { uTiles: G.tiles, uTilesN: G.tilesN, uLs: { value: new T.Vector4(...layers) }, uSc: { value: o.scale || .28 }, uSteep: { value: o.steep ?? 3 }, uTintG: { value: new T.Color(o.tint || '#ffffff') }, uPuddle: { value: o.puddle ?? .5 }, uWater: { value: o.water ?? -99 } }
  return dress(m, 'ground', {
    key: 'gnd' + deep, grim: 0, mirror: 1, patch: s => {
      Object.assign(s.uniforms, U)
      s.vertexShader = s.vertexShader.replace('varying vec3 vOp;', 'varying vec3 vOp; varying vec3 vWn; attribute vec4 blend; varying vec4 vBl;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vWn = normal; vBl = blend;')
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vOp;', `varying vec3 vOp; varying vec3 vWn; varying vec4 vBl; uniform highp sampler2DArray uTiles, uTilesN; uniform vec4 uLs; uniform vec3 uTintG; uniform float uSc, uSteep, uPuddle, uWater; vec4 tA; vec3 tN; float tR, mir = 0.;
        void gnd() { vec3 n = normalize(vWn), fc = normalize(cross(dFdx(vWp), dFdy(vWp))); fc *= sign(fc.y + 1e-5); float up = min(n.y, mix(n.y, fc.y, .9)); float st = smoothstep(.80, .60, up + (nz(vWp * .29) - .5) * .42 + (nz(vWp * 1.1) - .5) * .16); vec2 u = vWp.xz * uSc; u += (vec2(nz(vWp * .05), nz(vWp.zyx * .05)) - .5) * .25; vec4 w = vBl; vec2 gx = dFdx(u), gy = dFdy(u);
          ${deep ? `{ vec3 V = cameraPosition - vWp; float far = length(V), dp = .075 * uSc * smoothstep(15., 9., far) * smoothstep(.80, .93, n.y) * (1. - st); if (dp > .0004) { V /= far; int b = 0; for (int i = 1; i < 4; i++) if (w[i] > w[b]) b = i; float m = b == 1 ? 1.1 : 1., lay = 0., h = 0., hp = 0., lp = 0.; vec2 s = -V.xz / max(V.y, .30) * dp / ${deep}.;
            for (int i = 0; i <= ${deep}; i++) { h = 1. - textureGrad(uTilesN, vec3(u * m, uLs[b]), gx * m, gy * m).z; if (h <= lay) { u -= s * (lay - h) / max(lay - h + hp - lp, 1e-4); break; } hp = h; lp = lay; lay += 1. / ${deep}.; u += s; } } }` : ''} vec4 a = vec4(0.); vec3 nn = vec3(0.); float sum = 0., best = 0.; vec4 A[4]; vec4 B[4]; float H[4];
          for (int i = 0; i < 4; i++) { H[i] = 0.; if (w[i] < .01) continue; float m = i == 1 ? 1.1 : 1.; vec3 q = vec3(u * m, uLs[i]); A[i] = textureGrad(uTiles, q, gx * m, gy * m); B[i] = textureGrad(uTilesN, q, gx * m, gy * m); H[i] = w[i] * (.35 + B[i].z); best = max(best, H[i]); }
          for (int i = 0; i < 4; i++) { if (w[i] < .01) continue; float k = max(0., H[i] - best + .16); a += vec4(A[i].rgb * A[i].rgb, A[i].a) * k; nn += vec3(B[i].xy * 2. - 1., B[i].z) * k; sum += k; } a /= sum; nn /= sum; float ho = nn.z; vec3 N = normalize(n + vec3(nn.x, 0., nn.y) * .9);
          if (st > .01) { vec3 bw = abs(mix(n, fc, .7)) + .001; bw = pow(bw, vec3(4.)); float s2 = bw.x + bw.z; vec3 p = vWp * .22; vec4 rx = texture(uTiles, vec3(p.zy, uSteep)), rz = texture(uTiles, vec3(p.xy, uSteep)), nx = texture(uTilesN, vec3(p.zy, uSteep)), nz2 = texture(uTilesN, vec3(p.xy, uSteep)); vec4 rc = (rx * bw.x + rz * bw.z) / s2; vec3 rn = (vec3(0., nx.y * 2. - 1., nx.x * 2. - 1.) * bw.x + vec3(nz2.x * 2. - 1., nz2.y * 2. - 1., 0.) * bw.z) / s2;
            vec3 pb = p.zyx * .23 + .37; vec4 bx = texture(uTiles, vec3(pb.xy, uSteep)), bz = texture(uTiles, vec3(pb.zy, uSteep)), mx = texture(uTilesN, vec3(pb.xy, uSteep)), mz = texture(uTilesN, vec3(pb.zy, uSteep)); float hb = (mx.z * bw.x + mz.z * bw.z) / s2, k = smoothstep(.35, .65, nz(vWp * .031)); vec4 bc = (bx * bw.x + bz * bw.z) / s2; rc = mix(rc, bc, .30 + .45 * k); rc.rgb *= .55 + .75 * hb; rn = rn * mix(1., .45, k) + (vec3(0., mx.y * 2. - 1., mx.x * 2. - 1.) * bw.x + vec3(mz.x * 2. - 1., mz.y * 2. - 1., 0.) * bw.z) / s2 * 1.2; rn = normalize(n + rn); a = mix(a, vec4(rc.rgb * rc.rgb, rc.a), st); N = normalize(mix(N, rn, st)); }
          float big = nz(vWp * .021); a.rgb *= uTintG * (.62 + .76 * big); float pd = uPuddle * smoothstep(.56, .66, nz(vWp * .043 + 3.) + (.5 - ho) * .12) * smoothstep(.93, .985, n.y); float wt = smoothstep(uWater + 1.1, uWater + .1, vWp.y); pd = max(pd, wt * .55); a.rgb *= 1. - .55 * pd; tR = mix(a.a * mix(1., .8, uWet), .10, pd); mir = (1. - uSnow) * max(.9 * smoothstep(.25, .8, pd), .10 * uWet * smoothstep(.97, .995, n.y) * (1. - ho)); tN = normalize(mix(N, n, pd * .92)); tA = a; }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = vec3(1.);').replace('#include <map_fragment>', '').replace('#include <roughnessmap_fragment>', 'gnd(); diffuseColor.rgb *= tA.rgb * vColor.rgb; float roughnessFactor = clamp(tR, .06, 1.);')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(tN, 0.)).xyz);')
    },
  })
}
/** sea or flooded floor. height(x,z) texture lets the shoreline foam */
export function waterMat(o = {}) {
  const m = new T.MeshStandardMaterial({ color: o.color || '#0a1c20', metalness: .1, roughness: .12, transparent: true, opacity: 1, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor }), U = { uHgt: { value: o.map || null }, uBox: { value: new T.Vector4(...(o.box || [0, 0, 1, 1])) }, uLevel: { value: o.level || 0 }, uChop: { value: o.chop ?? 1 }, uDeep: { value: o.deep ?? 1.2 }, uFoam: { value: o.foam ?? 1 }, uGlow: { value: new T.Color(o.glow || '#000000') } }
  return dress(m, 'water', {
    key: 'wat' + (o.map ? 1 : 0), grim: 0, patch: s => {
      Object.assign(s.uniforms, U)
      // four long waves: height, and its slope both ways. they die down in the shallows and far from the eye
      const SWELL = 'vec3 swell(vec2 p) { vec3 r = vec3(0.); for (int i = 0; i < 4; i++) { float f = float(i), k = .55 + f * .47, a = .030 / (1. + f * .7); vec2 d = i == 0 ? vec2(.8, .6) : i == 1 ? vec2(-.45, .89) : i == 2 ? vec2(.97, -.24) : vec2(-.7, -.71); float h = dot(p, d) * k + uTime * sqrt(9.8 * k) * .55 + f * 1.9; r += vec3(sin(h) * a, cos(h) * a * k * d); } return r * uChop; } float calm(vec2 p, float deep) { return smoothstep(.05, 1.3, deep) * smoothstep(48., 20., distance(p, cameraPosition.xz)) * 1.6; }', DEEP = o.map ? 'vec2 hu = (q - uBox.xy) / uBox.zw; float dw = all(greaterThan(hu, vec2(0.))) && all(lessThan(hu, vec2(1.))) ? uLevel - texture2D(uHgt, hu).r : 6.;' : 'float dw = 2.;'
      s.vertexShader = s.vertexShader.replace('varying vec3 vOp;', 'varying vec3 vOp; uniform sampler2D uHgt; uniform vec4 uBox; uniform float uLevel, uChop, uTime;' + SWELL).replace(' vOp = position;', ' vOp = position; { vec2 q = (modelMatrix * vec4(position, 1.)).xz; ' + DEEP + ' transformed.y += swell(q).x * calm(q, dw); }')
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vOp;', `varying vec3 vOp; uniform sampler2D uHgt; uniform vec4 uBox; uniform vec3 uGlow; uniform float uLevel, uChop, uDeep, uFoam; float wD, wF; ${SWELL}
        vec3 wav() { vec2 p = vWp.xz; float t = uTime; vec3 n = vec3(0., 1., 0.); float s = .055; for (int i = 0; i < 3; i++) { vec2 d = i == 0 ? vec2(.8, .6) : i == 1 ? vec2(-.5, .86) : vec2(.2, -.97); vec2 q = p * s + d * t * .018 * (1. + float(i)); float e = .012; float a = texture2D(uNoise, q).r; n.xz += vec2(a - texture2D(uNoise, q + vec2(e, 0.)).r, a - texture2D(uNoise, q + vec2(0., e)).r) * 3.2 * uChop / (1. + float(i) * .5); s *= 2.3; } n.xz -= swell(p).yz * calm(p, wD) * 1.4; return normalize(n); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          ${o.map ? 'vec2 hu = (vWp.xz - uBox.xy) / uBox.zw; float gh = all(greaterThan(hu, vec2(0.))) && all(lessThan(hu, vec2(1.))) ? texture2D(uHgt, hu).r : uLevel - 6.; wD = uLevel - gh;' : 'wD = 1.;'}
          float swash = sin(uTime * .55 + nz(vec3(vWp.xz * .02, 0.).xzy) * 9.) * .10; wF = uFoam * (smoothstep(.34, .0, abs(wD - .10 + swash)) * (.35 + .9 * texture2D(uNoise, vWp.xz * .35 + uTime * .01).r) + .5 * smoothstep(.74, .9, texture2D(uNoise, vWp.xz * .06 + uTime * .006).r) * smoothstep(1.4, .4, wD)); wF = clamp(wF, 0., 1.);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .5, .5), wF); diffuseColor.a = clamp(max(smoothstep(-.02, uDeep, wD) * .75 + .22 * step(0., wD), wF * .8), 0., 1.) * smoothstep(-.12, .03, wD);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.09, .8, wF);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(wav(), 0.)).xyz);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uGlow * (.4 + .6 * texture2D(uNoise, vWp.xz * .05 + uTime * .01).r);')
    },
  })
}

/** sky dome: gradient, moon, clouds, stars */
export function makeSky() {
  const U = { ...FOG_UNIFORMS, uNoise: G.noise, uTop: { value: new T.Color('#04080c') }, uMid: { value: new T.Color('#12303a') }, uMoon: { value: new T.Color('#cfe8f0') }, uMoonS: { value: .035 }, uCloud: { value: .7 }, uStars: { value: 1 }, uPulse: { value: 0 } }
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: U, vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }', fragmentShader: `${FOG.replace('varying vec3 vWp;', 'varying vec3 vD;').replace(/vec3 fogged[\s\S]*$/, '')}
    uniform sampler2D uNoise; uniform vec3 uTop, uMid, uMoon; uniform float uMoonS, uCloud, uStars, uPulse;
    float h(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    void main() { vec3 d = normalize(vD); float y = max(d.y, 0.), md = dot(d, uSunDir); vec3 c = mix(uMid, uTop, pow(y, .55)); c = mix(c, uFogB, exp(-y * 9.)); c = mix(uFogA, c, smoothstep(-.12, .04, d.y));
      vec2 q = d.xz / (y + .18); float n = texture2D(uNoise, q * .10 + uTime * .0022).r * .6 + texture2D(uNoise, q * .27 - uTime * .0035).r * .4, n2 = texture2D(uNoise, q * .10 + uSunDir.xz * .02 + uTime * .0022).r * .6 + texture2D(uNoise, q * .27 + uSunDir.xz * .03 - uTime * .0035).r * .4, cl = smoothstep(.62 - .35 * uCloud, .92 - .2 * uCloud, n) * smoothstep(0., .22, d.y);
      float st = step(.9975, h(floor(d * 190.))) * uStars * smoothstep(.1, .5, d.y); c += st * (1. - cl) * vec3(.6, .75, .9) * (.5 + .5 * sin(uTime * 2. + h(floor(d * 190.) + 3.) * 40.));
      float moon = smoothstep(cos(uMoonS), cos(uMoonS * .93), md); c += uMoon * moon * (1. - .85 * cl) * (1.6 + .8 * texture2D(uNoise, d.xy * 3.).r); c += uSunCol * (pow(max(md, 0.), 60.) * 2.2 + pow(max(md, 0.), 7.) * .8);
      c = mix(c, uMid * .55 + uSunCol * (.25 + 1.8 * pow(max(md, 0.), 8.)) * clamp(1. + (n - n2) * 6., .2, 2.2), cl * .85); c += uSunCol * uPulse * (.3 + n); gl_FragColor = vec4(c, 1.); }` })
  const o = new T.Mesh(new T.SphereGeometry(1, 48, 24), m); o.frustumCulled = false; o.renderOrder = -100; o.U = U; return o
}
