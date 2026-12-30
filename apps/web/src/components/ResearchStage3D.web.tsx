import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ResearchMetric } from '../data/mentorResearch';

interface Props { metrics: ResearchMetric[]; selectedIndex: number; onSelect: (index: number) => void; sameSamplePair?: [number, number]; height?: number; compact?: boolean; }

function roundedBox(w: number, r: number) {
  const s = new THREE.Shape(), h = w / 2;
  s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r); s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: true, bevelThickness: 0.032, bevelSize: 0.032, bevelSegments: 4, curveSegments: 12 });
  return g.rotateX(-Math.PI / 2).translate(0, 0.032, 0);
}

export function ResearchStage3D({ metrics, selectedIndex, onSelect, sameSamplePair, height = 450, compact = false }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null), topRefs = useRef<(HTMLButtonElement | null)[]>([]), botRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onSelectRef = useRef(onSelect); onSelectRef.current = onSelect;
  const stateRef = useRef({ metrics, selectedIndex, sameSamplePair }); stateRef.current = { metrics, selectedIndex, sameSamplePair };
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof window === 'undefined') return;
    const probe = document.createElement('canvas');
    if (!probe.getContext('webgl2') && !probe.getContext('webgl')) { setWebglFailed(true); return; }
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch { setWebglFailed(true); return; }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(el.clientWidth || 640, height);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.outputColorSpace = THREE.SRGBColorSpace;
    Object.assign(renderer.domElement.style, { display: 'block', width: '100%', height: '100%' }); el.innerHTML = ''; el.appendChild(renderer.domElement);

    const scene = new THREE.Scene(); scene.background = new THREE.Color('#F6F2EA'); scene.fog = new THREE.Fog('#F6F2EA', 13, 25);
    const pmrem = new THREE.PMREMGenerator(renderer), envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture; scene.environmentIntensity = 0.82;
    const camera = new THREE.PerspectiveCamera(30, (el.clientWidth || 640) / height, 0.1, 60);
    const key = new THREE.DirectionalLight('#FFFBF4', 1.3); key.position.set(4.5, 9.5, 6.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004;
    Object.assign(key.shadow.camera, { near: 2, far: 24, left: -5, right: 5, top: 5, bottom: -5 });
    scene.add(camera, new THREE.HemisphereLight('#FFFFFF', '#E5DDD0', 0.88), key);

    const shadowGeo = new THREE.PlaneGeometry(20, 20), shadowMat = new THREE.ShadowMaterial({ opacity: 0.09 });
    const ground = new THREE.Mesh(shadowGeo, shadowMat); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    const plinthGeo = new THREE.BoxGeometry(6.3, 0.14, 2.05), plinthMat = new THREE.MeshStandardMaterial({ color: '#ECE6DB', roughness: 0.82, metalness: 0.02 });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat); plinth.position.set(0, 0.07, 0); plinth.receiveShadow = plinth.castShadow = true;
    const railGeo = new THREE.BoxGeometry(5.8, 0.012, 0.012), railMat = new THREE.MeshBasicMaterial({ color: '#D3CABE', transparent: true, opacity: 0.8 });
    const MAX_H = 2.95, BASE_Y = 0.14;
    scene.add(ground, plinth, ...[0.25, 0.5, 0.75, 1].map((f) => { const r = new THREE.Mesh(railGeo, railMat); r.position.set(0, BASE_Y + f * MAX_H, -0.78); return r; }));

    const sleeveGeo = roundedBox(0.82, 0.16), coreGeo = roundedBox(0.66, 0.12), xs = [-2.1, -0.7, 0.7, 2.1];
    const sleeveMat = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.14, metalness: 0.02, transparent: true, opacity: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.14, depthWrite: false });
    const pillars = xs.map((x, i) => {
      const sleeve = new THREE.Mesh(sleeveGeo, sleeveMat); sleeve.position.set(x, BASE_Y, 0); sleeve.scale.set(1, MAX_H, 1); sleeve.userData.index = i;
      const coreMat = new THREE.MeshPhysicalMaterial({ color: '#C5BEB2', roughness: 0.26, metalness: 0.06, clearcoat: 0.35, clearcoatRoughness: 0.22 });
      const core = new THREE.Mesh(coreGeo, coreMat); core.position.set(x, BASE_Y, 0); core.castShadow = core.receiveShadow = true; core.userData.index = i;
      scene.add(core, sleeve); return { core, coreMat, sleeve, curH: 0.25 };
    });

    const pairMat = new THREE.MeshStandardMaterial({ color: '#F25433', roughness: 0.3, transparent: true, opacity: 0.78 });
    let pairMesh: THREE.Mesh | null = null, lastPairKey = '', targetAz = 0.2, curAz = 0.2, targetEl = 0.28, curEl = 0.28, dragging = false, moved = false, px = 0, py = 0;
    const raycaster = new THREE.Raycaster(), ptr = new THREE.Vector2(), proj = new THREE.Vector3(), canvas = renderer.domElement;
    const pick = (cx: number, cy: number) => {
      const r = canvas.getBoundingClientRect(); ptr.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ptr, camera); const hits = raycaster.intersectObjects(pillars.flatMap((p) => [p.sleeve, p.core]), false);
      return hits.length ? (hits[0].object.userData.index as number) : -1;
    };
    const onDown = (e: PointerEvent) => { dragging = true; moved = false; px = e.clientX; py = e.clientY; };
    const onMove = (e: PointerEvent) => {
      if (!dragging) { canvas.style.cursor = pick(e.clientX, e.clientY) >= 0 ? 'pointer' : 'grab'; return; }
      const dx = e.clientX - px, dy = e.clientY - py; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      targetAz = Math.max(-0.56, Math.min(0.56, targetAz - dx * 0.006)); targetEl = Math.max(0.16, Math.min(0.52, targetEl + dy * 0.004));
      px = e.clientX; py = e.clientY; canvas.style.cursor = 'grabbing';
    };
    const onUp = (e: PointerEvent) => { if (dragging && !moved) { const hit = pick(e.clientX, e.clientY); if (hit >= 0) onSelectRef.current(hit); } dragging = false; canvas.style.cursor = 'grab'; };
    canvas.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
    const ro = new ResizeObserver(() => { const w = el.clientWidth || 640; camera.aspect = w / height; camera.updateProjectionMatrix(); renderer.setSize(w, height); });
    ro.observe(el);

    const clock = new THREE.Clock(), activeCol = new THREE.Color('#F25433'), idleCol = new THREE.Color('#C5BEB2'); let raf = 0;
    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime(), { metrics: curMetrics, selectedIndex: sel, sameSamplePair: pair } = stateRef.current;
      curAz += (targetAz + (dragging ? 0 : Math.sin(t * 0.5) * 0.06) - curAz) * 0.08; curEl += (targetEl - curEl) * 0.08;
      const dist = camera.aspect < 1.35 ? 8.8 * (1.35 / Math.max(0.78, camera.aspect)) : 8.8;
      camera.position.set(Math.sin(curAz) * Math.cos(curEl) * dist, Math.sin(curEl) * dist + 1.05, Math.cos(curAz) * Math.cos(curEl) * dist); camera.lookAt(0, 1.55, 0);
      let movingH = false; const w = el.clientWidth || 640;
      pillars.forEach((p, idx) => {
        const m = curMetrics[idx], targetH = m ? Math.max(0.18, (m.value / 100) * MAX_H) : 0.2;
        if (Math.abs(targetH - p.curH) > 0.002) movingH = true; p.curH += (targetH - p.curH) * 0.12;
        const isSel = idx === sel; p.core.scale.set(isSel ? 1.04 : 0.98, p.curH, isSel ? 1.04 : 0.98);
        p.coreMat.color.lerp(isSel ? activeCol : idleCol, 0.14); p.coreMat.emissive.copy(activeCol); p.coreMat.emissiveIntensity = isSel ? 0.14 : 0;
        const topBtn = topRefs.current[idx], botBtn = botRefs.current[idx];
        if (topBtn) { proj.set(xs[idx], BASE_Y + MAX_H + 0.34, 0).project(camera); topBtn.style.transform = `translate3d(${(proj.x * 0.5 + 0.5) * w}px, ${(-proj.y * 0.5 + 0.5) * height}px, 0) translate(-50%, -50%)`; }
        if (botBtn) { proj.set(xs[idx], 0.02, 1.12).project(camera); botBtn.style.transform = `translate3d(${(proj.x * 0.5 + 0.5) * w}px, ${(-proj.y * 0.5 + 0.5) * height}px, 0) translate(-50%, -50%)`; }
      });
      const pairKey = pair ? `${pair[0]}-${pair[1]}` : '';
      if (pairKey !== lastPairKey || (pair && movingH)) {
        if (pairMesh) { scene.remove(pairMesh); pairMesh.geometry.dispose(); pairMesh = null; }
        if (pair) {
          const [a, b] = pair, ya = BASE_Y + pillars[a].curH + 0.1, yb = BASE_Y + pillars[b].curH + 0.1;
          pairMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(xs[a], ya, 0.44), new THREE.Vector3((xs[a] + xs[b]) / 2, Math.max(ya, yb) + 0.25, 0.44), new THREE.Vector3(xs[b], yb, 0.44)), 24, 0.015, 8, false), pairMat);
          scene.add(pairMesh);
        }
        lastPairKey = pairKey;
      }
      renderer.render(scene, camera);
    };
    animate();
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp);
      if (pairMesh) pairMesh.geometry.dispose();
      [shadowGeo, shadowMat, plinthGeo, plinthMat, railGeo, railMat, sleeveGeo, coreGeo, sleeveMat, pairMat].forEach((d) => d.dispose());
      pillars.forEach((p) => p.coreMat.dispose()); envRT.dispose(); pmrem.dispose(); renderer.dispose();
    };
  }, [height]);

  if (webglFailed) {
    return (
      <View style={[st.fb, { height }]}>
        <View style={st.fbBars}>
          {metrics.map((m, idx) => (
            <Pressable key={m.id} onPress={() => onSelect(idx)} style={st.fbCol}>
              <Text style={st.fbVal}>{m.displayValue}</Text>
              <View style={st.fbTrack}><View style={{ width: '100%', borderRadius: 10, height: `${Math.max(10, m.value)}%`, backgroundColor: idx === selectedIndex ? '#F25433' : '#C5BEB2' }} /></View>
              <Text style={st.fbLbl} numberOfLines={2}>{m.shortLabel}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    );
  }
  return (
    <div style={{ position: 'relative', width: '100%', height, borderRadius: 16, overflow: 'hidden', touchAction: 'pan-y' }}>
      <div ref={hostRef} style={{ width: '100%', height: '100%' }} />
      {metrics.map((m, idx) => {
        const on = idx === selectedIndex;
        return (
          <div key={m.id}>
            <button ref={(el) => { topRefs.current[idx] = el; }} onClick={() => onSelect(idx)} style={{ position: 'absolute', top: 0, left: 0, border: 0, padding: '3px 8px', borderRadius: 8, cursor: 'pointer', fontFamily: 'Be Vietnam Pro, sans-serif', fontVariantNumeric: 'tabular-nums', fontSize: compact ? 12 : 13, fontWeight: 700, background: on ? '#F25433' : 'rgba(255,255,255,0.9)', color: on ? '#FFFFFF' : '#161615', boxShadow: '0 1px 4px rgba(22,22,21,0.08)' }}>{m.displayValue}</button>
            <button ref={(el) => { botRefs.current[idx] = el; }} onClick={() => onSelect(idx)} style={{ position: 'absolute', top: 0, left: 0, border: 0, padding: '2px 4px', borderRadius: 6, cursor: 'pointer', fontFamily: 'Be Vietnam Pro, sans-serif', fontSize: compact ? 10 : 11.5, lineHeight: 1.2, maxWidth: compact ? 74 : 130, textAlign: 'center', fontWeight: on ? 600 : 500, background: 'transparent', color: on ? '#161615' : '#6A665F' }}>{m.shortLabel}</button>
          </div>
        );
      })}
    </div>
  );
}

const st = StyleSheet.create({
  fb: { width: '100%', borderRadius: 16, backgroundColor: '#F6F2EA', justifyContent: 'center', padding: 20 },
  fbBars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', gap: 12 },
  fbCol: { flex: 1, alignItems: 'center', gap: 8 },
  fbTrack: { width: '100%', maxWidth: 56, height: 150, justifyContent: 'flex-end', backgroundColor: '#EAE3D7', borderRadius: 10, overflow: 'hidden' },
  fbVal: { fontFamily: 'Be Vietnam Pro', fontSize: 15, fontWeight: '700', color: '#161615' },
  fbLbl: { fontFamily: 'Be Vietnam Pro', fontSize: 12, color: '#575550', textAlign: 'center' },
});
