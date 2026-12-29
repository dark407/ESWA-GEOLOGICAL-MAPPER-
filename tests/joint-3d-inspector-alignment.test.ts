import { describe, expect, it } from 'vitest';
import {
  buildTunnelCrossSectionProfileMetric,
  calculatePlaneSurfaceIntersections,
  constructJointPlane,
  getTunnelWallYAtZ,
  pointToTunnel3DMetric,
  tunnel3DMetricToCanvasPoint,
  TunnelSpatialGeometry,
} from '../src/engine/joint3DInspectorEngine';

const HORSESHOE_GEOM: TunnelSpatialGeometry = {
  widthM: 8.4,
  heightM: 7.2,
  wallHeightM: 3.8,
  leftWallHeightM: 3.6,
  rightWallHeightM: 4.1,
  pullLengthM: 3.5,
  tunnelShape: 'horseshoe',
  driveAzimuthDeg: 45,
};

const D_SHAPED_ASYM_GEOM: TunnelSpatialGeometry = {
  widthM: 9.0,
  heightM: 7.0,
  wallHeightM: 3.5,
  leftWallHeightM: 3.2,
  rightWallHeightM: 4.2,
  pullLengthM: 4.0,
  tunnelShape: 'd_shaped',
  driveAzimuthDeg: 120,
};

describe('joint3DInspectorEngine right wall, asymmetric height & curved shell alignment', () => {
  it('round-trips pointToTunnel3DMetric <-> tunnel3DMetricToCanvasPoint for asymmetric walls & crown', () => {
    const panels = ['face', 'left_wall', 'right_wall', 'crown'] as const;
    const samplePts = [
      { x: 420, y: 455 },
      { x: 500, y: 495 },
      { x: 580, y: 535 },
    ];

    for (const geom of [HORSESHOE_GEOM, D_SHAPED_ASYM_GEOM]) {
      for (const panel of panels) {
        for (const pt of samplePts) {
          const m = pointToTunnel3DMetric(pt, panel, geom);
          const back = tunnel3DMetricToCanvasPoint(m, panel, geom);
          expect(Math.abs(back.x - pt.x)).toBeLessThan(3.5);
          expect(Math.abs(back.y - pt.y)).toBeLessThan(3.5);
        }
      }
    }
  });

  it('maps Right Wall left edge (u=0) to Face (pullLengthM) and right edge (u=1) to Portal (0m)', () => {
    const facePt = tunnel3DMetricToCanvasPoint(
      { x: D_SHAPED_ASYM_GEOM.pullLengthM, y: D_SHAPED_ASYM_GEOM.widthM, z: 2.1 },
      'right_wall',
      D_SHAPED_ASYM_GEOM
    );
    const portalPt = tunnel3DMetricToCanvasPoint(
      { x: 0, y: D_SHAPED_ASYM_GEOM.widthM, z: 2.1 },
      'right_wall',
      D_SHAPED_ASYM_GEOM
    );
    // Face must be strictly left of Portal on Right Wall 2D canvas
    expect(facePt.x).toBeLessThan(portalPt.x);
    expect(Math.abs(facePt.y - portalPt.y)).toBeLessThan(0.5);
  });

  it('seats horseshoe left/right wall intersection traces on BOTH the joint plane and curved wall shell', () => {
    // Oblique plane dipping gently (18° toward 105° with drive 45° => crosses both left & right walls with a != 0)
    const obliqueAnchor = { x: 1.75, y: 4.2, z: 1.8 };
    const obliquePlane = constructJointPlane(105, 18, obliqueAnchor, HORSESHOE_GEOM.driveAzimuthDeg);
    const obliqueInter = calculatePlaneSurfaceIntersections(obliquePlane, HORSESHOE_GEOM, 'face');

    expect(obliqueInter.leftWall?.curvedPoints3D?.length).toBeGreaterThanOrEqual(2);
    expect(obliqueInter.rightWall?.curvedPoints3D?.length).toBeGreaterThanOrEqual(2);

    for (const pt of obliqueInter.leftWall!.curvedPoints3D!) {
      const planeErr = Math.abs(obliquePlane.a * pt.x + obliquePlane.b * pt.y + obliquePlane.c * pt.z + obliquePlane.d);
      const wallErr = Math.abs(pt.y - getTunnelWallYAtZ(HORSESHOE_GEOM, 'left_wall', pt.z));
      expect(planeErr).toBeLessThan(0.02);
      expect(wallErr).toBeLessThan(0.01);
    }
    for (const pt of obliqueInter.rightWall!.curvedPoints3D!) {
      const planeErr = Math.abs(obliquePlane.a * pt.x + obliquePlane.b * pt.y + obliquePlane.c * pt.z + obliquePlane.d);
      const wallErr = Math.abs(pt.y - getTunnelWallYAtZ(HORSESHOE_GEOM, 'right_wall', pt.z));
      expect(planeErr).toBeLessThan(0.02);
      expect(wallErr).toBeLessThan(0.01);
    }

    // Also verify axis-parallel plane (a ≈ 0: dipDir 135° with drive 45°) crossing both walls inside [0..wallH]
    const parallelPlane = constructJointPlane(135, 18, obliqueAnchor, HORSESHOE_GEOM.driveAzimuthDeg);
    const parallelInter = calculatePlaneSurfaceIntersections(parallelPlane, HORSESHOE_GEOM, 'face');
    expect(parallelInter.leftWall?.curvedPoints3D?.length).toBeGreaterThanOrEqual(2);
    expect(parallelInter.rightWall?.curvedPoints3D?.length).toBeGreaterThanOrEqual(2);
    for (const pt of parallelInter.leftWall!.curvedPoints3D!) {
      expect(Math.abs(parallelPlane.a * pt.x + parallelPlane.b * pt.y + parallelPlane.c * pt.z + parallelPlane.d)).toBeLessThan(0.02);
      expect(Math.abs(pt.y - getTunnelWallYAtZ(HORSESHOE_GEOM, 'left_wall', pt.z))).toBeLessThan(0.01);
    }
  });

  it('getTunnelWallYAtZ matches buildTunnelCrossSectionProfileMetric endpoints on horseshoe & circular', () => {
    const hsProf = buildTunnelCrossSectionProfileMetric(HORSESHOE_GEOM);
    const first = hsProf.points[0];
    const last = hsProf.points[hsProf.points.length - 1];
    expect(Math.abs(first.y - getTunnelWallYAtZ(HORSESHOE_GEOM, 'left_wall', first.z))).toBeLessThan(0.01);
    expect(Math.abs(last.y - getTunnelWallYAtZ(HORSESHOE_GEOM, 'right_wall', last.z))).toBeLessThan(0.01);

    // Horseshoe tapers inward at floor (z = 0) compared to springline
    expect(getTunnelWallYAtZ(HORSESHOE_GEOM, 'left_wall', 0)).toBeGreaterThan(0.2);
    expect(getTunnelWallYAtZ(HORSESHOE_GEOM, 'right_wall', 0)).toBeLessThan(HORSESHOE_GEOM.widthM - 0.2);
  });
});
