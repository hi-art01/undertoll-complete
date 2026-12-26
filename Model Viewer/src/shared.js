// Used by both the page and server.mjs, so they agree on what counts as a model and how pictures are named.
export const FORMATS = ['glb', 'gltf', 'fbx', 'obj', 'stl', 'ply', 'dae', '3mf']
export const extOf = name => (/\.([a-z0-9]+)$/i.exec(name)?.[1] || '').toLowerCase()

/** Short stable name for a model's preview picture. Changes whenever the file does. */
export function keyOf(path, size, mtime) {
  const s = `${path.toLowerCase()}|${size}|${Math.floor(mtime / 1000)}`
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0')
}
