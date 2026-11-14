import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { ProteinModel, ProteinResidue, SecondaryType, SulfurAtom } from '../lib/pdb';
import { morphCoordinates } from '../lib/model';

type Props = {
  model: ProteinModel | null;
  unfolded: number;
  compare: boolean;
  showHelices: boolean;
  showSheets: boolean;
  showDisulfides: boolean;
};

const COLORS: Record<SecondaryType, number> = {
  helix: 0x55d6d2,
  sheet: 0xf4bf64,
  loop: 0xc7d1d8,
};

function disposeGroup(group: THREE.Group) {
  group.traverse((object) => {
    if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
      object.geometry.dispose();
      const material = object.material;
      if (Array.isArray(material)) material.forEach((item) => item.dispose());
      else material.dispose();
    }
  });
  group.clear();
}

function makeRibbon(points: THREE.Vector3[], width: number, arrow: boolean, color: number, opacity = 1) {
  const curve = new THREE.CatmullRomCurve3(points);
  const steps = Math.max(points.length * 5, 20);
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const position = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    let side = tangent.clone().cross(new THREE.Vector3(0, 1, 0));
    if (side.lengthSq() < 0.001) side = tangent.clone().cross(new THREE.Vector3(1, 0, 0));
    side.normalize();
    let taper = 1;
    if (arrow && t > 0.78) taper = Math.max(0.08, 1 - (t - 0.78) / 0.22);
    const halfWidth = width * taper * 0.5;
    const left = position.clone().addScaledVector(side, halfWidth);
    const right = position.clone().addScaledVector(side, -halfWidth);
    vertices.push(left.x, left.y, left.z, right.x, right.y, right.z);
    if (i < steps) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.16,
    roughness: 0.4,
    side: THREE.DoubleSide,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
  });
  return new THREE.Mesh(geometry, material);
}

function runsOfType(residues: ProteinResidue[], type: SecondaryType): ProteinResidue[][] {
  const runs: ProteinResidue[][] = [];
  let active: ProteinResidue[] = [];
  for (const residue of residues) {
    if (residue.secondary === type) active.push(residue);
    else if (active.length) {
      if (active.length > 1) runs.push(active);
      active = [];
    }
  }
  if (active.length > 1) runs.push(active);
  return runs;
}

function vectorsFromResidues(residues: ProteinResidue[], coords: THREE.Vector3[]) {
  const bySeq = new Map<number, THREE.Vector3>();
  residues.forEach((residue, index) => {
    const coordinate = coords[index];
    if (coordinate) bySeq.set(residue.seq, coordinate);
  });
  return bySeq;
}

function renderProtein(
  group: THREE.Group,
  model: ProteinModel,
  amount: number,
  options: { helices: boolean; sheets: boolean; disulfides: boolean },
  opacity = 1,
) {
  disposeGroup(group);
  const morphedPositions = morphCoordinates(model, amount);
  const coords = morphedPositions.map(([x, y, z]) => new THREE.Vector3(x * 0.15, y * 0.15, z * 0.15));
  const coordBySeq = vectorsFromResidues(model.residues, coords);
  const indexBySeq = new Map<number, number>();
  model.residues.forEach((residue, index) => indexBySeq.set(residue.seq, index));

  // The continuous tube is the complete connected C-alpha trace; colored overlays identify SS elements.
  const backboneCurve = new THREE.CatmullRomCurve3(coords);
  const backbone = new THREE.Mesh(
    new THREE.TubeGeometry(backboneCurve, Math.max(180, coords.length * 3), 0.12, 7, false),
    new THREE.MeshStandardMaterial({ color: 0x8998a2, roughness: 0.62, transparent: opacity < 1, opacity: 0.58 * opacity }),
  );
  group.add(backbone);

  if (options.helices) {
    for (const run of runsOfType(model.residues, 'helix')) {
      const points = run.map((residue) => coordBySeq.get(residue.seq)).filter((point): point is THREE.Vector3 => Boolean(point));
      if (points.length < 3) continue;
      const curve = new THREE.CatmullRomCurve3(points);
      group.add(new THREE.Mesh(
        new THREE.TubeGeometry(curve, points.length * 5, 0.245, 10, false),
        new THREE.MeshStandardMaterial({ color: COLORS.helix, metalness: 0.24, roughness: 0.34, transparent: opacity < 1, opacity }),
      ));
    }
  }

  if (options.sheets) {
    for (const run of runsOfType(model.residues, 'sheet')) {
      const points = run.map((residue) => coordBySeq.get(residue.seq)).filter((point): point is THREE.Vector3 => Boolean(point));
      if (points.length < 3) continue;
      group.add(makeRibbon(points, 0.9, true, COLORS.sheet, opacity));
    }
  }

  if (options.disulfides) {
    const sulfurBySeq = new Map<number, SulfurAtom>();
    model.sulfurs.forEach((atom) => sulfurBySeq.set(atom.residue, atom));
    for (const bond of model.disulfides) {
      const a = sulfurBySeq.get(bond.a);
      const b = sulfurBySeq.get(bond.b);
      const ia = indexBySeq.get(bond.a);
      const ib = indexBySeq.get(bond.b);
      const nativeA = model.residues[ia ?? -1];
      const nativeB = model.residues[ib ?? -1];
      if (!a || !b || !nativeA || !nativeB || ia === undefined || ib === undefined) continue;
      const deltaA = morphedPositions[ia].map((value, axis) => value - nativeA.xyz[axis]) as [number, number, number];
      const deltaB = morphedPositions[ib].map((value, axis) => value - nativeB.xyz[axis]) as [number, number, number];
      const start = new THREE.Vector3((a.xyz[0] + deltaA[0]) * 0.15, (a.xyz[1] + deltaA[1]) * 0.15, (a.xyz[2] + deltaA[2]) * 0.15);
      const end = new THREE.Vector3((b.xyz[0] + deltaB[0]) * 0.15, (b.xyz[1] + deltaB[1]) * 0.15, (b.xyz[2] + deltaB[2]) * 0.15);
      const curve = new THREE.LineCurve3(start, end);
      group.add(new THREE.Mesh(
        new THREE.TubeGeometry(curve, 16, 0.055, 6, false),
        new THREE.MeshStandardMaterial({ color: 0xe2a84f, emissive: 0x57350d, metalness: 0.35, roughness: 0.35, transparent: opacity < 1, opacity }),
      ));
    }
  }
}

