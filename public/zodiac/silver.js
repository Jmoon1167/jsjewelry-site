// Polished .999 silver for coins modelled at true size (millimetres, coin lying in XY, front = +Z, up = +Y).
// Shape detail: object-space normal map. *_s maps: R = ambient occlusion, G = roughness, B = dark tone left in the recesses.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Studio cards, in the viewer's frame (x right, y up, z towards the viewer). The studio stays with the viewer,
// so turning the coin rolls the light across it the way it does in the hand.
export const STUDIO = /*LIGHTS*/{"base": [0.01, 0.045], "tint": [1.0, 0.995, 0.985], "cards": [{"c": [-0.7, 0.6, 0.4], "w": 0.5, "h": 0.26, "I": 7.0, "s": 0.05, "g": 0.3}, {"c": [-0.33, 0.4, 0.86], "w": 0.2, "h": 0.055, "I": 1.7, "s": 0.035, "g": 0.5}, {"c": [0.1, 0.62, 0.78], "w": 0.3, "h": 0.05, "I": 1.7, "s": 0.035, "g": 0.0}, {"c": [0.25, 0.93, 0.25], "w": 0.95, "h": 0.12, "I": 6.5, "s": 0.04, "g": 0.0}, {"c": [0.44, 0.1, 0.89], "w": 0.045, "h": 0.34, "I": 1.7, "s": 0.03, "g": 0.4}, {"c": [0.84, 0.1, 0.5], "w": 0.14, "h": 0.75, "I": 4.5, "s": 0.05, "g": 0.3}, {"c": [-0.5, -0.16, 0.85], "w": 0.035, "h": 0.24, "I": 1.2, "s": 0.03, "g": 0.2}, {"c": [-0.92, -0.2, 0.32], "w": 0.1, "h": 0.65, "I": 3.2, "s": 0.05, "g": 0.2}, {"c": [0.05, -0.5, 0.86], "w": 0.36, "h": 0.04, "I": 0.9, "s": 0.035, "g": 0.0}, {"c": [0.1, -0.86, 0.48], "w": 0.75, "h": 0.13, "I": 2.2, "s": 0.05, "g": 0.0}, {"c": [-0.05, 0.07, 1.0], "w": 0.12, "h": 0.08, "I": 0.6, "s": 0.18, "g": 0.5}]}/*END*/;

