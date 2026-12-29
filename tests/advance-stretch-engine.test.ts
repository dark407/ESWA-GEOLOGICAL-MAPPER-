import { describe, expect, it } from 'vitest';
import {
  AdvanceJointPlane,
  AdvanceTunnelBranch,
  buildMultiTunnelNetwork,
  computePlaneUpNormal,
  computeUnitTangent,
  evaluateNetworkJoints,
  generateSolvedSumCalculation,
  vecDot,
  vecLen,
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
});
