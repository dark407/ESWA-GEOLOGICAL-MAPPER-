import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Crosshair, Eye, Layers, RotateCcw } from 'lucide-react';
import type {
  BuiltTunnelBranch,
  JointAnchorPoint,
  JointCrossNetworkResult,
  TunnelSectionZone,
  Vec3,
} from '../engine/advanceTunnelStretchEngine';
import { vecDot, vecSub } from '../engine/advanceTunnelStretchEngine';

export interface PickedTunnelPoint {
  tunnelId: string;
  tunnelName: string;
  rd: number;
  zone: TunnelSectionZone;
  suggestedAnchor: JointAnchorPoint;
  uPerimeter: number;
  worldPos: Vec3;
  localRight: number;
  localUp: number;
}

export interface AdvanceStretch3DViewportProps {
  network: BuiltTunnelBranch[];
  evaluatedJoints: JointCrossNetworkResult[];
  draftJointEval: JointCrossNetworkResult | null;
  focusedJointId: string | null;
  activeTunnelId: string;
  pickedPoint?: PickedTunnelPoint | null;
  onPickTunnelPoint?: (point: PickedTunnelPoint) => void;
  onSelectJoint?: (jointId: string) => void;
}

/** Map geotechnical ENU (x=East, y=North, z=Up) to right-handed Three.js Y-up (X=East, Y=Up, Z=-North) */
function toThree(v: Vec3): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.z, -v.y);
}

/** Inverse map from Three.js Y-up back to geotechnical ENU */
function fromThree(p: THREE.Vector3): Vec3 {
  return { x: p.x, y: -p.z, z: p.y };
}

function zoneToLabel(zone: TunnelSectionZone): string {
  switch (zone) {
    case 'CROWN':
      return 'Crown / Arch';
    case 'LEFT_WALL':
      return 'Left Wall';
    case 'RIGHT_WALL':
      return 'Right Wall';
    case 'INVERT':
      return 'Invert / Floor';
  }
}

/** Given a world ENU point on a tunnel wall, resolve its exact chainage RD, zone, and perimeter offset */
function resolvePickedPointOnTunnel(built: BuiltTunnelBranch, worldPos: Vec3): PickedTunnelPoint {
  const { samples, section } = built;
  // Find nearest centerline sample segment
  let bestRd = built.startRd;
  let bestDistSq = Infinity;
  let bestSample = samples[0];

  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const ab = vecSub(b.pos, a.pos);
    const abLenSq = vecDot(ab, ab);
    let t = 0;
    if (abLenSq > 1e-8) {
      t = Math.max(0, Math.min(1, vecDot(vecSub(worldPos, a.pos), ab) / abLenSq));
    }
    const proj: Vec3 = {
      x: a.pos.x + ab.x * t,
      y: a.pos.y + ab.y * t,
      z: a.pos.z + ab.z * t,
    };
    const dVec = vecSub(worldPos, proj);
    const dSq = vecDot(dVec, dVec);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestRd = a.rd + (b.rd - a.rd) * t;
      bestSample = t < 0.5 ? a : b;
    }
  }

  const rel = vecSub(worldPos, bestSample.pos);
  const localRight = vecDot(rel, bestSample.right);
  const localUp = vecDot(rel, bestSample.up);

  // Find nearest perimeter vertex for zone & unrolled u
  let bestVert = section.vertices[0];
  let bestVDist = Infinity;
  for (const v of section.vertices) {
    const d = Math.hypot(v.localRight - localRight, v.localUp - localUp);
    if (d < bestVDist) {
      bestVDist = d;
      bestVert = v;
    }
  }

  return {
    tunnelId: built.branch.id,
    tunnelName: built.branch.name,
    rd: bestRd,
    zone: bestVert.zone,
    suggestedAnchor: bestVert.zone,
    uPerimeter: bestVert.uPerimeter,
    worldPos,
    localRight,
    localUp,
  };
}

