import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Compass,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Shield,
  Type,
  Trash2,
  Edit2,
  Check,
  X,
  Box,
} from 'lucide-react';
import {
  ContinuousStripTrace,
  ContinuousTunnelStripDataset,
  Point2D,
  resolveStripTraceColor,
  computeContinuous3DJointInspectionSchedule,
  extendStripTraceAcrossPull,
} from '../engine/continuous3DStripEngine';
import {
  afterDrawSync,
  attachWebGLContextLossHandlers,
  buildInstancedTunnelSupports,
  createProceduralRockTextures,
  detectSoftwareGl,
  disposeThreeScene,
  ProceduralPbrTextureSet,
  TunnelSupportPointSample,
} from '../engine/threeTunnelPbrKit';

// Reusable scratch math objects (zero allocations in pointer/render loop)
const _panForward = new THREE.Vector3();
const _panRight = new THREE.Vector3();
const _rayPointer = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

export interface ContinuousTunnel3DCanvasProps {
  dataset: ContinuousTunnelStripDataset;
  selectedTraceId: string | null;
  onSelectTrace: (traceId: string | null) => void;
  onUpdateTrace?: (updatedTrace: ContinuousStripTrace) => void;
  onDeleteTrace?: (traceId: string) => void;
  showWedgeBlocks?: boolean;
  onExtendTrace?: (
    traceId: string,
    direction: 'start' | 'end' | 'both' | 'full_span',
    distanceM: number
  ) => void;
  className?: string;
}

export interface Tunnel3DShapeOptions {
  tunnelShape?: string;
  archHeightM?: number;
  customCrossSectionPoints?: Point2D[];
  hasLeftWall?: boolean;
  hasCrown?: boolean;
  hasRightWall?: boolean;
  hasInvert?: boolean;
  shaftSubMode?: 'FULL_CIRCLE' | 'HALF_CIRCLE_LEFT' | 'HALF_CIRCLE_RIGHT';
}

/** Convert 2D unwrapped strip point (x = chainage/depth, y = perimeter) to 3D Cartesian coordinates for both Tunnel and Vertical Shaft */
export function unrolledToTunnel3D(
  ch: number,
  yPerimeter: number,
  fromRd: number,
  toRd: number,
  leftWallHeight: number,
  crownWidth: number,
  rightWallHeight: number,
  tunnelWidth: number,
  excavationMode: 'TUNNEL' | 'SHAFT' = 'TUNNEL',
  totalPerimOverride?: number,
  shapeOpts?: Tunnel3DShapeOptions
): THREE.Vector3 {
  const radius = tunnelWidth / 2;
  const totalPerimeter =
    totalPerimOverride || leftWallHeight + crownWidth + rightWallHeight;

  if (excavationMode === 'SHAFT') {
    // Vertical Shaft: Y axis is vertical depth downward from collar, X-Z plane is circular shaft cross-section
    const totalDepth = Math.max(1, toRd - fromRd);
    const yHeight = Math.max(0, totalDepth - (ch - fromRd));
    const uNorm = Math.max(0, Math.min(1, yPerimeter / Math.max(0.001, totalPerimeter)));
    let angle = uNorm * Math.PI * 2; // 0 (N) -> PI/2 (E) -> PI (S) -> 3PI/2 (W)
    if (shapeOpts?.shaftSubMode === 'HALF_CIRCLE_RIGHT') {
      angle = uNorm * Math.PI;
    } else if (shapeOpts?.shaftSubMode === 'HALF_CIRCLE_LEFT') {
      angle = Math.PI + uNorm * Math.PI;
    }
    const x = radius * Math.sin(angle);
    const z = -radius * Math.cos(angle);
    return new THREE.Vector3(x, yHeight, z);
  }

  // Horizontal/Inclined Tunnel: Z axis along tunnel drive direction
  const z = ch - fromRd;

  // 1. Custom Freeform / Simple CAD Cross-Section Points
  const customPts = shapeOpts?.customCrossSectionPoints;
  if (customPts && customPts.length >= 2) {
    const cumLengths: number[] = [0];
    let totalPolyLen = 0;
    for (let i = 1; i < customPts.length; i++) {
      const segLen = Math.hypot(
        customPts[i].x - customPts[i - 1].x,
        customPts[i].y - customPts[i - 1].y
      );
      totalPolyLen += segLen;
      cumLengths.push(totalPolyLen);
    }
    if (totalPolyLen > 0.01) {
      const uNorm = Math.max(0, Math.min(1, yPerimeter / Math.max(0.001, totalPerimeter)));
      const targetDist = uNorm * totalPolyLen;
      for (let i = 0; i < customPts.length - 1; i++) {
        const d0 = cumLengths[i];
        const d1 = cumLengths[i + 1];
        if (targetDist <= d1 || i === customPts.length - 2) {
          const segSpan = Math.max(1e-5, d1 - d0);
          const localT = Math.max(0, Math.min(1, (targetDist - d0) / segSpan));
          const px = customPts[i].x + (customPts[i + 1].x - customPts[i].x) * localT;
          const py = customPts[i].y + (customPts[i + 1].y - customPts[i].y) * localT;
          return new THREE.Vector3(px, py, z);
        }
      }
    }
  }

  const shapeNorm = (shapeOpts?.tunnelShape || 'horseshoe').toLowerCase();
  const totalHeight = Math.max(
    leftWallHeight + 0.5,
    shapeOpts?.archHeightM || leftWallHeight + radius
  );
  const archRise = Math.max(0.4, totalHeight - leftWallHeight);

  // 2. Rectangular / Box Cut Profile
  if (shapeNorm.includes('rect')) {
    if (yPerimeter <= leftWallHeight) {
      const t = Math.max(0, Math.min(1, yPerimeter / Math.max(0.001, leftWallHeight)));
      return new THREE.Vector3(-radius, t * totalHeight, z);
    } else if (yPerimeter <= leftWallHeight + crownWidth) {
      const t = Math.max(
        0,
        Math.min(1, (yPerimeter - leftWallHeight) / Math.max(0.001, crownWidth))
      );
      return new THREE.Vector3(-radius + t * (2 * radius), totalHeight, z);
    } else {
      const fromBottom = Math.max(0, totalPerimeter - yPerimeter);
      const t = Math.max(0, Math.min(1, fromBottom / Math.max(0.001, rightWallHeight)));
      return new THREE.Vector3(radius, t * totalHeight, z);
    }
  }

  // 3. Circular Tunnel / TBM Profile
  if (shapeNorm.includes('circ')) {
    const uNorm = Math.max(0, Math.min(1, yPerimeter / Math.max(0.001, totalPerimeter)));
    // Map perimeter from bottom-left (-0.25*PI) over crown (0.5*PI) to bottom-right (1.25*PI)
    const angle = -0.25 * Math.PI + uNorm * (1.5 * Math.PI);
    const x = -radius * Math.cos(angle);
    const y = radius + radius * Math.sin(angle);
    return new THREE.Vector3(x, Math.max(0, y), z);
  }

  // 4. D-Shaped, Horseshoe, Modified Horseshoe, Top Heading
  let x = 0;
  let y = 0;
  const wallInwardTaper = shapeNorm.includes('horseshoe') ? radius * 0.08 : 0;

  if (yPerimeter <= leftWallHeight) {
    // Left Wall (from floor to springline)
    const t = Math.max(0, Math.min(1, yPerimeter / Math.max(0.001, leftWallHeight)));
    x = -radius + (1 - Math.sin(t * Math.PI * 0.5)) * wallInwardTaper;
    y = Math.max(0, yPerimeter);
  } else if (yPerimeter <= leftWallHeight + crownWidth) {
    // Crown Arch (from left springline to right springline with exact archRise)
    const t = (yPerimeter - leftWallHeight) / Math.max(0.001, crownWidth);
    const angle = t * Math.PI; // 0 to PI
    x = -radius * Math.cos(angle);
    y = leftWallHeight + archRise * Math.sin(angle);
  } else {
    // Right Wall (from springline to floor)
    const fromBottom = Math.max(0, totalPerimeter - yPerimeter);
    const t = Math.max(0, Math.min(1, fromBottom / Math.max(0.001, rightWallHeight)));
    x = radius - (1 - Math.sin(t * Math.PI * 0.5)) * wallInwardTaper;
    y = fromBottom;
  }

  return new THREE.Vector3(x, y, z);
}