function studioTexture(renderer) {
  const c = STUDIO.cards, f = a => a.map(x => x.toFixed(4)).join(',');
  const cards = c.map(k => `col += card(d, vec3(${f(k.c)}), vec2(${f([k.w, k.h])}), ${k.I.toFixed(3)}, ${k.s.toFixed(3)}, ${k.g.toFixed(3)});`).join('\n');
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 u;
      float card(vec3 d, vec3 c, vec2 s, float I, float soft, float g){
        c = normalize(c); float k = dot(d, c); if (k <= 0.) return 0.;
        vec3 x = normalize(cross(abs(c.y) > .99 ? vec3(0.,0.,1.) : vec3(0.,1.,0.), c)), y = cross(c, x);
        vec2 p = vec2(dot(d, x), dot(d, y)) / k;
        vec2 e = smoothstep(s + soft, s - soft, abs(p));
        return I * e.x * e.y * (1. + g * clamp(p.y / s.y, -1., 1.)); }
      void main(){
        float ph = (u.x - .5) * 6.2831853, th = (u.y - .5) * 3.14159265;
        vec3 d = vec3(cos(th) * cos(ph), sin(th), cos(th) * sin(ph));
        float col = mix(${STUDIO.base[0].toFixed(3)}, ${STUDIO.base[1].toFixed(3)}, smoothstep(-1., 1., d.y));
        ${cards}
        gl_FragColor = vec4(col * vec3(${f(STUDIO.tint)}), 1.); }`,
    depthTest: false, depthWrite: false });
  const rt = new THREE.WebGLRenderTarget(1024, 512, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  rt.texture.mapping = THREE.EquirectangularReflectionMapping;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
  const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  const s = new THREE.Scene(); s.add(quad); renderer.setRenderTarget(rt); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null);
  renderer.toneMapping = tm;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(rt.texture).texture;
  pm.dispose(); rt.dispose(); mat.dispose(); quad.geometry.dispose();
  return env;
}

export async function loadSilverCoin(renderer, base, redraw) {
  const env = studioTexture(renderer), turn = { value: new THREE.Matrix3() };
  const tl = new THREE.TextureLoader(), an = renderer.capabilities.getMaxAnisotropy();
  const tex = async (f, wrap) => { const t = await tl.loadAsync(base + f); t.colorSpace = THREE.NoColorSpace; t.anisotropy = an; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const gl = new GLTFLoader(); gl.setMeshoptDecoder(MeshoptDecoder);
  const [g, fn, fs, bn, bs, micro] = await Promise.all([gl.loadAsync(base + 'coin.glb'), tex('front_n.webp'), tex('front_s.webp'), tex('back_n.webp'), tex('back_s.webp'), tex('micro.webp', true)]);

  function silver(nmap, smap) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .2, envMap: env });
    if (nmap) { m.normalMap = nmap; m.normalMapType = THREE.ObjectSpaceNormalMap; }
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uS: { value: smap }, uMicro: { value: micro }, uTurn: turn });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
      let f = sh.fragmentShader;
      f = f.replace('#include <common>', `#include <common>
        varying vec3 vO; uniform sampler2D uS, uMicro; uniform mat3 uTurn; vec3 gS; vec3 gM;`);
      f = f.replace('#include <map_fragment>', nmap
        ? `gS = texture2D(uS, vNormalMapUv).rgb; gM = texture2D(uMicro, vO.xy / 7.).rgb;`
        : `gS = vec3(1., .24, .0); gM = texture2D(uMicro, vec2((abs(vO.x) > abs(vO.y) ? vO.y : vO.x) / 14., vO.z / 5.)).rgb;`);
      f = f.replace('#include <map_fragment>', '');
      f = f.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 bright = vec3(.968, .960, .943), dark = vec3(.070, .068, .067);
        diffuseColor.rgb = mix(bright, dark, smoothstep(.0, 1., gS.b));`);
      f = f.replace('#include <roughnessmap_fragment>', `float roughnessFactor = clamp(gS.g + (gM.b - .5) * .07, .08, 1.);`);
      const bump = `vec2 mm = (gM.rg - .5) * ${nmap ? '.11' : '.10'} * (1. - gS.b);`;
      f = f.replace('#include <normal_fragment_maps>', nmap ? `
        normal = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; ${bump}
        normal = normalize(normalMatrix * normalize(normal + vec3(mm, 0.)));` : `${bump} normal = normalize(normal + vec3(mm, 0.));`);
      f = f.replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replaceAll('inverseTransformDirection( reflectVec, viewMatrix )', 'uTurn * reflectVec').replaceAll('inverseTransformDirection( normal, viewMatrix )', 'uTurn * normal'));
      // light that the relief itself blocks: mostly silver reflecting silver, so it dims instead of going black
      f = f.replace('#include <aomap_fragment>', `
        float nv = saturate(dot(geometryNormal, geometryViewDir));
        float so = saturate(pow(nv + gS.r, exp2(-10. * material.roughness - 1.)) - 1. + gS.r);
        reflectedLight.indirectSpecular *= mix(.22, 1., so * so);`);
      // soften only where the relief turns faster than a pixel can show, so edges do not sparkle into dots
      f = f.replace('#include <lights_physical_fragment>', THREE.ShaderChunk.lights_physical_fragment.replaceAll('nonPerturbedNormal', '(normal * .7)'));
      sh.fragmentShader = f;
    };
    return m;
  }
  const mats = { front: silver(fn, fs), back: silver(bn, bs), body: silver() };
  const group = new THREE.Group(), v = new THREE.Vector3();
  g.scene.updateMatrixWorld(true);
  const list = []; g.scene.traverse(o => { if (o.isMesh) list.push(o); });
  for (const o of list) {
    const key = ['front', 'back', 'body'].find(k => { for (let p = o; p; p = p.parent) if (p.name.startsWith(k)) return true; });
    const M = o.matrixWorld.clone(), geo = o.geometry, p = geo.attributes.position, n = p.count, P = new Float32Array(n * 3), U = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); v.toArray(P, i * 3); U[i * 2] = ((key === 'back' ? -v.x : v.x) + 16.5) / 33; U[i * 2 + 1] = (v.y + 16.5) / 33; }
    const q = new THREE.BufferGeometry(); q.setIndex(geo.index); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    if (geo.attributes.normal) q.setAttribute('normal', geo.attributes.normal); else q.computeVertexNormals();
    group.add(new THREE.Mesh(q, mats[key]));
  }
  group.scale.setScalar(1 / 16.5);      // corner radius 16.5 mm -> 1 unit, like the other coins
  return { group, setLight(rad) { const c = Math.cos(rad), s = Math.sin(rad); turn.value.set(c, s, 0, -s, c, 0, 0, 0, 1); redraw && redraw(); } };
}
