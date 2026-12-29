import { describe, expect, it } from 'vitest';
import {
  computePlanarSlidingFos,
  evaluateKinematicWedges,
  type StereonetPlaneProjection,
} from '../src/engine/stereonetAndSupportEngine';

function makePlane(id: string, dipDeg: number, dipDirectionDeg: number): StereonetPlaneProjection {
  return {
    id,
    label: id,
    color: '#2563eb',
    dipDeg,
    dipDirectionDeg,
    strikeDeg: (dipDirectionDeg + 270) % 360,
    polePoint: { x: 0, y: 0 },
    greatCirclePoints: [],
    perimeterContinuitySummary: 'Test plane',
  };
}

describe('CAL-4: Key-block limit-equilibrium Factor of Safety', () => {
  it('gives exact FoS = tan(phi) / tan(psi) for dry planar sliding with c = 0', () => {
    const cases: Array<[number, number]> = [
      [30, 45], // 0.5774 (< 0.75, must NOT be clamped!)
      [25, 60], // 0.2692 (< 0.35, must NOT be clamped!)
      [35, 35], // 1.0000 (critical equilibrium)
      [40, 20], // 2.3048
    ];

    for (const [phiDeg, psiDeg] of cases) {
      const fos = computePlanarSlidingFos({
        weightKn: 120,
        faceAreaM2: 8,
        dipAngleDeg: psiDeg,
        frictionAngleDeg: phiDeg,
        cohesionKpa: 0,
        waterUpliftKn: 0,
      });
      const expected =
        Math.tan((phiDeg * Math.PI) / 180) / Math.tan((psiDeg * Math.PI) / 180);
      expect(fos).not.toBeNull();
      expect(fos as number).toBeCloseTo(expected, 6);
    }
  });

  it('returns null (Not assessed) when block geometry is missing or degenerate', () => {
    expect(
      computePlanarSlidingFos({
        weightKn: 0,
        faceAreaM2: 5,
        dipAngleDeg: 45,
        frictionAngleDeg: 30,
        cohesionKpa: 0,
      })
    ).toBeNull();

    expect(
      computePlanarSlidingFos({
        weightKn: 100,
        faceAreaM2: 5,
        dipAngleDeg: 0,
        frictionAngleDeg: 30,
        cohesionKpa: 0,
      })
    ).toBeNull();
  });

  it('gives FoS = 0 for unsupported crown falling wedges in evaluateKinematicWedges', () => {
    // 60/060 x 60/120 -> plunge = 56.3 deg >= 55 deg -> CROWN_FALLING_KEYBLOCK
    const wedges = evaluateKinematicWedges(
      [makePlane('J1', 60, 60), makePlane('J2', 60, 120)],
      0,
      30
    );
    expect(wedges).toHaveLength(1);
    expect(wedges[0].kinematicMode).toBe('CROWN_FALLING_KEYBLOCK');
    expect(wedges[0].factorOfSafetyEstimate).toBe(0);
  });

  it('gives exact tan(phi) / tan(plunge) without 1.25x boost or 0.75 floor for sliding wedges', () => {
    // 50/060 x 50/120 -> plunge = 45.8 deg (> phi = 30 deg, < 55 deg)
    const wedges = evaluateKinematicWedges(
      [makePlane('J1', 50, 60), makePlane('J2', 50, 120)],
      0,
      30
    );
    expect(wedges).toHaveLength(1);
    expect(wedges[0].kinematicMode).toBe('WALL_SLIDING_WEDGE');
    const expected =
      Math.tan((30 * Math.PI) / 180) / Math.tan((wedges[0].plungeDeg * Math.PI) / 180);
    expect(wedges[0].factorOfSafetyEstimate).toBeCloseTo(expected, 2);
    expect(wedges[0].factorOfSafetyEstimate).toBeLessThan(0.75);
  });
});