export const ContinuousTunnel3DCanvas: React.FC<ContinuousTunnel3DCanvasProps> = ({
  dataset,
  selectedTraceId,
  onSelectTrace,
  onUpdateTrace,
  onDeleteTrace,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const reqIdRef = useRef<{ id: number }>({ id: 0 });
  const requestRenderRef = useRef<(() => void) | null>(null);
  const proceduralRockTexRef = useRef<ProceduralPbrTextureSet | null>(null);

  // Interaction & Orbit
  const isPointerDownRef = useRef(false);
  const pointerStartRef = useRef({ x: 0, y: 0 });
  const cameraOrbitRef = useRef({
    radius: 35,
    theta: 0.7, // azimuthal angle (rad)
    phi: 1.1, // polar angle (rad)
    target: new THREE.Vector3(0, 4, 15),
  });
  const desiredOrbitRef = useRef<{
    active: boolean;
    radius: number;
    theta: number;
    phi: number;
    target: THREE.Vector3;
  }>({
    active: false,
    radius: 35,
    theta: 0.7,
    phi: 1.1,
    target: new THREE.Vector3(0, 4, 15),
  });

  // Display Settings (Wedge blocks off by default to keep 3D tunnel interior crisp & uncluttered)
  const [showJointPlanes, setShowJointPlanes] = useState<boolean>(true);
  const [showWedgeBlocks, setShowWedgeBlocks] = useState<boolean>(false);
  const [showLithologyBands, setShowLithologyBands] = useState<boolean>(true);
  const [showChainageRings, setShowChainageRings] = useState<boolean>(true);
  const [show3DLabels, setShow3DLabels] = useState<boolean>(true);
  const [showSupportPattern, setShowSupportPattern] = useState<boolean>(true);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [tunnelOpacity, setTunnelOpacity] = useState<number>(0.55);
  const [hoveredTraceId, setHoveredTraceId] = useState<string | null>(null);

  // Trace editing inside 3D Inspector
  const [isEditingLabel, setIsEditingLabel] = useState<boolean>(false);
  const [labelTextDraft, setLabelTextDraft] = useState<string>('');

  const excavationMode: 'TUNNEL' | 'SHAFT' = dataset.excavationMode || 'TUNNEL';
  const isShaft = excavationMode === 'SHAFT';

  // Dimensions
  const fromRd = dataset.viewFromRd ?? 250;
  const toRd = dataset.viewToRd ?? 300;
  const totalLengthM = Math.max(1, toRd - fromRd);

  const leftWallHeight = dataset.leftWallHeightM || dataset.leftWallArcLengthM || 4.5;
  const crownWidth = dataset.crownWidthM || dataset.crownArcLengthM || 9.0;
  const rightWallHeight = dataset.rightWallHeightM || dataset.rightWallArcLengthM || 4.5;
  const tunnelWidth = dataset.tunnelDiameterWidthM || dataset.shaftDiameterM || 10.0;
  const archHeightM = dataset.tunnelArchHeightM || leftWallHeight + tunnelWidth * 0.4;
  const totalPerimeterM =
    (dataset.upperZoneWidthM || 0) + (dataset.lowerZoneWidthM || 0) ||
    leftWallHeight + crownWidth + rightWallHeight;

  const shapeOpts: Tunnel3DShapeOptions = useMemo(
    () => ({
      tunnelShape: dataset.tunnelShape,
      archHeightM,
      customCrossSectionPoints: dataset.customCrossSectionPoints,
      hasLeftWall: dataset.hasLeftWall ?? true,
      hasCrown: dataset.hasCrown ?? true,
      hasRightWall: dataset.hasRightWall ?? true,
      hasInvert: dataset.hasInvert ?? false,
      shaftSubMode: dataset.shaftSubMode,
    }),
    [
      dataset.tunnelShape,
      archHeightM,
      dataset.customCrossSectionPoints,
      dataset.hasLeftWall,
      dataset.hasCrown,
      dataset.hasRightWall,
      dataset.hasInvert,
      dataset.shaftSubMode,
    ]
  );

  // High-precision 3D joint inspection schedule
  const jointInspectionList = useMemo(
    () => computeContinuous3DJointInspectionSchedule(dataset),
    [dataset]
  );

  // Selected trace object & its 3D inspection record
  const activeTrace = useMemo(() => {
    return (dataset.traces || []).find((t) => t.id === selectedTraceId) || null;
  }, [dataset.traces, selectedTraceId]);

  const activeInspection = useMemo(() => {
    if (!activeTrace) return null;
    return jointInspectionList.find((j) => j.traceId === activeTrace.id) || null;
  }, [activeTrace, jointInspectionList]);

  // Sync draft label when active trace changes
  useEffect(() => {
    if (activeTrace) {
      setLabelTextDraft(activeTrace.customLabel !== undefined ? activeTrace.customLabel : activeTrace.setId);
    }
  }, [activeTrace?.id, activeTrace?.customLabel, activeTrace?.setId]);

  // References to 3D trace meshes for raycasting
  const traceMeshesRef = useRef<Array<{ id: string; mesh: THREE.Object3D }>>([]);

  // Initialize Three.js scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const isSoftwareGl = detectSoftwareGl();

    // 1. Scene + Horizon-Matched Fog
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);
    scene.fog = new THREE.FogExp2(0xf8fafc, 0.011);
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    cameraRef.current = camera;

    // Set initial orbit target at tunnel or vertical shaft center
    cameraOrbitRef.current.target.set(
      0,
      isShaft ? totalLengthM * 0.5 : leftWallHeight * 0.7,
      isShaft ? 0 : totalLengthM / 2
    );
    cameraOrbitRef.current.radius = Math.max(25, totalLengthM * 0.85);
    desiredOrbitRef.current.target.copy(cameraOrbitRef.current.target);
    desiredOrbitRef.current.radius = cameraOrbitRef.current.radius;
    desiredOrbitRef.current.theta = cameraOrbitRef.current.theta;
    desiredOrbitRef.current.phi = cameraOrbitRef.current.phi;

    const updateCameraPos = () => {
      const { radius, theta, phi, target } = cameraOrbitRef.current;
      const x = target.x + radius * Math.sin(phi) * Math.sin(theta);
      const y = target.y + radius * Math.cos(phi);
      const z = target.z + radius * Math.sin(phi) * Math.cos(theta);
      camera.position.set(x, y, z);
      camera.lookAt(target);
    };
    updateCameraPos();

    // 3. Renderer (ACESFilmic + SRGB + Software-WebGL guarded cost)
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setSize(width, height);
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // 4. Studio Environment Map & Warm/Cool 3-Point Lighting
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    proceduralRockTexRef.current?.dispose();
    proceduralRockTexRef.current = createProceduralRockTextures(
      maxAniso,
      Math.max(2, Math.round(totalLengthM / 6)),
      2
    );

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.05);
    scene.add(hemiLight);

    const dirLight1 = new THREE.DirectionalLight(0xfffbeb, 1.2);
    dirLight1.position.set(28, 42, 20);
    dirLight1.castShadow = !isSoftwareGl;
    dirLight1.shadow.bias = -0.0005;
    dirLight1.shadow.normalBias = 0.02;
    scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xe0f2fe, 0.72);
    dirLight2.position.set(-28, 22, -12);
    scene.add(dirLight2);

    // 5. Floor Reference Grid
    const gridHelper = new THREE.GridHelper(
      Math.max(60, totalLengthM + 20),
      40,
      0x94a3b8,
      0xe2e8f0
    );
    gridHelper.position.set(0, -0.05, isShaft ? 0 : totalLengthM / 2);
    scene.add(gridHelper);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // On-demand coalesced render loop + exponential camera preset damping
    let renderBusy = false;
    let renderDirty = false;
    let contextLost = false;
    let disposed = false;
    let lastTickMs = performance.now();

    const requestRender = () => {
      if (disposed || contextLost || document.visibilityState === 'hidden') return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      reqIdRef.current.id = requestAnimationFrame((nowMs) => {
        renderDirty = false;
        if (disposed || contextLost || document.visibilityState === 'hidden') {
          renderBusy = false;
          return;
        }
        const dt = Math.min(Math.max((nowMs - lastTickMs) * 0.001, 0.001), 0.05);
        lastTickMs = nowMs;

        let animatingCamera = false;
        if (desiredOrbitRef.current.active) {
          const cur = cameraOrbitRef.current;
          const tgt = desiredOrbitRef.current;
          cur.radius = THREE.MathUtils.damp(cur.radius, tgt.radius, 11, dt);
          cur.theta = THREE.MathUtils.damp(cur.theta, tgt.theta, 11, dt);
          cur.phi = THREE.MathUtils.damp(cur.phi, tgt.phi, 11, dt);
          cur.target.x = THREE.MathUtils.damp(cur.target.x, tgt.target.x, 11, dt);
          cur.target.y = THREE.MathUtils.damp(cur.target.y, tgt.target.y, 11, dt);
          cur.target.z = THREE.MathUtils.damp(cur.target.z, tgt.target.z, 11, dt);
          updateCameraPos();

          const settled =
            Math.abs(cur.radius - tgt.radius) < 0.04 &&
            Math.abs(cur.theta - tgt.theta) < 0.004 &&
            Math.abs(cur.phi - tgt.phi) < 0.004 &&
            cur.target.distanceTo(tgt.target) < 0.03;
          if (settled) {
            cur.radius = tgt.radius;
            cur.theta = tgt.theta;
            cur.phi = tgt.phi;
            cur.target.copy(tgt.target);
            tgt.active = false;
            updateCameraPos();
          } else {
            animatingCamera = true;
          }
        }

        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (!disposed && !contextLost && (renderDirty || animatingCamera)) requestRender();
        };
        if (isSoftwareGl) afterDrawSync(renderer, reqIdRef.current, done);
        else done();
      });
    };

    const detachContextListeners = attachWebGLContextLossHandlers(renderer, {
      onLost: () => {
        contextLost = true;
        renderBusy = false;
        cancelAnimationFrame(reqIdRef.current.id);
        clearTimeout(reqIdRef.current.id);
      },
      onRestored: () => {
        contextLost = false;
        requestRender();
      },
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        requestRender();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    requestRenderRef.current = requestRender;
    requestRender();

    // Resize handler
    const handleResize = () => {
      if (!container || !renderer || !camera || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);
    const resizeObs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => handleResize())
        : null;
    resizeObs?.observe(container);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      detachContextListeners();
      resizeObs?.disconnect();
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(reqIdRef.current.id);
      clearTimeout(reqIdRef.current.id);
      proceduralRockTexRef.current?.dispose();
      proceduralRockTexRef.current = null;
      requestRenderRef.current = null;
      disposeThreeScene(scene);
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [totalLengthM, leftWallHeight, isShaft]);

  // Re-build 3D tunnel meshes when dataset, traces, or display settings change
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Remove previous dynamic objects (tagged with userData.isTunnelEntity)
    const toRemove: THREE.Object3D[] = [];
    scene.traverse((obj) => {
      if (obj.userData?.isTunnelEntity) {
        toRemove.push(obj);
      }
    });
    toRemove.forEach((obj) => {
      scene.remove(obj);
      if ((obj as any).geometry) (obj as any).geometry.dispose();
      if ((obj as any).material) {
        if (Array.isArray((obj as any).material)) {
          (obj as any).material.forEach((m: any) => m.dispose());
        } else {
          (obj as any).material.dispose();
        }
      }
    });
    traceMeshesRef.current = [];

    // 1. Build Horseshoe Tunnel Mesh (Continuous Extruded Profile)
    const uSegments = 40; // perimeter resolution
    const vSegments = Math.max(10, Math.round(totalLengthM * 2)); // length resolution

    const tunnelGeo = new THREE.BufferGeometry();
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const totalPerimeter = totalPerimeterM;

    for (let j = 0; j <= vSegments; j++) {
      const v = j / vSegments;
      const ch = fromRd + v * totalLengthM;
      for (let i = 0; i <= uSegments; i++) {
        const u = i / uSegments;
        const yPerim = u * totalPerimeter;
        const pt = unrolledToTunnel3D(
          ch,
          yPerim,
          fromRd,
          toRd,
          leftWallHeight,
          crownWidth,
          rightWallHeight,
          tunnelWidth,
          excavationMode,
          totalPerimeter,
          shapeOpts
        );
        positions.push(pt.x, pt.y, pt.z);

        // Normal pointing inwards / outwards
        const nx = isShaft ? -pt.x : yPerim > leftWallHeight && yPerim < leftWallHeight + crownWidth ? -pt.x : (pt.x > 0 ? -1 : 1);
        const nz = isShaft ? -pt.z : 0;
        normals.push(nx, 0.5, nz);
        uvs.push(u, v);
      }
    }

    const hasCustomPts = Boolean(
      shapeOpts.customCrossSectionPoints && shapeOpts.customCrossSectionPoints.length >= 2
    );

    for (let j = 0; j < vSegments; j++) {
      for (let i = 0; i < uSegments; i++) {
        // Skip open sides when not using a continuous custom polyline
        if (!isShaft && !hasCustomPts) {
          const midY = ((i + 0.5) / uSegments) * totalPerimeter;
          if (midY <= leftWallHeight && shapeOpts.hasLeftWall === false) continue;
          if (
            midY > leftWallHeight &&
            midY <= leftWallHeight + crownWidth &&
            shapeOpts.hasCrown === false
          )
            continue;
          if (midY > leftWallHeight + crownWidth && shapeOpts.hasRightWall === false) continue;
        }
        const a = j * (uSegments + 1) + i;
        const b = (j + 1) * (uSegments + 1) + i;
        const c = (j + 1) * (uSegments + 1) + (i + 1);
        const d = j * (uSegments + 1) + (i + 1);
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }

    tunnelGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    tunnelGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    tunnelGeo.setIndex(indices);
    tunnelGeo.computeVertexNormals();

    const texSet = proceduralRockTexRef.current;
    const tunnelMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      map: texSet?.colorMap || null,
      bumpMap: texSet?.bumpMap || null,
      bumpScale: 0.045,
      roughness: 0.84,
      metalness: 0.05,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: tunnelOpacity,
      depthWrite: tunnelOpacity > 0.8,
    });

    const tunnelMesh = new THREE.Mesh(tunnelGeo, tunnelMat);
    tunnelMesh.userData.isTunnelEntity = true;
    scene.add(tunnelMesh);

    // Wireframe overlay for tunnel ribs
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x94a3b8,
      wireframe: true,
      transparent: true,
      opacity: 0.15,
    });
    const wireMesh = new THREE.Mesh(tunnelGeo, wireMat);
    wireMesh.userData.isTunnelEntity = true;
    scene.add(wireMesh);

    // Optional Invert Floor Slab if hasInvert is enabled in TUNNEL mode
    if (!isShaft && shapeOpts.hasInvert) {
      const invGeo = new THREE.PlaneGeometry(tunnelWidth, totalLengthM);
      const invMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: Math.min(0.65, tunnelOpacity),
      });
      const invMesh = new THREE.Mesh(invGeo, invMat);
      invMesh.rotation.x = Math.PI / 2;
      invMesh.position.set(0, 0, totalLengthM / 2);
      invMesh.userData.isTunnelEntity = true;
      scene.add(invMesh);
    }

    // 2. Chainage / Shaft Depth Rings & Tick Annotations
    if (showChainageRings) {
      const ringStep = Math.max(2, Math.min(5, Math.round(totalLengthM / 6)));
      for (let ch = Math.ceil(fromRd); ch <= toRd; ch += ringStep) {
        const ringPoints: THREE.Vector3[] = [];
        for (let i = 0; i <= 36; i++) {
          const yP = (i / 36) * totalPerimeter;
          ringPoints.push(
            unrolledToTunnel3D(
              ch,
              yP,
              fromRd,
              toRd,
              leftWallHeight,
              crownWidth,
              rightWallHeight,
              tunnelWidth,
              excavationMode,
              totalPerimeter,
              shapeOpts
            )
          );
        }
        const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPoints);
        const ringMat = new THREE.LineBasicMaterial({
          color: 0x94a3b8,
          linewidth: 1.5,
        });
        const ringLine = new THREE.Line(ringGeo, ringMat);
        ringLine.userData.isTunnelEntity = true;
        scene.add(ringLine);

        // Chainage / Depth Billboard Text Sprite placed cleanly at right springline/invert margin
        const chTagPos = unrolledToTunnel3D(
          ch,
          isShaft ? 0 : totalPerimeter,
          fromRd,
          toRd,
          leftWallHeight,
          crownWidth,
          rightWallHeight,
          tunnelWidth,
          excavationMode,
          totalPerimeter,
          shapeOpts
        );
        if (isShaft) {
          chTagPos.z -= 1.05;
        } else {
          chTagPos.x += 0.95;
          chTagPos.y = Math.max(0.25, chTagPos.y + 0.15);
        }

        const canvas = document.createElement('canvas');
        canvas.width = 220;
        canvas.height = 48;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(4, 4, 212, 40, 8);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ea580c';
          ctx.font = 'bold 20px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${isShaft ? 'DEPTH' : 'RD'} ${ch.toFixed(1)}m`, 110, 25);

          const tex = new THREE.CanvasTexture(canvas);
          const spriteMat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthTest: false,
          });
          const sprite = new THREE.Sprite(spriteMat);
          sprite.position.copy(chTagPos);
          sprite.scale.set(1.95, 0.42, 1);
          sprite.userData.isTunnelEntity = true;
          scene.add(sprite);
        }
      }
    }

    // 2B. Highlight Unlogged Gap Intervals (`MISSING_GAP`) in 3D with Dashed Amber Wireframe Rings
    (dataset.pulls || [])
      .filter((p) => p.status === 'MISSING_GAP')
      .forEach((gapPull) => {
        for (const boundaryRd of [gapPull.fromRd, gapPull.toRd]) {
          const pts: THREE.Vector3[] = [];
          for (let i = 0; i <= 36; i++) {
            const yP = (i / 36) * totalPerimeter;
            pts.push(
              unrolledToTunnel3D(
                boundaryRd,
                yP,
                fromRd,
                toRd,
                leftWallHeight,
                crownWidth,
                rightWallHeight,
                tunnelWidth,
                excavationMode,
                totalPerimeter,
                shapeOpts
              )
            );
          }
          const gGeo = new THREE.BufferGeometry().setFromPoints(pts);
          const gMat = new THREE.LineDashedMaterial({
            color: 0xd97706,
            dashSize: 0.5,
            gapSize: 0.3,
          });
          const gLine = new THREE.Line(gGeo, gMat);
          gLine.computeLineDistances();
          gLine.userData.isTunnelEntity = true;
          scene.add(gLine);
        }
      });

    // 2C. If Vertical Shaft Half-Circle Mode, render the Center Median Dividing Wall
    if (isShaft && dataset.shaftSubMode && dataset.shaftSubMode !== 'FULL_CIRCLE') {
      const medianGeo = new THREE.PlaneGeometry(tunnelWidth, totalLengthM);
      const medianMat = new THREE.MeshStandardMaterial({
        color: dataset.shaftCenterMedianStatus === 'open' ? 0xf59e0b : 0x64748b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: dataset.shaftCenterMedianStatus === 'open' ? 0.25 : 0.55,
      });
      const medianMesh = new THREE.Mesh(medianGeo, medianMat);
      medianMesh.rotation.y = Math.PI / 2;
      medianMesh.position.set(0, totalLengthM / 2, 0);
      medianMesh.userData.isTunnelEntity = true;
      scene.add(medianMesh);
    }

    // 3. Lithology Strata Zones & 3D Groundwater Seepage Markers in 3D
    if (showLithologyBands && dataset.lithologyZones) {
      dataset.lithologyZones.forEach((zone) => {
        if (!zone.polygon || zone.polygon.length < 3) return;
        const rl = (zone.rockType || zone.label || '').toLowerCase();
        const lithColor = rl.includes('granite')
          ? 0xef4444
          : rl.includes('gneiss')
          ? 0x8b5cf6
          : rl.includes('phyllite') || rl.includes('schist')
          ? 0x10b981
          : rl.includes('limestone')
          ? 0x3b82f6
          : rl.includes('basalt')
          ? 0x64748b
          : 0xeab308;

        // Subdivide polygon edges so it conforms smoothly to the 3D tunnel/shaft arch
        const dense2D: { x: number; y: number }[] = [];
        for (let i = 0; i < zone.polygon.length; i++) {
          const a = zone.polygon[i];
          const b = zone.polygon[(i + 1) % zone.polygon.length];
          const steps = 6;
          for (let s = 0; s < steps; s++) {
            const t = s / steps;
            dense2D.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
          }
        }
        const pts3D = dense2D.map((p) =>
          unrolledToTunnel3D(
            p.x,
            p.y,
            fromRd,
            toRd,
            leftWallHeight,
            crownWidth,
            rightWallHeight,
            tunnelWidth,
            excavationMode,
            totalPerimeter,
            shapeOpts
          )
        );

        // Draw outline of lithology boundary
        const polyGeo = new THREE.BufferGeometry().setFromPoints([...pts3D, pts3D[0]]);
        const polyMat = new THREE.LineBasicMaterial({
          color: lithColor,
          linewidth: 2,
          transparent: true,
          opacity: 0.75,
        });
        const polyLine = new THREE.Line(polyGeo, polyMat);
        polyLine.userData.isTunnelEntity = true;
        scene.add(polyLine);

        // Shaded fan mesh for custom lithology zones
        if (!zone.id.startsWith('lith-pull-') && pts3D.length >= 3) {
          const center3D = new THREE.Vector3();
          pts3D.forEach((pt) => center3D.add(pt));
          center3D.divideScalar(pts3D.length);
          const fanVerts: number[] = [];
          for (let i = 0; i < pts3D.length; i++) {
            const pA = pts3D[i];
            const pB = pts3D[(i + 1) % pts3D.length];
            fanVerts.push(center3D.x, center3D.y, center3D.z, pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
          }
          const fanGeo = new THREE.BufferGeometry();
          fanGeo.setAttribute('position', new THREE.Float32BufferAttribute(fanVerts, 3));
          fanGeo.computeVertexNormals();
          const fanMat = new THREE.MeshBasicMaterial({
            color: lithColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.22,
            depthWrite: false,
          });
          const fanMesh = new THREE.Mesh(fanGeo, fanMat);
          fanMesh.userData.isTunnelEntity = true;
          scene.add(fanMesh);
        }
      });
    }

    // 3B. 3D Groundwater Seepage Markers (`dataset.waterSymbols`)
    (dataset.waterSymbols || []).forEach((ws) => {
      const pos3D = unrolledToTunnel3D(
        ws.position.x,
        ws.position.y,
        fromRd,
        toRd,
        leftWallHeight,
        crownWidth,
        rightWallHeight,
        tunnelWidth,
        excavationMode,
        totalPerimeter,
        shapeOpts
      );
      const cond = ws.condition || 'Dry';
      const wColor =
        cond === 'Flowing'
          ? 0x1d4ed8
          : cond === 'Dripping'
          ? 0x0284c7
          : cond === 'Wet'
          ? 0x0ea5e9
          : cond === 'Moist/Damp'
          ? 0x38bdf8
          : 0x64748b;
      const dropGeo = new THREE.SphereGeometry(cond === 'Dry' ? 0.08 : 0.14, 12, 12);
      const dropMat = new THREE.MeshStandardMaterial({
        color: wColor,
        emissive: wColor,
        emissiveIntensity: cond === 'Dry' ? 0.15 : 0.55,
        roughness: 0.2,
      });
      const dropMesh = new THREE.Mesh(dropGeo, dropMat);
      dropMesh.position.copy(pos3D);
      dropMesh.userData.isTunnelEntity = true;
      scene.add(dropMesh);
    });

    // 4. Render Discontinuity Joint Traces in 3D (Crisp Tubes + Compact Orientation Discs + Staggered Single-Line Labels)
    const placed3DLabelPositions: THREE.Vector3[] = [];

    (dataset.traces || []).forEach((trace, traceIdx) => {
      const points = trace.points || [];
      if (points.length < 2) return;

      const isSelected = trace.id === selectedTraceId;
      const isHovered = trace.id === hoveredTraceId;
      const colorHex = resolveStripTraceColor(trace);
      const colorNum = parseInt(colorHex.replace('#', '0x'), 16) || 0x3b82f6;

      // Convert 2D points to 3D curve
      const pts3D = points.map((p) =>
        unrolledToTunnel3D(
          p.x,
          p.y,
          fromRd,
          toRd,
          leftWallHeight,
          crownWidth,
          rightWallHeight,
          tunnelWidth,
          excavationMode,
          totalPerimeter,
          shapeOpts
        )
      );

      // Create a smooth 3D CatmullRom curve with crisp, fine geological trace thickness
      const curve = new THREE.CatmullRomCurve3(pts3D, false, 'chordal');
      const tubeRadius = isSelected ? 0.055 : isHovered ? 0.042 : 0.026;
      const tubeGeo = new THREE.TubeGeometry(curve, Math.max(12, points.length * 4), tubeRadius, 8, false);

      const tubeMat = new THREE.MeshStandardMaterial({
        color: isSelected ? 0xf59e0b : isHovered ? 0x38bdf8 : colorNum,
        roughness: 0.3,
        metalness: 0.1,
        emissive: isSelected ? 0x78350f : isHovered ? 0x075985 : 0x000000,
        emissiveIntensity: isSelected ? 0.6 : 0.3,
      });

      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      tubeMesh.userData = { isTunnelEntity: true, traceId: trace.id };
      scene.add(tubeMesh);

      // Invisible wider raycast hit proxy so crisp thin traces remain effortless to click/hover
      const hitProxyGeo = new THREE.TubeGeometry(curve, Math.max(10, points.length * 3), 0.16, 6, false);
      const hitProxyMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const hitProxyMesh = new THREE.Mesh(hitProxyGeo, hitProxyMat);
      hitProxyMesh.userData = { isTunnelEntity: true, traceId: trace.id };
      scene.add(hitProxyMesh);
      traceMeshesRef.current.push({ id: trace.id, mesh: hitProxyMesh });

      // Calculate centroid of trace in 3D
      const centroid3D = new THREE.Vector3();
      pts3D.forEach((p) => centroid3D.add(p));
      centroid3D.divideScalar(pts3D.length);

      // 5. Continuous 3D Dip Surface Ribbon & Compact Oriented Geological Plane Disc
      if (showJointPlanes) {
        const dipDirRad = (trace.dipDirectionDeg * Math.PI) / 180;
        const dipRad = (trace.dipDeg * Math.PI) / 180;

        // Normal vector of the joint plane
        const nx = Math.sin(dipRad) * Math.sin(dipDirRad);
        const ny = Math.cos(dipRad);
        const nz = Math.sin(dipRad) * Math.cos(dipDirRad);
        const normal = new THREE.Vector3(nx, ny, nz).normalize();

        // Down-dip vector along the dipping plane surface
        const dipVec = new THREE.Vector3(
          Math.cos(dipRad) * Math.sin(dipDirRad),
          -Math.sin(dipRad),
          Math.cos(dipRad) * Math.cos(dipDirRad)
        ).normalize();

        // Only extrude a 3D Dip Surface Ribbon when the structure is explicitly a Dip Surface ('Joint Plane/Surface') or selected
        if (trace.structureType === 'Joint Plane/Surface' || isSelected) {
          const sampledPts = curve.getPoints(Math.max(12, points.length * 3));
          const ribbonDepthM = isSelected ? 0.95 : 0.65;
          const ribVerts: number[] = [];
          for (let i = 0; i < sampledPts.length - 1; i++) {
            const p1 = sampledPts[i];
            const p2 = sampledPts[i + 1];
            const p1Out = p1.clone().addScaledVector(dipVec, ribbonDepthM);
            const p2Out = p2.clone().addScaledVector(dipVec, ribbonDepthM);

            ribVerts.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z, p1Out.x, p1Out.y, p1Out.z);
            ribVerts.push(p2.x, p2.y, p2.z, p2Out.x, p2Out.y, p2Out.z, p1Out.x, p1Out.y, p1Out.z);
          }
          if (ribVerts.length > 0) {
            const ribGeo = new THREE.BufferGeometry();
            ribGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribVerts, 3));
            ribGeo.computeVertexNormals();
            const ribMat = new THREE.MeshStandardMaterial({
              color: isSelected ? 0xf59e0b : colorNum,
              side: THREE.DoubleSide,
              transparent: true,
              opacity: isSelected ? 0.38 : 0.22,
              roughness: 0.45,
              depthWrite: false,
            });
            const ribMesh = new THREE.Mesh(ribGeo, ribMat);
            ribMesh.userData = { isTunnelEntity: true, traceId: trace.id };
            scene.add(ribMesh);
          }
        }

        // Keep orientation discs compact on unselected traces so discs never overlap across the tunnel
        const span3D = Math.hypot(
          pts3D[pts3D.length - 1].x - pts3D[0].x,
          pts3D[pts3D.length - 1].z - pts3D[0].z
        );
        const discRadius = isSelected || isHovered
          ? Math.max(0.95, Math.min(1.45, span3D * 0.32))
          : Math.max(0.48, Math.min(0.82, span3D * 0.2));
        const discGeo = new THREE.CircleGeometry(discRadius, 28);

        // Align circle normal (default +Z) to joint plane normal
        const defaultNormal = new THREE.Vector3(0, 0, 1);
        const quaternion = new THREE.Quaternion().setFromUnitVectors(defaultNormal, normal);

        const discMat = new THREE.MeshStandardMaterial({
          color: isSelected ? 0xf59e0b : colorNum,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: isSelected ? 0.42 : isHovered ? 0.28 : 0.14,
          roughness: 0.5,
          depthWrite: false,
        });

        const discMesh = new THREE.Mesh(discGeo, discMat);
        discMesh.position.copy(centroid3D);
        discMesh.quaternion.copy(quaternion);
        discMesh.userData = { isTunnelEntity: true, traceId: trace.id };
        scene.add(discMesh);

        // Plane disc boundary ring
        const ringEdges = new THREE.LineSegments(
          new THREE.EdgesGeometry(discGeo),
          new THREE.LineBasicMaterial({
            color: isSelected ? 0xf59e0b : colorNum,
            linewidth: isSelected ? 2 : 1,
            transparent: true,
            opacity: isSelected ? 0.8 : 0.45,
          })
        );
        ringEdges.position.copy(centroid3D);
        ringEdges.quaternion.copy(quaternion);
        ringEdges.userData.isTunnelEntity = true;
        scene.add(ringEdges);
      }

      // 5B. 3D Tetrahedral Kinematic Wedge Block ONLY on Selected or Critical Traces
      const insp = jointInspectionList.find((j) => j.traceId === trace.id);
      const isCritWedge = Boolean(insp && (insp.riskRating === 'CRITICAL' || insp.fosUnreinforced < 1.25));
      if (showWedgeBlocks && (isSelected || isCritWedge)) {
        const apexH = Math.min(1.35, insp ? insp.wedgeApexHeightM : 1.0);
        const dipDirRad = (trace.dipDirectionDeg * Math.PI) / 180;
        const dipRad = (trace.dipDeg * Math.PI) / 180;
        const normal = new THREE.Vector3(
          Math.sin(dipRad) * Math.sin(dipDirRad),
          Math.cos(dipRad),
          Math.sin(dipRad) * Math.cos(dipDirRad)
        ).normalize();

        const pStart = pts3D[0];
        const pEnd = pts3D[pts3D.length - 1];
        const pMid = centroid3D.clone().add(new THREE.Vector3(0, isShaft ? 0.45 : 0.3, isShaft ? 0.3 : 0.55));
        const pApex = centroid3D.clone().addScaledVector(normal, apexH);

        const wedgeGeo = new THREE.BufferGeometry();
        const wVerts = new Float32Array([
          pStart.x, pStart.y, pStart.z,
          pEnd.x, pEnd.y, pEnd.z,
          pMid.x, pMid.y, pMid.z,

          pStart.x, pStart.y, pStart.z,
          pMid.x, pMid.y, pMid.z,
          pApex.x, pApex.y, pApex.z,

          pMid.x, pMid.y, pMid.z,
          pEnd.x, pEnd.y, pEnd.z,
          pApex.x, pApex.y, pApex.z,

          pEnd.x, pEnd.y, pEnd.z,
          pStart.x, pStart.y, pStart.z,
          pApex.x, pApex.y, pApex.z,
        ]);
        wedgeGeo.setAttribute('position', new THREE.BufferAttribute(wVerts, 3));
        wedgeGeo.computeVertexNormals();

        const wedgeMat = new THREE.MeshStandardMaterial({
          color: isSelected ? 0xf59e0b : isCritWedge ? 0xef4444 : 0x0ea5e9,
          transparent: true,
          opacity: isSelected ? 0.42 : 0.24,
          side: THREE.DoubleSide,
          roughness: 0.4,
          depthWrite: false,
        });
        const wedgeMesh = new THREE.Mesh(wedgeGeo, wedgeMat);
        wedgeMesh.userData = { isTunnelEntity: true, traceId: trace.id };
        scene.add(wedgeMesh);
      }

      // 6. Crisp Single-Line 3D Billboard Text Label with Collision Avoidance
      if (show3DLabels && !trace.hideLabel) {
        const rawLabel = (trace.customLabel || trace.setId || 'J').trim();
        const shortLabel = rawLabel.length > 10 ? rawLabel.slice(0, 10) : rawLabel;
        const orientText = `${String(trace.dipDirectionDeg).padStart(3, '0')}°/${trace.dipDeg}°`;
        const fullTag = `${shortLabel} • ${orientText}`;

        // Sample along curve & stagger vertically if another 3D label is nearby
        const candidateFracs = [0.5, 0.32, 0.68, 0.22, 0.78];
        let bestPos = curve.getPointAt(candidateFracs[traceIdx % candidateFracs.length]);
        bestPos.y += 0.42;

        for (let attempt = 0; attempt < 5; attempt++) {
          const frac = candidateFracs[(traceIdx + attempt) % candidateFracs.length];
          const cand = curve.getPointAt(frac);
          cand.y += 0.38 + (attempt % 3) * 0.36;
          const hasCollision = placed3DLabelPositions.some((p) => p.distanceTo(cand) < 1.85);
          if (!hasCollision) {
            bestPos = cand;
            break;
          }
        }
        placed3DLabelPositions.push(bestPos.clone());

        const canvas = document.createElement('canvas');
        canvas.width = 280;
        canvas.height = 54;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Clean subtle pill halo
          ctx.fillStyle = isSelected ? 'rgba(254, 243, 199, 0.96)' : 'rgba(255, 255, 255, 0.92)';
          ctx.strokeStyle = isSelected ? '#f59e0b' : colorHex;
          ctx.lineWidth = isSelected ? 3 : 2;
          ctx.beginPath();
          ctx.roundRect(4, 4, 272, 46, 10);
          ctx.fill();
          ctx.stroke();

          // Color dot indicator on left
          ctx.fillStyle = colorHex;
          ctx.beginPath();
          ctx.arc(22, 27, 6, 0, Math.PI * 2);
          ctx.fill();

          // Crisp single-line monospace text
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 20px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(fullTag, 148, 28);

          const tex = new THREE.CanvasTexture(canvas);
          const spriteMat = new THREE.SpriteMaterial({
            map: tex,
            transparent: true,
            depthTest: false,
          });
          const sprite = new THREE.Sprite(spriteMat);
          sprite.position.copy(bestPos);
          sprite.scale.set(isSelected ? 2.15 : 1.75, isSelected ? 0.42 : 0.34, 1);
          sprite.userData.isTunnelEntity = true;
          scene.add(sprite);
        }
      }
    });

    // 6. Instanced Rock Bolt Grid & Steel Arch Rib Support Pattern
    if (showSupportPattern && totalLengthM >= 1) {
      const boltSpacingM = Math.max(1.8, Math.min(3.0, totalLengthM / 8));
      const ribSpacingM = Math.max(2.2, Math.min(4.0, totalLengthM / 6));
      const boltStations: TunnelSupportPointSample[][] = [];
      const ribLoops: THREE.Vector3[][] = [];

      for (let ch = fromRd + 0.6; ch <= toRd - 0.4; ch += boltSpacingM) {
        const ringSamples: TunnelSupportPointSample[] = [];
        const centerZ = isShaft ? 0 : ch - fromRd;
        const centerY = isShaft ? Math.max(0, totalLengthM - (ch - fromRd)) : leftWallHeight * 0.48;
        const nBolts = 7;
        for (let bi = 1; bi < nBolts; bi++) {
          const uPerim = (bi / nBolts) * totalPerimeter;
          const pos = unrolledToTunnel3D(
            ch,
            uPerim,
            fromRd,
            toRd,
            leftWallHeight,
            crownWidth,
            rightWallHeight,
            tunnelWidth,
            excavationMode,
            totalPerimeter,
            shapeOpts
          );
          const inward = new THREE.Vector3(0 - pos.x, centerY - pos.y, centerZ - pos.z);
          if (!isShaft) inward.z = 0;
          else inward.y = 0;
          if (inward.lengthSq() < 0.001) inward.set(0, -1, 0);
          inward.normalize();
          ringSamples.push({ position: pos, inwardNormal: inward });
        }
        boltStations.push(ringSamples);
      }

      for (let ch = fromRd + 0.8; ch <= toRd - 0.4; ch += ribSpacingM) {
        const loop: THREE.Vector3[] = [];
        const segs = 22;
        for (let si = 0; si <= segs; si++) {
          const uPerim = (si / segs) * totalPerimeter;
          const pos = unrolledToTunnel3D(
            ch,
            uPerim,
            fromRd,
            toRd,
            leftWallHeight,
            crownWidth,
            rightWallHeight,
            tunnelWidth,
            excavationMode,
            totalPerimeter,
            shapeOpts
          );
          loop.push(pos);
        }
        ribLoops.push(loop);
      }

      const supportGroup = buildInstancedTunnelSupports({
        boltStations,
        ribLoops,
        boltLengthM: 1.5,
      });
      supportGroup.traverse((obj) => {
        obj.userData.isTunnelEntity = true;
      });
      scene.add(supportGroup);
    }

    requestRenderRef.current?.();
  }, [
    dataset,
    selectedTraceId,
    hoveredTraceId,
    showJointPlanes,
    showWedgeBlocks,
    showLithologyBands,
    showChainageRings,
    show3DLabels,
    showSupportPattern,
    tunnelOpacity,
    fromRd,
    toRd,
    totalLengthM,
    leftWallHeight,
    crownWidth,
    rightWallHeight,
    tunnelWidth,
    excavationMode,
    isShaft,
    totalPerimeterM,
    jointInspectionList,
    shapeOpts,
  ]);

  // Handle Mouse Events for Orbit / Pan / Raycast selection
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    desiredOrbitRef.current.active = false;
    isPointerDownRef.current = true;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const container = mountRef.current;
    if (!container || !cameraRef.current || !sceneRef.current) return;

    if (isPointerDownRef.current) {
      const dx = e.clientX - pointerStartRef.current.x;
      const dy = e.clientY - pointerStartRef.current.y;
      pointerStartRef.current = { x: e.clientX, y: e.clientY };

      if (e.buttons === 1 && !e.shiftKey) {
        cameraOrbitRef.current.theta -= dx * 0.007;
        cameraOrbitRef.current.phi = Math.max(
          0.1,
          Math.min(Math.PI - 0.1, cameraOrbitRef.current.phi - dy * 0.007)
        );
      } else if (e.buttons === 2 || (e.buttons === 1 && e.shiftKey)) {
        const panSpeed = 0.04;
        cameraRef.current.getWorldDirection(_panForward);
        _panRight.crossVectors(_panForward, cameraRef.current.up).normalize();
        cameraOrbitRef.current.target.addScaledVector(_panRight, -dx * panSpeed);
        cameraOrbitRef.current.target.y += dy * panSpeed;
      }

      const { radius, theta, phi, target } = cameraOrbitRef.current;
      const cx = target.x + radius * Math.sin(phi) * Math.sin(theta);
      const cy = target.y + radius * Math.cos(phi);
      const cz = target.z + radius * Math.sin(phi) * Math.cos(theta);
      cameraRef.current.position.set(cx, cy, cz);
      cameraRef.current.lookAt(target);
      requestRenderRef.current?.();
    } else {
      const rect = container.getBoundingClientRect();
      _rayPointer.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );

      _raycaster.setFromCamera(_rayPointer, cameraRef.current);
      const targets = traceMeshesRef.current.map((t) => t.mesh);
      const intersects = _raycaster.intersectObjects(targets, false);

      if (intersects.length > 0) {
        const hitId = intersects[0].object.userData.traceId;
        setHoveredTraceId(hitId || null);
      } else {
        setHoveredTraceId(null);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isPointerDownRef.current = false;
    const container = mountRef.current;
    if (!container || !cameraRef.current) return;

    const moveDist = Math.hypot(
      e.clientX - pointerStartRef.current.x,
      e.clientY - pointerStartRef.current.y
    );
    if (moveDist < 4) {
      const rect = container.getBoundingClientRect();
      _rayPointer.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );

      _raycaster.setFromCamera(_rayPointer, cameraRef.current);
      const targets = traceMeshesRef.current.map((t) => t.mesh);
      const intersects = _raycaster.intersectObjects(targets, false);

      if (intersects.length > 0) {
        const hitId = intersects[0].object.userData.traceId;
        onSelectTrace(hitId);
      } else {
        onSelectTrace(null);
      }
      requestRenderRef.current?.();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!cameraRef.current) return;
    desiredOrbitRef.current.active = false;
    const zoomDelta = e.deltaY * 0.04;
    cameraOrbitRef.current.radius = Math.max(
      5,
      Math.min(120, cameraOrbitRef.current.radius + zoomDelta)
    );

    const { radius, theta, phi, target } = cameraOrbitRef.current;
    const cx = target.x + radius * Math.sin(phi) * Math.sin(theta);
    const cy = target.y + radius * Math.cos(phi);
    const cz = target.z + radius * Math.sin(phi) * Math.cos(theta);
    cameraRef.current.position.set(cx, cy, cz);
    cameraRef.current.lookAt(target);
    requestRenderRef.current?.();
  };

  // Damped Smooth Camera Presets (interpolated inside coalesced requestRender)
  const setCameraPreset = (
    preset: 'iso' | 'ahead' | 'back' | 'top' | 'left' | 'right' | 'crown'
  ) => {
    if (!cameraRef.current) return;
    desiredOrbitRef.current.target.set(
      0,
      isShaft ? totalLengthM * 0.5 : leftWallHeight * 0.6,
      isShaft ? 0 : totalLengthM / 2
    );

    switch (preset) {
      case 'iso':
        desiredOrbitRef.current.theta = 0.75;
        desiredOrbitRef.current.phi = 1.1;
        desiredOrbitRef.current.radius = Math.max(30, totalLengthM * 0.9);
        break;
      case 'ahead':
        desiredOrbitRef.current.theta = 0;
        desiredOrbitRef.current.phi = Math.PI / 2;
        desiredOrbitRef.current.radius = Math.max(25, totalLengthM * 0.8);
        break;
      case 'back':
        desiredOrbitRef.current.theta = Math.PI;
        desiredOrbitRef.current.phi = Math.PI / 2;
        desiredOrbitRef.current.radius = Math.max(25, totalLengthM * 0.8);
        break;
      case 'top':
        desiredOrbitRef.current.theta = 0;
        desiredOrbitRef.current.phi = 0.05;
        desiredOrbitRef.current.radius = Math.max(35, totalLengthM * 1.1);
        break;
      case 'left':
        desiredOrbitRef.current.theta = Math.PI / 2;
        desiredOrbitRef.current.phi = Math.PI / 2;
        desiredOrbitRef.current.radius = Math.max(25, totalLengthM * 0.8);
        break;
      case 'right':
        desiredOrbitRef.current.theta = -Math.PI / 2;
        desiredOrbitRef.current.phi = Math.PI / 2;
        desiredOrbitRef.current.radius = Math.max(25, totalLengthM * 0.8);
        break;
      case 'crown':
        desiredOrbitRef.current.theta = 0;
        desiredOrbitRef.current.phi = 0.4;
        desiredOrbitRef.current.radius = Math.max(25, totalLengthM * 0.7);
        break;
    }

    desiredOrbitRef.current.active = true;
    requestRenderRef.current?.();
  };

  // Next / Prev trace cycler
  const handleCycleTrace = (direction: 1 | -1) => {
    const traces = dataset.traces || [];
    if (traces.length === 0) return;
    const currentIdx = traces.findIndex((t) => t.id === selectedTraceId);
    let nextIdx = currentIdx + direction;
    if (nextIdx < 0) nextIdx = traces.length - 1;
    if (nextIdx >= traces.length) nextIdx = 0;
    onSelectTrace(traces[nextIdx].id);
  };

  // Update label text from 3D HUD
  const handleSaveLabelText = () => {
    if (!activeTrace) return;
    onUpdateTrace({
      ...activeTrace,
      customLabel: labelTextDraft,
      hideLabel: labelTextDraft.trim() === '',
    });
    setIsEditingLabel(false);
  };

  // Delete label text from canvas
  const handleDeleteText = () => {
    if (!activeTrace) return;
    onUpdateTrace({
      ...activeTrace,
      customLabel: '',
      hideLabel: true,
    });
    setLabelTextDraft('');
    setIsEditingLabel(false);
  };

  return (
    <div className={`relative w-full h-full flex flex-col bg-slate-50 overflow-hidden select-none ${className}`}>
      {/* Minimal Top-Left Spec Badge (Unobstructed Viewport) */}
      <div className="absolute top-3 left-3 z-10 bg-white border border-slate-300 rounded-lg px-2.5 py-1 shadow-xs flex items-center gap-2 text-[11px] font-mono text-slate-700 pointer-events-none">
        <Box className="w-3.5 h-3.5 text-blue-600 shrink-0" />
        <span className="font-bold text-slate-900">
          {isShaft ? 'Vertical Shaft' : '3D Tunnel Strip'}
        </span>
        <span className="text-slate-400">|</span>
        <span>
          CH {fromRd.toFixed(1)}m–{toRd.toFixed(1)}m ({(dataset.traces || []).length} joints)
        </span>
      </div>

      {/* Main Three.js Viewport */}
      <div
        ref={mountRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        className="flex-1 w-full h-full relative cursor-grab active:cursor-grabbing touch-none"
      />

      {/* Unified Collapsible Bottom HUD Dock (Zero Backdrop-Blur Over WebGL, <=15% Height) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(960px,96vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setIsDockCollapsed((v) => !v)}
          className="px-3 py-1 rounded-t-lg bg-white border border-b-0 border-slate-300 text-[11px] font-bold text-slate-700 hover:text-slate-950 flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          {isDockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 text-blue-600" />
              <span>Show 3D View, Support &amp; Joint Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 text-blue-600" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!isDockCollapsed && (
          <div className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 shadow-xl flex flex-wrap items-center justify-between gap-2 text-xs">
            {/* View Presets */}
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'iso', label: 'Iso' },
                  { id: 'ahead', label: 'Drive' },
                  { id: 'left', label: 'L-Wall' },
                  { id: 'crown', label: 'Crown' },
                  { id: 'right', label: 'R-Wall' },
                  { id: 'top', label: 'Plan' },
                ] as const
              ).map((vp) => (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() => setCameraPreset(vp.id)}
                  className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-[11px] cursor-pointer transition border border-slate-200"
                >
                  {vp.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCameraPreset('iso')}
                className="p-1 rounded text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
                title="Reset 3D Camera View"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Layer & Support Pattern Toggles */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-700 font-medium">
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showJointPlanes}
                  onChange={(e) => setShowJointPlanes(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <span>Joints</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSupportPattern}
                  onChange={(e) => setShowSupportPattern(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <Shield className="w-3 h-3 text-blue-600" />
                <span>Bolts &amp; Ribs</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showWedgeBlocks}
                  onChange={(e) => setShowWedgeBlocks(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <span>Wedges</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={show3DLabels}
                  onChange={(e) => setShow3DLabels(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <span>Labels</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showLithologyBands}
                  onChange={(e) => setShowLithologyBands(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-0"
                />
                <span>Lithology</span>
              </label>
            </div>

            {/* Joint Cycler */}
            {(dataset.traces || []).length > 0 && (
              <div className="bg-slate-50 border border-slate-300 rounded-lg px-2 py-0.5 flex items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleCycleTrace(-1)}
                  className="p-0.5 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                  title="Inspect Previous Joint"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="font-semibold text-slate-800 min-w-24 text-center truncate">
                  {activeTrace ? (
                    <span className="inline-flex items-center gap-1">
                      <span
                        className="w-2 h-2 rounded-full inline-block"
                        style={{ backgroundColor: resolveStripTraceColor(activeTrace) }}
                      />
                      {activeTrace.customLabel || activeTrace.setId}
                    </span>
                  ) : (
                    <span className="text-slate-500">
                      {(dataset.traces || []).length} Joints
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => handleCycleTrace(1)}
                  className="p-0.5 rounded hover:bg-slate-200 text-slate-600 cursor-pointer"
                  title="Inspect Next Joint"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3D Interactive Joint Inspector HUD (Solid Surface - Zero Backdrop-Blur Over WebGL) */}
      {activeTrace && (
        <div className="absolute top-12 right-3 w-80 bg-white border border-slate-300 rounded-2xl shadow-xl overflow-hidden z-20 animate-in fade-in slide-in-from-right-4 duration-200">
          {/* Header */}
          <div className="p-3 bg-gradient-to-r from-slate-50 to-slate-100 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="w-3.5 h-3.5 rounded-full ring-2 ring-white shadow-xs"
                style={{ backgroundColor: resolveStripTraceColor(activeTrace) }}
              />
              <div>
                <h4 className="text-xs font-bold text-slate-900 leading-tight">
                  {activeTrace.customLabel || activeTrace.setId} 3D Inspection
                </h4>
                <p className="text-[10px] text-slate-500 font-mono">
                  Chainage Span: CH {(activeTrace.points?.[0]?.x || fromRd).toFixed(1)}m – {(activeTrace.points?.[activeTrace.points.length - 1]?.x || toRd).toFixed(1)}m
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectTrace(null)}
              className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 space-y-3 text-xs max-h-[calc(100vh-160px)] overflow-y-auto">
            {/* 1. Joint Text & Label Editor (User requirement: delete and edit any texts inside the canvas) */}
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5 text-blue-600" />
                  <span>Joint Canvas Text / Label</span>
                </span>
                {!isEditingLabel ? (
                  <button
                    type="button"
                    onClick={() => setIsEditingLabel(true)}
                    className="text-[10.5px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit Text</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSaveLabelText}
                    className="text-[10.5px] font-semibold text-emerald-600 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3 h-3" />
                    <span>Done</span>
                  </button>
                )}
              </div>

              {isEditingLabel ? (
                <div className="space-y-1.5 pt-1">
                  <input
                    type="text"
                    value={labelTextDraft}
                    onChange={(e) => setLabelTextDraft(e.target.value)}
                    placeholder="Enter custom joint text (e.g. J1, Fault Splay)..."
                    className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900 focus:outline-blue-500"
                    autoFocus
                  />
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    <button
                      type="button"
                      onClick={handleDeleteText}
                      className="px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 text-[10.5px] font-semibold flex items-center gap-1 cursor-pointer"
                      title="Clear text so no label appears on canvas"
                    >
                      <Trash2 className="w-3 h-3 text-red-600" />
                      <span>Delete Text</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLabelTextDraft(activeTrace.setId);
                        onUpdateTrace({ ...activeTrace, customLabel: activeTrace.setId, hideLabel: false });
                        setIsEditingLabel(false);
                      }}
                      className="px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10.5px] font-semibold cursor-pointer"
                    >
                      Reset Default
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className="text-slate-500">Rendered Text:</span>
                  <span className={`font-bold font-mono ${activeTrace.hideLabel ? 'text-slate-400 italic' : 'text-slate-900'}`}>
                    {activeTrace.hideLabel ? '(Text Deleted / Hidden)' : (activeTrace.customLabel || activeTrace.setId)}
                  </span>
                </div>
              )}
            </div>

            {/* 2. Orientation Data: Strike & Dip */}
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                  Dip Direction:
                </span>
                <div className="flex items-center gap-1">
                  <Compass className="w-4 h-4 text-orange-500 shrink-0" />
                  <span className="text-sm font-bold font-mono text-slate-900">
                    {activeTrace.dipDirectionDeg}°
                  </span>
                </div>
                <div className="flex items-center gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTrace({
                        ...activeTrace,
                        dipDirectionDeg: (activeTrace.dipDirectionDeg - 5 + 360) % 360,
                        orientationLabel: `${(activeTrace.dipDirectionDeg - 5 + 360) % 360}°/${activeTrace.dipDeg}°`,
                      })
                    }
                    className="flex-1 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono text-slate-700 hover:bg-slate-100 cursor-pointer text-center"
                  >
                    -5°
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTrace({
                        ...activeTrace,
                        dipDirectionDeg: (activeTrace.dipDirectionDeg + 5) % 360,
                        orientationLabel: `${(activeTrace.dipDirectionDeg + 5) % 360}°/${activeTrace.dipDeg}°`,
                      })
                    }
                    className="flex-1 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono text-slate-700 hover:bg-slate-100 cursor-pointer text-center"
                  >
                    +5°
                  </button>
                </div>
              </div>

              <div className="space-y-1 border-l border-slate-200 pl-2.5">
                <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">
                  Dip Angle:
                </span>
                <div className="flex items-center gap-1">
                  <span className="text-sm font-bold font-mono text-slate-900">
                    {activeTrace.dipDeg}°
                  </span>
                  <span className="text-[10px] text-slate-400 font-sans">
                    ({activeTrace.dipDeg > 60 ? 'Steep' : activeTrace.dipDeg > 30 ? 'Moderate' : 'Shallow'})
                  </span>
                </div>
                <div className="flex items-center gap-1 pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTrace({
                        ...activeTrace,
                        dipDeg: Math.max(0, activeTrace.dipDeg - 5),
                        orientationLabel: `${activeTrace.dipDirectionDeg}°/${Math.max(0, activeTrace.dipDeg - 5)}°`,
                      })
                    }
                    className="flex-1 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono text-slate-700 hover:bg-slate-100 cursor-pointer text-center"
                  >
                    -5°
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTrace({
                        ...activeTrace,
                        dipDeg: Math.min(90, activeTrace.dipDeg + 5),
                        orientationLabel: `${activeTrace.dipDirectionDeg}°/${Math.min(90, activeTrace.dipDeg + 5)}°`,
                      })
                    }
                    className="flex-1 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-mono text-slate-700 hover:bg-slate-100 cursor-pointer text-center"
                  >
                    +5°
                  </button>
                </div>
              </div>
            </div>

            {/* 3. High-Precision 3D Plane & Tetrahedral Wedge Kinematics */}
            {activeInspection && (
              <div className="p-2.5 rounded-xl bg-slate-900 text-slate-100 border border-slate-700 space-y-2">
                <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-sky-400">
                    High-Precision 3D Wedge &amp; Plane
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold ${
                      activeInspection.riskRating === 'CRITICAL'
                        ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                        : activeInspection.riskRating === 'MODERATE'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    {activeInspection.kinematicMode.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[10.5px] font-mono">
                  <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[9.5px]">FoS Before Support</span>
                    <strong
                      className={`text-xs ${
                        activeInspection.fosUnreinforced < 1.15 ? 'text-red-400' : 'text-amber-300'
                      }`}
                    >
                      {activeInspection.fosUnreinforced.toFixed(2)}
                    </strong>
                  </div>
                  <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[9.5px]">FoS After Support</span>
                    <strong className="text-xs text-emerald-400">
                      {activeInspection.fosReinforced.toFixed(2)}
                    </strong>
                  </div>
                  <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[9.5px]">Wedge Volume</span>
                    <strong className="text-white">{activeInspection.wedgeBlockVolumeM3} m³</strong>
                  </div>
                  <div className="bg-slate-950/80 p-1.5 rounded border border-slate-800">
                    <span className="text-slate-400 block text-[9.5px]">Persistence Span</span>
                    <strong className="text-white">{activeInspection.persistenceLengthM} m</strong>
                  </div>
                </div>

                <div className="text-[10px] font-mono text-slate-300 space-y-0.5 pt-0.5">
                  <div className="flex justify-between">
                    <span className="text-slate-400">3D Plane Eq:</span>
                    <span className="text-sky-300">{activeInspection.planeEquationStr}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Barton Friction φ_r:</span>
                    <span>
                      {activeInspection.bartonFrictionAngleDeg}° (JRC {activeInspection.jrc} / JCS {activeInspection.jcsMpa} MPa)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Zones Intersected:</span>
                    <span className="text-amber-300">{activeInspection.surfaceZones.join(', ')}</span>
                  </div>
                </div>

                {/* 1-Click Expand / Extend Joint Across Pulls */}
                <div className="pt-1.5 border-t border-slate-800 space-y-1">
                  <span className="text-[10px] text-slate-400 block font-semibold">
                    Expand / Extend Joint Plane in 3D:
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTrace(
                          extendStripTraceAcrossPull(activeTrace, 'start', 1.0, totalPerimeterM, fromRd, toRd)
                        )
                      }
                      className="py-1 px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono font-bold text-sky-300 cursor-pointer"
                    >
                      -1.0m Start
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTrace(
                          extendStripTraceAcrossPull(activeTrace, 'end', 1.0, totalPerimeterM, fromRd, toRd)
                        )
                      }
                      className="py-1 px-1.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono font-bold text-sky-300 cursor-pointer"
                    >
                      +1.0m End
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateTrace(
                          extendStripTraceAcrossPull(activeTrace, 'full_span', 0, totalPerimeterM, fromRd, toRd)
                        )
                      }
                      className="py-1 px-1.5 rounded bg-sky-600 hover:bg-sky-500 text-[10px] font-mono font-bold text-white cursor-pointer"
                    >
                      Full Span
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 4. Geological Properties & Infill */}
            <div className="space-y-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Joint Category:</span>
                <span className="font-semibold text-slate-800">{activeTrace.structureType || 'Joint Plane'}</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Aperture / Infill:</span>
                <span className="font-semibold text-slate-800">{activeTrace.fillingThickness || 'Thin (< 1mm)'}</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-500">3D Traced Points:</span>
                <span className="font-mono font-semibold text-slate-800">{activeTrace.points?.length || 0} vertices</span>
              </div>
            </div>

            {/* 5. Action Buttons */}
            <div className="flex items-center gap-2 pt-1">
              {onDeleteTrace && (
                <button
                  type="button"
                  onClick={() => onDeleteTrace(activeTrace.id)}
                  className="flex-1 py-1.5 px-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-600" />
                  <span>Delete Joint</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
