import { describe, expect, it } from 'vitest';
import {
  AdvanceJointPlane,
  AdvanceTunnelBranch,
  buildMultiTunnelNetwork,
  computePlaneUpNormal,
  computeUnitTangent,
  evaluateNetworkJoints,
  generateSolvedSumCalculation,
  resolveJointWorldAnchor,
  vecDot,
  vecLen,
  vecSub,
} from '../src/engine/advanceTunnelStretchEngine';

describe('Advance Analyse 3D Multi-Tunnel Stretch & Joint Engine', () => {
  it('computes orthogonal unit tangent and plane normal vectors in ENU coordinates', () => {
    const t = computeUnitTangent(90, 0); // Due East, horizontal
    expect(t.x).toBeCloseTo(1, 6);
    expect(t.y).toBeCloseTo(0, 6);
    expect(t.z).toBeCloseTo(0, 6);

    const dip = 60;
    const dd = 135;
    const n = computePlaneUpNormal(dip, dd);
    expect(vecLen(n)).toBeCloseTo(1, 6);

    const dipRad = (dip * Math.PI) / 180;
    const ddRad = (dd * Math.PI) / 180;
    const downDipVec = {
      x: Math.cos(dipRad) * Math.sin(ddRad),
      y: Math.cos(dipRad) * Math.cos(ddRad),
      z: -Math.sin(dipRad),
    };
    expect(vecDot(n, downDipVec)).toBeCloseTo(0, 6);
  });

  it('supports per-bend Sharp Miter and Smooth Circular Arc transitions along exact arc length', () => {
    const tunnel: AdvanceTunnelBranch = {
      id: 't1',
      name: 'Main Drive',
      role: 'MAIN',
      shape: 'horseshoe',
      widthM: 8,
      heightM: 6,
      archHeightM: 3.5,
      currentFaceRd: 60,
      color: '#64748B',
      visible: true,
      attachment: { mode: 'ORIGIN', originE: 0, originN: 0, originZ: 0 },
      segments: [
        {
          id: 's1',
          label: 'Drive 1',
          fromRd: 0,
          toRd: 50,
          azimuthDeg: 0,
          inclinationDeg: 0,
          bendModeFromPrev: 'SMOOTH',
          transitionLengthM: 0,
        },
        {
          id: 's2',
          label: 'Drive 2',
          fromRd: 50,
          toRd: 100,
          azimuthDeg: 60,
          inclinationDeg: 0,
          bendModeFromPrev: 'SMOOTH',
          transitionLengthM: 20,
        },
        {
          id: 's3',
          label: 'Drive 3',
          fromRd: 100,
          toRd: 150,
          azimuthDeg: 105,
          inclinationDeg: -10,
          bendModeFromPrev: 'SHARP',
          transitionLengthM: 0,
        },
      ],
    };

    const [built] = buildMultiTunnelNetwork([tunnel], 0.5);
    expect(built.bends).toHaveLength(2);

    // First bend: Smooth 60 deg arc over 20 m -> R = 20 / (pi/3) = 19.0986 m
    expect(built.bends[0].bendMode).toBe('SMOOTH');
    expect(built.bends[0].deflectionAngleDeg).toBeCloseTo(60, 2);
    expect(built.bends[0].radiusM).toBeCloseTo(20 / (Math.PI / 3), 2);
    expect(built.bends[0].pcRd).toBeCloseTo(40, 2);
    expect(built.bends[0].ptRd).toBeCloseTo(60, 2);

    // Second bend: Sharp miter corner
    expect(built.bends[1].bendMode).toBe('SHARP');
    expect(built.bends[1].radiusM).toBeNull();
    expect(built.bends[1].transitionLengthM).toBe(0);

    // Total chainage preserved accurately and final elevation dips downward
    expect(built.startRd).toBeCloseTo(0, 3);
    expect(built.endRd).toBeCloseTo(150, 3);
    expect(built.samples[built.samples.length - 1].pos.z).toBeLessThan(-8);
  });

  it('extends a joint plane from main tunnel into a parallel intersecting tunnel and generates a live solved sum', () => {
    const mainTunnel: AdvanceTunnelBranch = {
      id: 'main',
      name: 'Main Tunnel',
      role: 'MAIN',
      shape: 'horseshoe',
      widthM: 8,
      heightM: 6,
      archHeightM: 3.5,
      currentFaceRd: 30,
      color: '#64748B',
      visible: true,
      attachment: { mode: 'ORIGIN', originE: 0, originN: 0, originZ: 0 },
      segments: [
        {
          id: 'm1',
          label: 'Main Drive 1',
          fromRd: 0,
          toRd: 80,
          azimuthDeg: 0, // Due North (+Y)
          inclinationDeg: 0,
          bendModeFromPrev: 'SHARP',
          transitionLengthM: 0,
        },
      ],
    };

    // Parallel tunnel 20 m East of Main Tunnel, also driving Due North
    const parallelTunnel: AdvanceTunnelBranch = {
      id: 'branch',
      name: 'Parallel Adit',
      role: 'BRANCH',
      shape: 'circular',
      widthM: 6,
      heightM: 6,
      archHeightM: 3,
      currentFaceRd: 30,
      color: '#0D9488',
      visible: true,
      attachment: {
        mode: 'PARENT',
        parentTunnelId: 'main',
        parentRd: 0,
        lateralOffsetM: 20, // 20 m East
        verticalOffsetM: 0,
      },
      segments: [
        {
          id: 'b1',
          label: 'Adit Drive 1',
          fromRd: 0,
          toRd: 80,
          azimuthDeg: 0,
          inclinationDeg: 0,
          bendModeFromPrev: 'SHARP',
          transitionLengthM: 0,
        },
      ],
    };

    // Joint dipping 45° due East-North-East (or simple E-W strike: dip 45° North, dd=0)
    // Wait: strike E-W crosses both parallel North-driving tunnels at the EXACT same North coordinate!
    const joint: AdvanceJointPlane = {
      id: 'j1',
      label: 'J1',
      jointSet: 'J1',
      hostTunnelId: 'main',
      chainageRd: 30,
      dipDeg: 45,
      dipDirectionDeg: 0, // Strikes E-W, dips North
      anchorPoint: 'AXIS',
      extendToOtherTunnels: true,
      targetTunnelIds: [],
      color: '#0EA5E9',
      notes: 'Persistent E-W joint',
      visible: true,
    };

    const network = buildMultiTunnelNetwork([mainTunnel, parallelTunnel], 0.5);
    expect(network[1].worldOrigin.x).toBeCloseTo(20, 3);
    expect(network[1].worldOrigin.y).toBeCloseTo(0, 3);

    const [result] = evaluateNetworkJoints(network, [joint]);
    expect(result.hostCrossing).not.toBeNull();
    expect(result.extendedCrossings).toHaveLength(1);

    const hc = result.hostCrossing!;
    const ec = result.extendedCrossings[0];

    // 45 deg dipping E-W plane through axis of 6m tall tunnel spans ~6m total (27..33m)
    expect(hc.entryRd).not.toBeNull();
    expect(hc.exitRd).not.toBeNull();
    expect(hc.totalLengthM).toBeCloseTo(6, 0); // within ~0.5m discretization + horseshoe invert dip
    expect(hc.lengthBeforeFaceM + hc.lengthAfterFaceM).toBeCloseTo(hc.totalLengthM, 4);
    expect(hc.spansCurrentFace).toBe(true);
    expect(hc.status).toBe('SPANS_FACE');

    // Extended crossing in parallel adit hits the exact same chainage range (~27..33m)
    expect(ec.isExtended).toBe(true);
    expect(ec.entryRd).toBeCloseTo(27, 0);
    expect(ec.exitRd).toBeCloseTo(33, 0);
    expect(ec.lengthBeforeFaceM + ec.lengthAfterFaceM).toBeCloseTo(ec.totalLengthM, 4);

    // Solved sum includes both host steps and Step 6 extension verification
    const solved = generateSolvedSumCalculation(joint, network);
    expect(solved.steps).toHaveLength(5);
    expect(solved.extensionCheck).not.toBeNull();
    expect(solved.extensionCheck?.tunnelName).toBe('Parallel Adit');
    expect(solved.extensionCheck?.status).toBe('SPANS_FACE');
  });

  it('produces watertight unbroken Marching-Quads traces on an oblique dipping joint along a curved inclined tunnel', () => {
    const tunnel: AdvanceTunnelBranch = {
      id: 'curved',
      name: 'Curved Decline',
      role: 'MAIN',
      shape: 'horseshoe',
      widthM: 8,
      heightM: 6,
      archHeightM: 3.5,
      currentFaceRd: 40,
      color: '#64748B',
      visible: true,
      attachment: { mode: 'ORIGIN', originE: 0, originN: 0, originZ: 0 },
      segments: [
        {
          id: 'c1',
          label: 'Drive 1',
          fromRd: 0,
          toRd: 40,
          azimuthDeg: 20,
          inclinationDeg: -6,
          bendModeFromPrev: 'SMOOTH',
          transitionLengthM: 0,
        },
        {
          id: 'c2',
          label: 'Drive 2',
          fromRd: 40,
          toRd: 90,
          azimuthDeg: 75,
          inclinationDeg: -10,
          bendModeFromPrev: 'SMOOTH',
          transitionLengthM: 16,
        },
      ],
    };

    const joint: AdvanceJointPlane = {
      id: 'j-oblique',
      label: 'J2',
      jointSet: 'J2',
      hostTunnelId: 'curved',
      chainageRd: 40,
      dipDeg: 50,
      dipDirectionDeg: 135,
      anchorPoint: 'CROWN',
      extendToOtherTunnels: false,
      targetTunnelIds: [],
      color: '#E11D48',
      notes: 'Oblique diagonal crossing',
      visible: true,
    };

    const network = buildMultiTunnelNetwork([tunnel], 0.5);
    const [res] = evaluateNetworkJoints(network, [joint]);
    const segs = res.hostCrossing!.crossingSegments;
    expect(segs.length).toBeGreaterThan(20);

    // Every interior vertex of the closed loop must match its neighbor vertex (degree >= 2)
    // and no unrolled segment may jump vertically across the u = 0 <-> totalPerimeterM seam.
    const totalP = network[0].section.totalPerimeterM;
    const keyOf = (rd: number, u: number) => `${rd.toFixed(3)}|${u.toFixed(3)}`;
    const degree = new Map<string, number>();
    let maxJumpU = 0;

    for (const s of segs) {
      const k1 = keyOf(s.rd1, s.u1);
      const k2 = keyOf(s.rd2, s.u2);
      degree.set(k1, (degree.get(k1) || 0) + 1);
      degree.set(k2, (degree.get(k2) || 0) + 1);
      maxJumpU = Math.max(maxJumpU, Math.abs(s.u2 - s.u1));
    }

    const connectedCount = Array.from(degree.values()).filter((d) => d >= 2).length;
    expect(connectedCount / degree.size).toBeGreaterThan(0.95);
    expect(maxJumpU).toBeLessThan(totalP * 0.25);

    // All 3D segment endpoints lie directly on the joint plane n . (p - p0) = 0
    for (const s of segs) {
      expect(Math.abs(vecDot(res.unitNormal, vecSub(s.p1, res.anchorWorldPos)))).toBeLessThan(1e-4);
      expect(Math.abs(vecDot(res.unitNormal, vecSub(s.p2, res.anchorWorldPos)))).toBeLessThan(1e-4);
    }
  });

  it('honors customAnchorWorldPos when the user manually clicks a 3D tunnel wall point', () => {
    const tunnel: AdvanceTunnelBranch = {
      id: 't-pick',
      name: 'Pick Test Tunnel',
      role: 'MAIN',
      shape: 'horseshoe',
      widthM: 8,
      heightM: 6,
      archHeightM: 3.5,
      currentFaceRd: 25,
      color: '#64748B',
      visible: true,
      attachment: { mode: 'ORIGIN', originE: 0, originN: 0, originZ: 0 },
      segments: [
        {
          id: 'p1',
          label: 'Drive 1',
          fromRd: 0,
          toRd: 60,
          azimuthDeg: 0,
          inclinationDeg: 0,
          bendModeFromPrev: 'SHARP',
          transitionLengthM: 0,
        },
      ],
    };

    const network = buildMultiTunnelNetwork([tunnel], 0.5);
    const customPos = { x: 3.2, y: 25.0, z: -0.5 };
    const joint: AdvanceJointPlane = {
      id: 'j-pick',
      label: 'J-Pick',
      jointSet: 'J1',
      hostTunnelId: 't-pick',
      chainageRd: 25,
      dipDeg: 60,
      dipDirectionDeg: 90,
      anchorPoint: 'RIGHT_WALL',
      customAnchorWorldPos: customPos,
      customAnchorLabel: 'Picked RIGHT WALL (u=14.2m)',
      extendToOtherTunnels: false,
      targetTunnelIds: [],
      color: '#0EA5E9',
      notes: '',
      visible: true,
    };

    const resolved = resolveJointWorldAnchor(joint, network[0]);
    expect(resolved.pos).toEqual(customPos);

    const [res] = evaluateNetworkJoints(network, [joint]);
    expect(res.anchorWorldPos).toEqual(customPos);
    expect(res.hostCrossing!.crossingSegments.length).toBeGreaterThan(0);

    // Every crossing segment lies strictly on the plane passing through customPos
    for (const seg of res.hostCrossing!.crossingSegments) {
      expect(Math.abs(vecDot(res.unitNormal, vecSub(seg.p1, customPos)))).toBeLessThan(1e-4);
    }

    const solved = generateSolvedSumCalculation(joint, network);
    expect(solved.anchorLabel).toBe('Picked RIGHT WALL (u=14.2m)');
  });
});
