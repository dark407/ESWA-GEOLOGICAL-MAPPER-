import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Eye, Layers, RotateCcw } from 'lucide-react';
import type {
  BuiltTunnelBranch,
  JointCrossNetworkResult,
  Vec3,
} from '../engine/advanceTunnelStretchEngine';

export interface AdvanceStretch3DViewportProps {
  network: BuiltTunnelBranch[];
  evaluatedJoints: JointCrossNetworkResult[];
  draftJointEval: JointCrossNetworkResult | null;
  focusedJointId: string | null;
  activeTunnelId: string;
  onSelectJoint?: (jointId: string) => void;
}

/** Map geotechnical ENU (x=East, y=North, z=Up) to right-handed Three.js Y-up (X=East, Y=Up, Z=-North) */
function toThree(v: Vec3): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.z, -v.y);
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
    roughness: 0.45,
    metalness: 0.05,
    depthWrite: false,
  });
  grp.add(new THREE.Mesh(quadGeo, fillMat));

  const edgeGeo = new THREE.BufferGeometry().setFromPoints([p0, p1, p2, p3, p0]);
  const edgeMat = isDraft
    ? new THREE.LineDashedMaterial({ color: new THREE.Color(color), dashSize: 1.8, gapSize: 1.0 })
    : new THREE.LineBasicMaterial({ color: new THREE.Color(color), transparent: true, opacity: Math.min(1, opacity * 3.2 + 0.25) });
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
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [showPlanes, setShowPlanes] = useState(true);
  const [tubeOpacity, setTubeOpacity] = useState<number>(0.38);
  const [showGrid, setShowGrid] = useState(true);
  const [showRibs, setShowRibs] = useState(true);

  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const contentGroupRef = useRef<THREE.Group | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const boundsRef = useRef<THREE.Box3>(new THREE.Box3());
  const isSoftwareGlRef = useRef<boolean>(false);

  // Compute network bounding box info for framing & plane sizing
  const visibleTunnels = useMemo(
    () => network.filter((b) => b.branch.visible && b.samples.length >= 2),
    [network]
  );

  // Initialize Three.js scene once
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
    isSoftwareGlRef.current = isSoftwareGl;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B1120');
    scene.fog = new THREE.FogExp2('#0B1120', 0.0014);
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
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Studio environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    // Three-point studio lighting
    scene.add(new THREE.HemisphereLight('#CBD5E1', '#1E293B', 0.75));
    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.45);
    keyLight.position.set(120, 180, 100);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#38BDF8', 0.65);
    rimLight.position.set(-100, 60, -120);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(320, 32, '#334155', '#1E293B');
    grid.position.y = -8;
    scene.add(grid);
    gridRef.current = grid;

    // North arrow indicator in world origin corner
    const northAxis = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 0.2, 0),
      10,
      0x38bdf8,
      2.2,
      1.1
    );
    scene.add(northAxis);
    const eastAxis = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0.2, 0),
      8,
      0x94a3b8,
      1.8,
      0.9
    );
    scene.add(eastAxis);

    const contentGroup = new THREE.Group();
    scene.add(contentGroup);
    contentGroupRef.current = contentGroup;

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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (contentGroupRef.current) disposeGroup(contentGroupRef.current);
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
      requestRenderRef.current = null;
    };
  }, []);

  // Rebuild 3D geometry whenever network, joints, focus, or display toggles change
  useEffect(() => {
    const group = contentGroupRef.current;
    const grid = gridRef.current;
    if (!group) return;

    disposeGroup(group);

    const box = new THREE.Box3();

    for (const built of visibleTunnels) {
      const isActive = built.branch.id === activeTunnelId;
      const baseColor = new THREE.Color(built.branch.color || '#64748B');

      // Tunnel shell
      const tubeGeo = buildTubeBufferGeometry(built);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.72,
        metalness: 0.08,
        transparent: true,
        opacity: isActive ? tubeOpacity : Math.max(0.18, tubeOpacity * 0.78),
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(tubeGeo, tubeMat);
      group.add(mesh);

      // Centerline polyline
      const centerPts = built.samples.map((s) => toThree(s.pos));
      const clGeo = new THREE.BufferGeometry().setFromPoints(centerPts);
      const clMat = new THREE.LineBasicMaterial({
        color: isActive ? 0xe2e8f0 : 0x94a3b8,
        transparent: true,
        opacity: 0.75,
      });
      group.add(new THREE.Line(clGeo, clMat));

      centerPts.forEach((p) => box.expandByPoint(p));

      // Ribs every ~10 m + bend highlights
      if (showRibs) {
        const ribMat = new THREE.LineBasicMaterial({
          color: baseColor.clone().offsetHSL(0, 0, 0.2),
          transparent: true,
          opacity: 0.35,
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

      // Bend markers (Sharp corner = orange diamond / ring, Smooth arc = cyan PC/PT markers)
      for (const b of built.bends) {
        const bPos = toThree(b.pos);
        const markerGeo =
          b.bendMode === 'SHARP'
            ? new THREE.OctahedronGeometry(Math.max(0.8, built.section.widthM * 0.14))
            : new THREE.SphereGeometry(Math.max(0.65, built.section.widthM * 0.11), 14, 14);
        const markerMat = new THREE.MeshStandardMaterial({
          color: b.bendMode === 'SHARP' ? '#F97316' : '#06B6D4',
          emissive: b.bendMode === 'SHARP' ? '#9A3412' : '#0E7490',
          emissiveIntensity: 0.4,
          roughness: 0.4,
        });
        const m = new THREE.Mesh(markerGeo, markerMat);
        m.position.copy(bPos);
        group.add(m);
      }

      // Branch attachment collar connecting to parent tunnel
      if (built.attachedParentPos) {
        const linkGeo = new THREE.BufferGeometry().setFromPoints([
          toThree(built.attachedParentPos),
          toThree(built.worldOrigin),
        ]);
        const linkMat = new THREE.LineDashedMaterial({
          color: 0xf59e0b,
          dashSize: 0.8,
          gapSize: 0.5,
        });
        const link = new THREE.Line(linkGeo, linkMat);
        link.computeLineDistances();
        group.add(link);

        const jSphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.95, 14, 14),
          new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.35, metalness: 0.25 })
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
          opacity: 0.55,
          side: THREE.DoubleSide,
          roughness: 0.35,
          depthWrite: false,
        });
        group.add(new THREE.Mesh(faceGeo, faceMat));
      }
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

    // Helper to draw a joint evaluation across all its targeted tunnels
    const renderJointEval = (je: JointCrossNetworkResult, isDraft: boolean) => {
      if (!isDraft && !je.joint.visible) return;
      const isFocused = !isDraft && focusedJointId === je.joint.id;
      const anyFocused = Boolean(focusedJointId);

      // Size plane quad to cover all targeted tunnels cleanly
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
        const op = isDraft
          ? 0.24
          : isFocused
          ? 0.28
          : anyFocused
          ? 0.06
          : 0.14;
        const planeGrp = buildPlaneQuadMesh(
          je.anchorWorldPos,
          je.unitNormal,
          targetHalfSpan,
          je.joint.color,
          op,
          isDraft
        );
        group.add(planeGrp);
      }

      // Anchor point marker on host tunnel
      const anchorMesh = new THREE.Mesh(
        new THREE.SphereGeometry(isDraft || isFocused ? 0.85 : 0.6, 12, 12),
        new THREE.MeshStandardMaterial({
          color: je.joint.color,
          emissive: je.joint.color,
          emissiveIntensity: 0.35,
          roughness: 0.3,
        })
      );
      anchorMesh.position.copy(toThree(je.anchorWorldPos));
      group.add(anchorMesh);

      // Bold perimeter crossing segments on every intersected tunnel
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
          opacity: isDraft || isFocused ? 1.0 : anyFocused ? 0.35 : 0.92,
        });
        group.add(new THREE.LineSegments(segGeo, segMat));
      }
    };

    for (const je of evaluatedJoints) renderJointEval(je, false);
    if (draftJointEval) renderJointEval(draftJointEval, true);

    requestRenderRef.current?.();
  }, [visibleTunnels, evaluatedJoints, draftJointEval, focusedJointId, activeTunnelId, showPlanes, tubeOpacity, showGrid, showRibs]);

  // Camera framing presets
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

  // Auto-frame once when first tunnel loads
  const framedOnceRef = useRef(false);
  useEffect(() => {
    if (!framedOnceRef.current && visibleTunnels.length > 0 && cameraRef.current && controlsRef.current) {
      framedOnceRef.current = true;
      applyPreset('ISO');
    }
  }, [visibleTunnels.length]);

  const activeBuilt = visibleTunnels.find((b) => b.branch.id === activeTunnelId) || visibleTunnels[0];

  return (
    <div className="relative w-full h-full bg-slate-950 overflow-hidden select-none">
      <div ref={containerRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/95 text-slate-200 p-6 text-center">
          <div className="max-w-sm space-y-2">
            <p className="text-sm font-semibold">3D WebGL context unavailable</p>
            <p className="text-xs text-slate-400">
              Switch to the 2D Plan / Profile / Unrolled tab to inspect all tunnel stretches and joint intersections.
            </p>
          </div>
        </div>
      )}

      {/* Compact Top-Left Camera Preset Bar */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1 bg-slate-900/85 backdrop-blur-sm border border-slate-700/80 rounded-lg p-1">
        {(['ISO', 'PLAN', 'PROFILE', 'FACE'] as const).map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => applyPreset(preset)}
            className="px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:text-white hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            {preset === 'ISO' ? '3D Iso' : preset === 'PLAN' ? 'Plan' : preset === 'PROFILE' ? 'Profile' : 'At Face'}
          </button>
        ))}
        <button
          type="button"
          onClick={() => applyPreset('ISO')}
          title="Reset camera"
          className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Compact Top-Right Layer Toggles */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2 bg-slate-900/85 backdrop-blur-sm border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300">
        <button
          type="button"
          onClick={() => setShowPlanes((p) => !p)}
          className={`flex items-center gap-1 px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
            showPlanes ? 'bg-sky-600/30 text-sky-200' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-3 h-3" />
          <span>Planes</span>
        </button>
        <button
          type="button"
          onClick={() => setShowRibs((p) => !p)}
          className={`px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
            showRibs ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Ribs
        </button>
        <button
          type="button"
          onClick={() => setShowGrid((p) => !p)}
          className={`px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
            showGrid ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Grid
        </button>
        <label className="flex items-center gap-1.5 pl-1 border-l border-slate-700">
          <Eye className="w-3 h-3 text-slate-400" />
          <input
            type="range"
            min={0.12}
            max={0.85}
            step={0.05}
            value={tubeOpacity}
            onChange={(e) => setTubeOpacity(parseFloat(e.target.value))}
            className="w-16 accent-sky-500 cursor-pointer"
            title="Tunnel shell opacity"
          />
        </label>
      </div>

      {/* Subtle Bottom-Left Legend HUD */}
      <div className="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 bg-slate-900/80 backdrop-blur-sm border border-slate-800 rounded-lg px-3 py-1.5 text-[11px] text-slate-300 font-mono tabular-nums pointer-events-none">
        <span>N ↑ (−Z)</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className="text-amber-300">Face Disc</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className="text-cyan-300">Smooth Arc</span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className="text-orange-300">Sharp Bend</span>
        {activeBuilt && (
          <>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-200">
              {activeBuilt.branch.name}: Ch {activeBuilt.startRd.toFixed(0)}–{activeBuilt.endRd.toFixed(0)}m
            </span>
          </>
        )}
      </div>
    </div>
  );
};
