import { describe, expect, it } from 'vitest';
import { calculateHoekGsi } from '../src/engine/rockMassClassificationEngine';
import type { GsiParameters } from '../src/types/tunnel';

function makeGsiParams(overrides: Partial<GsiParameters> = {}): GsiParameters {
  return {
    structureCategory: 'VERY_BLOCKY',
    structureRating: 50,
    surfaceConditionCategory: 'FAIR',
    surfaceConditionRating: 50,
    disturbanceFactorD: 0,
    intactUcsMPa: 75,
    miHoekBrownConstant: 15,
    paramStatus: {
      structure: 'USER_CONFIRMED',
      surfaceCondition: 'USER_CONFIRMED',
      intactUcs: 'USER_CONFIRMED',
    },
    userConfirmed: true,
    ...overrides,
  };
}

describe('CAL-2: Hoek et al. (2002) GSI rock mass deformation modulus Em', () => {
  it('computes Em = 8.66 +/- 0.01 GPa for GSI = 50, sigma_ci = 75 MPa, D = 0', () => {
    const result = calculateHoekGsi(makeGsiParams());

    expect(result.isComplete).toBe(true);
    expect(result.gsiValue).toBe(50);
    expect(result.deformationModulusGPa).not.toBeNull();
    expect(Math.abs((result.deformationModulusGPa as number) - 8.66)).toBeLessThanOrEqual(0.01);
  });

  it('caps sigma_ci at 100 MPa and applies disturbance factor (1 - D/2)', () => {
    // GSI = 50, sigma_ci = 150 (capped at 100 -> sqrt(1) = 1), D = 0.5 -> 0.75 * 1 * 10 = 7.50 GPa
    const result = calculateHoekGsi(
      makeGsiParams({
        intactUcsMPa: 150,
        disturbanceFactorD: 0.5,
      })
    );

    expect(result.deformationModulusGPa).not.toBeNull();
    expect(Math.abs((result.deformationModulusGPa as number) - 7.5)).toBeLessThanOrEqual(0.01);
  });
});