function buildTubeBufferGeometry(built: BuiltTunnelBranch): THREE.BufferGeometry {
  const { samples, section } = built;
  const verts = section.vertices;
  const nV = verts.length;
  const nS = samples.length;
  const ringStride = nV + 1;

  const positions: number[] = [];
  const indices: number[] = [];

  for (let si = 0; si < nS; si++) {
    const s = samples[si];
    for (let vi = 0; vi <= nV; vi++) {
      const v = verts[vi % nV];
      const world: Vec3 = {
        x: s.pos.x + s.right.x * v.localRight + s.up.x * v.localUp,
        y: s.pos.y + s.right.y * v.localRight + s.up.y * v.localUp,
        z: s.pos.z + s.right.z * v.localRight + s.up.z * v.localUp,
      };
      const tv = toThree(world);
      positions.push(tv.x, tv.y, tv.z);
    }
  }

  for (let si = 0; si < nS - 1; si++) {
    const r0 = si * ringStride;
    const r1 = (si + 1) * ringStride;
    for (let vi = 0; vi < nV; vi++) {
      const a = r0 + vi;
      const b = r0 + vi + 1;
      const c = r1 + vi;
      const d = r1 + vi + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCrossSectionFaceGeometry(
  built: BuiltTunnelBranch,
  rd: number
): THREE.BufferGeometry | null {
  const { samples, section } = built;
  if (samples.length === 0) return null;
  let nearest = samples[0];
  let best = Math.abs(samples[0].rd - rd);
  for (let i = 1; i < samples.length; i++) {
    const d = Math.abs(samples[i].rd - rd);
    if (d < best) {
      best = d;
      nearest = samples[i];
    }
  }

  const positions: number[] = [];
  const indices: number[] = [];
  const c = toThree(nearest.pos);
  positions.push(c.x, c.y, c.z);

  const verts = section.vertices;
  for (let i = 0; i < verts.length; i++) {
    const v = verts[i];
    const p: Vec3 = {
      x: nearest.pos.x + nearest.right.x * v.localRight + nearest.up.x * v.localUp,
      y: nearest.pos.y + nearest.right.y * v.localRight + nearest.up.y * v.localUp,
      z: nearest.pos.z + nearest.right.z * v.localRight + nearest.up.z * v.localUp,
    };
    const tv = toThree(p);
    positions.push(tv.x, tv.y, tv.z);
  }
  for (let i = 1; i <= verts.length; i++) {
    const next = i === verts.length ? 1 : i + 1;
    indices.push(0, i, next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildPlaneQuadMesh(
  anchor: Vec3,
  unitNormal: Vec3,
  halfSpan: number,
  color: string,
  opacity: number,
  isDraft = false
): THREE.Group {
  const grp = new THREE.Group();
  const n = toThree(unitNormal).normalize();
  const c = toThree(anchor);

  const ref = Math.abs(n.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = new THREE.Vector3().crossVectors(ref, n).normalize();
  const v = new THREE.Vector3().crossVectors(n, u).normalize();

  const p0 = c.clone().addScaledVector(u, -halfSpan).addScaledVector(v, -halfSpan);
  const p1 = c.clone().addScaledVector(u, halfSpan).addScaledVector(v, -halfSpan);
  const p2 = c.clone().addScaledVector(u, halfSpan).addScaledVector(v, halfSpan);
  const p3 = c.clone().addScaledVector(u, -halfSpan).addScaledVector(v, halfSpan);

  const quadGeo = new THREE.BufferGeometry();
  quadGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z],
      3
    )
  );
  quadGeo.setIndex([0, 1, 2, 0, 2, 3]);
  quadGeo.computeVertexNormals();

  const fillMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    roughness: 0.5,
    metalness: 0.04,
    depthWrite: false,
  });
  grp.add(new THREE.Mesh(quadGeo, fillMat));

  const edgeGeo = new THREE.BufferGeometry().setFromPoints([p0, p1, p2, p3, p0]);
  const edgeMat = isDraft
    ? new THREE.LineDashedMaterial({ color: new THREE.Color(color), dashSize: 1.8, gapSize: 1.0 })
    : new THREE.LineBasicMaterial({
        color: new THREE.Color(color),
        transparent: true,
        opacity: Math.min(1, opacity * 3 + 0.35),
      });
  const edgeLine = new THREE.Line(edgeGeo, edgeMat);
  if (isDraft) edgeLine.computeLineDistances();
  grp.add(edgeLine);

  return grp;
}

function disposeGroup(group: THREE.Group) {
  group.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
  group.clear();
}

export const AdvanceStretch3DViewport: React.FC<AdvanceStretch3DViewportProps> = ({
  network,
  evaluatedJoints,
  draftJointEval,
  focusedJointId,
  activeTunnelId,
  pickedPoint,
  onPickTunnelPoint,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [showPlanes, setShowPlanes] = useState(true);
  const [tubeOpacity, setTubeOpacity] = useState<number>(0.34);
  const [showGrid, setShowGrid] = useState(true);
  const [showRibs, setShowRibs] = useState(true);
  const [hoverInfo, setHoverInfo] = useState<PickedTunnelPoint | null>(null);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const contentGroupRef = useRef<THREE.Group | null>(null);
  const tunnelMeshesRef = useRef<THREE.Mesh[]>([]);
  const hoverMarkerRef = useRef<THREE.Mesh | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const boundsRef = useRef<THREE.Box3>(new THREE.Box3());
  const onPickRef = useRef(onPickTunnelPoint);
  onPickRef.current = onPickTunnelPoint;

  const visibleTunnels = useMemo(
    () => network.filter((b) => b.branch.visible && b.samples.length >= 2),
    [network]
  );

  // Initialize Three.js scene once (crisp white engineering CAD background)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#FFFFFF');
    sceneRef.current = scene;

    const w = Math.max(300, container.clientWidth);
    const h = Math.max(240, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.25, 4000);
    camera.position.set(60, 48, 85);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Studio environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Clean bright CAD lighting for white background
    scene.add(new THREE.HemisphereLight('#FFFFFF', '#CBD5E1', 0.95));
    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.25);
    keyLight.position.set(120, 180, 100);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight('#E2E8F0', 0.7);
    fillLight.position.set(-100, 80, -120);
    scene.add(fillLight);

    const grid = new THREE.GridHelper(320, 32, '#94A3B8', '#E2E8F0');
    grid.position.y = -8;
    scene.add(grid);
    gridRef.current = grid;

    // Crisp North (+Y ENU = -Z Three) & East (+X) arrows on white
    scene.add(
      new THREE.ArrowHelper(
        new THREE.Vector3(0, 0, -1),
        new THREE.Vector3(0, 0.2, 0),
        10,
        0x0284c7,
        2.2,
        1.1
      )
    );
    scene.add(
      new THREE.ArrowHelper(
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, 0.2, 0),
        8,
        0x334155,
        1.8,
        0.9
      )
    );

    const contentGroup = new THREE.Group();
    scene.add(contentGroup);
    contentGroupRef.current = contentGroup;

    // Hover snap marker (visible only when pointing at a tunnel wall)
    const hoverMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 14, 14),
      new THREE.MeshBasicMaterial({ color: '#DC2626', transparent: true, opacity: 0.9 })
    );
    hoverMarker.visible = false;
    scene.add(hoverMarker);
    hoverMarkerRef.current = hoverMarker;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.maxDistance = 1200;
    controls.minDistance = 2;
    controlsRef.current = controls;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl && gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };
    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);

    // Raycasting for live hover RD readout & click-to-pick joint anchor location
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const pickAtEvent = (e: PointerEvent): { hit: THREE.Intersection; picked: PickedTunnelPoint } | null => {
      if (tunnelMeshesRef.current.length === 0) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(tunnelMeshesRef.current, false);
      if (hits.length === 0) return null;
      const hit = hits[0];
      const built = hit.object.userData?.built as BuiltTunnelBranch | undefined;
      if (!built) return null;
      const picked = resolvePickedPointOnTunnel(built, fromThree(hit.point));
      return { hit, picked };
    };

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const res = pickAtEvent(e);
      if (res) {
        hoverMarker.position.copy(res.hit.point);
        hoverMarker.visible = true;
        renderer.domElement.style.cursor = 'crosshair';
        setHoverInfo(res.picked);
      } else {
        hoverMarker.visible = false;
        renderer.domElement.style.cursor = 'grab';
        setHoverInfo(null);
      }
      requestRender();
    };

    const onPointerLeave = () => {
      hoverMarker.visible = false;
      setHoverInfo(null);
      requestRender();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return; // orbit drag, not click
      const res = pickAtEvent(e);
      if (res && onPickRef.current) {
        onPickRef.current(res.picked);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const ro = new ResizeObserver(() => {
      if (!container || disposed) return;
      const nw = Math.max(200, container.clientWidth);
      const nh = Math.max(200, container.clientHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      requestRender();
    });
    ro.observe(container);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (contentGroupRef.current) disposeGroup(contentGroupRef.current);
      hoverMarker.geometry.dispose();
      (hoverMarker.material as THREE.Material).dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
      contentGroupRef.current = null;
      hoverMarkerRef.current = null;
      requestRenderRef.current = null;
    };
  }, []);

  // Rebuild 3D geometry whenever network, joints, focus, picked point, or display toggles change
  useEffect(() => {
    const group = contentGroupRef.current;
    const grid = gridRef.current;
    if (!group) return;

    disposeGroup(group);
    tunnelMeshesRef.current = [];

    const box = new THREE.Box3();

    for (const built of visibleTunnels) {
      const isActive = built.branch.id === activeTunnelId;
      const baseColor = new THREE.Color(built.branch.color || '#475569');

      // Tunnel shell (raycastable for manual click-to-pick location)
      const tubeGeo = buildTubeBufferGeometry(built);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.72,
        metalness: 0.06,
        transparent: true,
        opacity: isActive ? tubeOpacity : Math.max(0.18, tubeOpacity * 0.75),
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(tubeGeo, tubeMat);
      mesh.userData = { tunnelId: built.branch.id, built };
      group.add(mesh);
      tunnelMeshesRef.current.push(mesh);

      // Centerline polyline (dark crisp slate on white)
      const centerPts = built.samples.map((s) => toThree(s.pos));
      const clGeo = new THREE.BufferGeometry().setFromPoints(centerPts);
      const clMat = new THREE.LineBasicMaterial({
        color: isActive ? 0x0f172a : 0x475569,
        transparent: true,
        opacity: 0.75,
      });
      group.add(new THREE.Line(clGeo, clMat));

      centerPts.forEach((p) => box.expandByPoint(p));

      // Ribs every ~10 m
      if (showRibs) {
        const ribMat = new THREE.LineBasicMaterial({
          color: baseColor.clone().multiplyScalar(0.65),
          transparent: true,
          opacity: 0.45,
        });
        let lastRibRd = -Infinity;
        for (let si = 0; si < built.samples.length; si++) {
          const s = built.samples[si];
          const isEnd = si === 0 || si === built.samples.length - 1;
          if (!isEnd && s.rd - lastRibRd < 10) continue;
          lastRibRd = s.rd;
          const rPts: THREE.Vector3[] = [];
          for (const v of built.section.vertices) {
            rPts.push(
              toThree({
                x: s.pos.x + s.right.x * v.localRight + s.up.x * v.localUp,
                y: s.pos.y + s.right.y * v.localRight + s.up.y * v.localUp,
                z: s.pos.z + s.right.z * v.localRight + s.up.z * v.localUp,
              })
            );
          }
          if (rPts.length > 0) rPts.push(rPts[0].clone());
          group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(rPts), ribMat));
        }
      }

      // Bend markers
      for (const b of built.bends) {
        const bPos = toThree(b.pos);
        const markerGeo =
          b.bendMode === 'SHARP'
            ? new THREE.OctahedronGeometry(Math.max(0.8, built.section.widthM * 0.14))
            : new THREE.SphereGeometry(Math.max(0.65, built.section.widthM * 0.11), 14, 14);
        const markerMat = new THREE.MeshStandardMaterial({
          color: b.bendMode === 'SHARP' ? '#EA580C' : '#0284C7',
          roughness: 0.35,
        });
        const m = new THREE.Mesh(markerGeo, markerMat);
        m.position.copy(bPos);
        group.add(m);
      }

      // Branch attachment collar
      if (built.attachedParentPos) {
        const linkGeo = new THREE.BufferGeometry().setFromPoints([
          toThree(built.attachedParentPos),
          toThree(built.worldOrigin),
        ]);
        const linkMat = new THREE.LineDashedMaterial({
          color: 0xd97706,
          dashSize: 0.8,
          gapSize: 0.5,
        });
        const link = new THREE.Line(linkGeo, linkMat);
        link.computeLineDistances();
        group.add(link);

        const jSphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.95, 14, 14),
          new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.35, metalness: 0.2 })
        );
        jSphere.position.copy(toThree(built.attachedParentPos));
        group.add(jSphere);
      }

      // Current Face cross-section disc
      const faceGeo = buildCrossSectionFaceGeometry(built, built.branch.currentFaceRd);
      if (faceGeo) {
        const faceMat = new THREE.MeshStandardMaterial({
          color: '#F59E0B',
          transparent: true,
          opacity: 0.52,
          side: THREE.DoubleSide,
          roughness: 0.4,
          depthWrite: false,
        });
        group.add(new THREE.Mesh(faceGeo, faceMat));
      }
    }

    // Highlight manually picked 3D location
    if (pickedPoint) {
      const pMarker = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 16, 16),
        new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.25, metalness: 0.1 })
      );
      pMarker.position.copy(toThree(pickedPoint.worldPos));
      group.add(pMarker);
    }

    if (box.isEmpty()) {
      box.setFromCenterAndSize(new THREE.Vector3(0, 0, 0), new THREE.Vector3(40, 20, 40));
    }
    boundsRef.current = box.clone();

    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(20, size.x, size.y, size.z);
    if (grid) {
      grid.visible = showGrid;
      const center = box.getCenter(new THREE.Vector3());
      grid.position.set(center.x, box.min.y - 4, center.z);
      const gridScale = Math.max(0.5, maxDim / 180);
      grid.scale.set(gridScale, 1, gridScale);
    }

    const renderJointEval = (je: JointCrossNetworkResult, isDraft: boolean) => {
      if (!isDraft && !je.joint.visible) return;
      const isFocused = !isDraft && focusedJointId === je.joint.id;
      const anyFocused = Boolean(focusedJointId);

      let targetHalfSpan = 14;
      if (je.joint.extendToOtherTunnels && visibleTunnels.length > 1) {
        targetHalfSpan = Math.min(95, Math.max(22, maxDim * 0.42));
      } else {
        const host = visibleTunnels.find((b) => b.branch.id === je.joint.hostTunnelId);
        if (host) {
          targetHalfSpan = Math.max(10, host.section.widthM * 1.45, host.section.heightM * 1.55);
        }
      }

      if (showPlanes || isDraft || isFocused) {
        const op = isDraft ? 0.24 : isFocused ? 0.30 : anyFocused ? 0.08 : 0.18;
        group.add(
          buildPlaneQuadMesh(je.anchorWorldPos, je.unitNormal, targetHalfSpan, je.joint.color, op, isDraft)
        );
      }

      const anchorMesh = new THREE.Mesh(
        new THREE.SphereGeometry(isDraft || isFocused ? 0.8 : 0.55, 12, 12),
        new THREE.MeshStandardMaterial({ color: je.joint.color, roughness: 0.3 })
      );
      anchorMesh.position.copy(toThree(je.anchorWorldPos));
      group.add(anchorMesh);

      for (const cross of je.crossings) {
        if (cross.crossingSegments.length === 0) continue;
        const segPts: number[] = [];
        for (const seg of cross.crossingSegments) {
          const p1 = toThree(seg.p1);
          const p2 = toThree(seg.p2);
          segPts.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
        }
        const segGeo = new THREE.BufferGeometry();
        segGeo.setAttribute('position', new THREE.Float32BufferAttribute(segPts, 3));
        const segMat = new THREE.LineBasicMaterial({
          color: new THREE.Color(je.joint.color),
          transparent: true,
          opacity: isDraft || isFocused ? 1.0 : anyFocused ? 0.35 : 0.96,
        });
        group.add(new THREE.LineSegments(segGeo, segMat));
      }
    };

    for (const je of evaluatedJoints) renderJointEval(je, false);
    if (draftJointEval) renderJointEval(draftJointEval, true);

    requestRenderRef.current?.();
  }, [
    visibleTunnels,
    evaluatedJoints,
    draftJointEval,
    focusedJointId,
    activeTunnelId,
    pickedPoint,
    showPlanes,
    tubeOpacity,
    showGrid,
    showRibs,
  ]);

  const applyPreset = (preset: 'ISO' | 'PLAN' | 'PROFILE' | 'FACE') => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    const box = boundsRef.current;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const dist = Math.max(25, Math.max(size.x, size.y, size.z) * 1.35);

    if (preset === 'ISO') {
      camera.position.set(center.x + dist * 0.72, center.y + dist * 0.56, center.z + dist * 0.78);
      controls.target.copy(center);
    } else if (preset === 'PLAN') {
      camera.position.set(center.x, center.y + dist * 1.35, center.z + 0.1);
      controls.target.copy(center);
    } else if (preset === 'PROFILE') {
      camera.position.set(center.x + dist * 1.3, center.y + size.y * 0.15, center.z);
      controls.target.copy(center);
    } else if (preset === 'FACE') {
      const active = visibleTunnels.find((b) => b.branch.id === activeTunnelId) || visibleTunnels[0];
      if (active) {
        const fs = active.faceSample;
        const fPos = toThree(fs.pos);
        const fTan = toThree(fs.tangent).normalize();
        const back = fPos.clone().addScaledVector(fTan, -Math.max(12, active.section.widthM * 2.2));
        back.y += active.section.heightM * 0.15;
        camera.position.copy(back);
        controls.target.copy(fPos.clone().addScaledVector(fTan, 12));
      }
    }
    controls.update();
    requestRenderRef.current?.();
  };

  const framedOnceRef = useRef(false);
  useEffect(() => {
    if (!framedOnceRef.current && visibleTunnels.length > 0 && cameraRef.current && controlsRef.current) {
      framedOnceRef.current = true;
      applyPreset('ISO');
    }
  }, [visibleTunnels.length]);

  const activeReadout = hoverInfo || pickedPoint || null;

  return (
    <div className="relative w-full h-full bg-white overflow-hidden select-none">
      <div ref={containerRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/95 text-slate-800 p-6 text-center">
          <div className="max-w-sm space-y-2">
            <p className="text-sm font-semibold">3D WebGL context unavailable</p>
            <p className="text-xs text-slate-500">
              Switch to the 2D Plan / Profile / Unrolled tab to inspect all tunnel stretches and joint intersections.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left Camera Preset Bar (Crisp Light CAD style) */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1 bg-white/90 backdrop-blur-sm border border-slate-300 shadow-sm rounded-lg p-1">
        {(['ISO', 'PLAN', 'PROFILE', 'FACE'] as const).map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => applyPreset(preset)}
            className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:text-slate-950 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            {preset === 'ISO' ? '3D Iso' : preset === 'PLAN' ? 'Plan' : preset === 'PROFILE' ? 'Profile' : 'At Face'}
          </button>
        ))}
        <button
          type="button"
          onClick={() => applyPreset('ISO')}
          title="Reset camera"
          className="p-1 text-slate-500 hover:text-slate-950 hover:bg-slate-100 rounded-md cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Top-Right Layer Toggles */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2 bg-white/90 backdrop-blur-sm border border-slate-300 shadow-sm rounded-lg px-2.5 py-1.5 text-[11px] text-slate-700">
        <button
          type="button"
          onClick={() => setShowPlanes((p) => !p)}
          className={`flex items-center gap-1 px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
            showPlanes ? 'bg-sky-100 text-sky-800 font-semibold' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Layers className="w-3 h-3" />
          <span>Planes</span>
        </button>
        <button
          type="button"
          onClick={() => setShowRibs((p) => !p)}
          className={`px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
            showRibs ? 'bg-slate-200 text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          Ribs
        </button>
        <button
          type="button"
          onClick={() => setShowGrid((p) => !p)}
          className={`px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
            showGrid ? 'bg-slate-200 text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          Grid
        </button>
        <label className="flex items-center gap-1.5 pl-1 border-l border-slate-300">
          <Eye className="w-3 h-3 text-slate-500" />
          <input
            type="range"
            min={0.12}
            max={0.85}
            step={0.05}
            value={tubeOpacity}
            onChange={(e) => setTubeOpacity(parseFloat(e.target.value))}
            className="w-16 accent-sky-600 cursor-pointer"
            title="Tunnel shell opacity"
          />
        </label>
      </div>

      {/* Live Hover / Clicked Tunnel RD Details Readout */}
      {activeReadout && (
        <div className="absolute bottom-12 left-3 z-10 bg-white/95 backdrop-blur-sm border border-rose-300 shadow-md rounded-lg px-3 py-2 text-[11px] text-slate-800 font-mono tabular-nums pointer-events-none space-y-0.5">
          <div className="flex items-center gap-1.5 font-sans font-bold text-rose-700">
            <Crosshair className="w-3.5 h-3.5" />
            <span>
              {hoverInfo ? 'Click tunnel to set joint location' : 'Selected Joint Anchor Point'}
            </span>
          </div>
          <div>
            <strong>{activeReadout.tunnelName}</strong> · RD <strong>Ch {activeReadout.rd.toFixed(2)}m</strong> ·{' '}
            <strong>{zoneToLabel(activeReadout.zone)}</strong>
          </div>
          <div className="text-slate-600">
            E {activeReadout.worldPos.x.toFixed(2)}m · N {activeReadout.worldPos.y.toFixed(2)}m · Z {activeReadout.worldPos.z.toFixed(2)}m · u={activeReadout.uPerimeter.toFixed(2)}m
          </div>
        </div>
      )}

      {/* Subtle Bottom-Left Legend HUD */}
      <div className="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 bg-white/90 backdrop-blur-sm border border-slate-300 shadow-sm rounded-lg px-3 py-1.5 text-[11px] text-slate-700 font-mono tabular-nums pointer-events-none">
        <span className="text-sky-700 font-semibold">N ↑</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span className="text-amber-700 font-semibold">Face Disc</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span className="text-sky-700">Smooth Arc</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span className="text-orange-700">Sharp Bend</span>
        <span aria-hidden="true" className="text-slate-300">·</span>
        <span className="text-rose-700">Click tunnel wall to pick RD</span>
      </div>
    </div>
  );
};
