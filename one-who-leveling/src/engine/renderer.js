// Rendering core: renderer, cel-shading materials, ink outlines, post-processing.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const QUALITY = {
  low:    { pixelRatio: 1,   bloom: false, antialias: false, outlines: false, maxLights: 3 },
  medium: { pixelRatio: 1.5, bloom: true,  antialias: false, outlines: true,  maxLights: 6 },
  high:   { pixelRatio: 2,   bloom: true,  antialias: true,  outlines: true,  maxLights: 8 },
};

let quality = QUALITY.medium;
export function getQuality() { return quality; }

// --- 3-step toon ramp: gives the flat "manhwa" shading bands ---
let gradientMap;
function getGradient() {
  if (gradientMap) return gradientMap;
  const data = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 255, 255, 255, 255]);
  gradientMap = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradientMap.minFilter = THREE.NearestFilter;
  gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.needsUpdate = true;
  return gradientMap;
}

const toonCache = new Map();
/** Cel-shaded material. Shared by key so many actors don't multiply shader programs. */
export function toon(color, opts = {}) {
  const key = `${color}|${opts.emissive ?? ''}|${opts.ei ?? ''}|${opts.map?.uuid ?? ''}|${opts.transparent ?? ''}|${opts.unique ?? ''}`;
  if (!opts.unique && toonCache.has(key)) return toonCache.get(key);
  const m = new THREE.MeshToonMaterial({
    color, gradientMap: getGradient(), map: opts.map || null,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 1,
    transparent: !!opts.transparent, opacity: opts.opacity ?? 1,
  });
  if (!opts.unique) toonCache.set(key, m);
  return m;
}

/** Unlit glowing material (feeds the bloom pass). */
const glowCache = new Map();
export function glow(color, intensity = 2.2, opts = {}) {
  const key = `${color}|${intensity}|${opts.opacity ?? 1}|${opts.additive ?? ''}`;
  if (!opts.unique && glowCache.has(key)) return glowCache.get(key);
  const c = new THREE.Color(color).multiplyScalar(intensity);
  const m = new THREE.MeshBasicMaterial({
    color: c, transparent: opts.opacity !== undefined || !!opts.additive, opacity: opts.opacity ?? 1,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    depthWrite: !opts.additive, side: opts.side ?? THREE.FrontSide, toneMapped: false,
  });
  if (!opts.unique) glowCache.set(key, m);
  return m;
}

// --- Ink outline via inverted hull (normals smoothed so box edges don't crack) ---
const outlineMatCache = new Map();
function outlineMaterial(thickness, color = 0x05060a) {
  const key = `${thickness}|${color}`;
  if (outlineMatCache.has(key)) return outlineMatCache.get(key);
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      thickness: { value: thickness }, color: { value: new THREE.Color(color) },
    }]),
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      uniform float thickness;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position + normal * thickness, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      uniform vec3 color;
      void main() {
        gl_FragColor = vec4(color, 1.0);
        #include <fog_fragment>
      }`,
    side: THREE.BackSide, fog: true,
  });
  outlineMatCache.set(key, m);
  return m;
}
const hullCache = new WeakMap();
function hullGeometry(geo) {
  if (hullCache.has(geo)) return hullCache.get(geo);
  const g = geo.clone();
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const merged = mergeVertices(g, 1e-3);
  merged.computeVertexNormals();
  hullCache.set(geo, merged);
  return merged;
}
/** Adds a black ink outline to a mesh. thickness is in the mesh's local units. */
export function outline(mesh, thickness = 0.03, color) {
  if (!quality.outlines) return mesh;
  const hull = new THREE.Mesh(hullGeometry(mesh.geometry), outlineMaterial(thickness, color));
  hull.name = 'outline';
  hull.raycast = () => {};
  mesh.add(hull);
  return mesh;
}

// --- Procedural textures (no external assets: everything original) ---
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function floorTexture() {
  return canvasTex(512, (g, s) => {
    const r = rng(7);
    g.fillStyle = '#2a2f3d'; g.fillRect(0, 0, s, s);
    const n = 4, cell = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const off = (y % 2) * cell / 2;
      const v = 38 + r() * 22;
      g.fillStyle = `rgb(${v},${v + 4},${v + 16})`;
      g.fillRect(x * cell + off + 3, y * cell + 3, cell - 6, cell - 6);
      g.fillRect(x * cell + off + 3 - s, y * cell + 3, cell - 6, cell - 6);
      for (let k = 0; k < 6; k++) { // speckle
        g.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.1})`;
        g.beginPath(); g.arc(x * cell + off + r() * cell, y * cell + r() * cell, 2 + r() * 8, 0, 7); g.fill();
      }
    }
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 2;
    for (let k = 0; k < 14; k++) { // cracks
      g.beginPath(); let x = r() * s, y = r() * s; g.moveTo(x, y);
      for (let j = 0; j < 5; j++) { x += (r() - .5) * 60; y += (r() - .5) * 60; g.lineTo(x, y); }
      g.stroke();
    }
    g.strokeStyle = 'rgba(80,190,255,.18)'; g.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) { // faint mana veins
      g.beginPath(); let x = r() * s, y = r() * s; g.moveTo(x, y);
      for (let j = 0; j < 8; j++) { x += (r() - .5) * 50; y += (r() - .5) * 50; g.lineTo(x, y); }
      g.stroke();
    }
  });
}
export function wallTexture() {
  return canvasTex(512, (g, s) => {
    const r = rng(11);
    g.fillStyle = '#14161f'; g.fillRect(0, 0, s, s);
    const rows = 8, h = s / rows;
    for (let y = 0; y < rows; y++) {
      let x = (y % 2) * -40;
      while (x < s) {
        const w = 70 + r() * 60, v = 34 + r() * 20;
        g.fillStyle = `rgb(${v},${v + 2},${v + 12})`;
        g.fillRect(x + 2, y * h + 2, w - 4, h - 4);
        g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x + 2, y * h + 2, w - 4, 4);
        x += w;
      }
    }
  });
}

// --- Renderer + post ---
export function createRenderer(container, qualityKey = 'medium') {
  quality = QUALITY[qualityKey] || QUALITY.medium;
  const renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070e);
  scene.fog = new THREE.FogExp2(0x0a0e1e, 0.02);

  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 160);

  let composer = null, bloom = null;
  if (quality.bloom) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), 0.85, 0.55, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    // keep framing comfortable on very wide phones
    camera.fov = w / h > 2 ? 52 : 58;
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  return {
    renderer, scene, camera, bloom,
    render() { composer ? composer.render() : renderer.render(scene, camera); },
  };
}