export function ProteinViewer({ model, unfolded, compare, showHelices, showSheets, showDisulfides }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef(unfolded);
  const optionsRef = useRef({ helices: showHelices, sheets: showSheets, disulfides: showDisulfides, compare });
  const resetRef = useRef<(() => void) | null>(null);

  useEffect(() => { targetRef.current = unfolded; }, [unfolded]);
  useEffect(() => {
    optionsRef.current = { helices: showHelices, sheets: showSheets, disulfides: showDisulfides, compare };
    if (model) window.dispatchEvent(new CustomEvent('lysozyme:refresh-view'));
  }, [compare, model, showDisulfides, showHelices, showSheets]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !model) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#101a22');
    const camera = new THREE.PerspectiveCamera(38, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 1000);
    camera.position.set(0, 0, 11);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.domElement.className = 'protein-canvas';
    renderer.domElement.setAttribute('aria-label', 'Interaktive dreidimensionale Cartoon-Darstellung des Lysozyms 1LYZ');
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe7f5ff, 0x182630, 2.1));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
    keyLight.position.set(8, 9, 11);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x8ec9c9, 1.0);
    fillLight.position.set(-9, -2, 7);
    scene.add(fillLight);

    const proteinGroup = new THREE.Group();
    const ghostGroup = new THREE.Group();
    scene.add(ghostGroup, proteinGroup);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 5.5;
    controls.maxDistance = 40;
    controls.target.set(0, 0, 0);
    resetRef.current = () => {
      camera.position.set(0, 0, 11);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    let current = targetRef.current;
    let frame = 0;
    let disposed = false;
    let lastGhostState: boolean | null = null;
    const draw = () => {
      if (disposed) return;
      const opts = optionsRef.current;
      renderProtein(proteinGroup, model, current, opts, 1);
      if (lastGhostState !== opts.compare) {
        disposeGroup(ghostGroup);
        if (opts.compare) renderProtein(ghostGroup, model, 0, { helices: true, sheets: true, disulfides: false }, 0.2);
        lastGhostState = opts.compare;
      }
    };
    draw();

    const onRefresh = () => draw();
    window.addEventListener('lysozyme:refresh-view', onRefresh);
    const resizeObserver = new ResizeObserver(() => {
      if (!host.clientWidth || !host.clientHeight) return;
      camera.aspect = host.clientWidth / host.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(host.clientWidth, host.clientHeight);
    });
    resizeObserver.observe(host);

    const animate = () => {
      if (disposed) return;
      frame += 1;
      const target = targetRef.current;
      const delta = target - current;
      if (Math.abs(delta) > 0.0015) {
        current += delta * 0.085;
        if (frame % 2 === 0) draw();
      } else if (Math.abs(delta) > 0) {
        current = target;
        draw();
      }
      controls.update();
      renderer.render(scene, camera);
      requestAnimationFrame(animate);
    };
    const animationId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(animationId);
      window.removeEventListener('lysozyme:refresh-view', onRefresh);
      resizeObserver.disconnect();
      controls.dispose();
      disposeGroup(proteinGroup);
      disposeGroup(ghostGroup);
      renderer.dispose();
      renderer.domElement.remove();
      resetRef.current = null;
    };
  }, [model]);

  return (
    <div className="protein-viewer-shell">
      <div className="protein-viewer" ref={hostRef}>
        {!model && (
          <div className="viewer-empty">
            <div className="viewer-empty-mark">α β</div>
            <strong>Native Struktur wird geladen</strong>
            <span>Die 1LYZ-PDB-Koordinaten werden lokal benötigt.</span>
          </div>
        )}
      </div>
      {model && (
        <div className="viewer-toolbar">
          <button type="button" onClick={() => resetRef.current?.()} title="Kameraposition zurücksetzen" aria-label="Kameraposition zurücksetzen">↺</button>
          <span>Ziehe zum Drehen · Pinch / Mausrad zum Zoomen</span>
        </div>
      )}
      <div className="viewer-state-badge"><span className="live-dot" /> Didaktisches Strukturmodell</div>
    </div>
  );
}
