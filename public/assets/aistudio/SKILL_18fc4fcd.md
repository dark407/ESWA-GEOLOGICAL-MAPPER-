---
name: tunnel-geology-rock-mechanics
description: Characterize tunnel rock masses, derive Hoek-Brown and Mohr-Coulomb parameters, classify ground (RMR, Q, GSI), and analyze discontinuities and support demand.
---

# Tunnel Geology & Rock Mechanics

Use when interpreting tunnel alignment geology, borehole/face logs, rock mass classifications, or deriving constitutive inputs for FEM/DEM models.

1. **Validate inputs first**: Apply `geology-data-validation` to verify CRS, chainage/stationing, elevation datum, depth units, and dip/dip-direction conventions (`dip/dip-dir` vs `strike/dip` right-hand rule).
2. **Rock mass classification**:
   - Record raw field inputs alongside computed indices (**RMR89**, **Q-system**, **GSI**) so ratings are auditable.
   - Flag groundwater, fault gouge, swelling/squeezing potential, and stress-reduction factor (SRF) assumptions explicitly.
3. **Constitutive parameter derivation**:
   - Derive Generalized Hoek-Brown parameters ($m_b, s, a$) from intact $\sigma_{ci}$, $m_i$, GSI, and disturbance factor $D$ (distinguish blast-damaged zone $D > 0$ from undisturbed rock $D = 0$).
   - Estimate rock mass modulus $E_{rm}$ (e.g., Hoek & Diederichs 2006) and uniaxial rock mass strength $\sigma_{cm}$.
   - When fitting equivalent Mohr-Coulomb $(c, \phi)$, compute over the tunnel-relevant confining stress range $\sigma_{3,\max}$ rather than arbitrary high stresses.
4. **Discontinuity & kinematic checks**:
   - Group joint sets by orientation, spacing, persistence, roughness ($J_r$), and alteration ($J_a$).
   - Check favorable vs unfavorable tunnel drive orientation relative to major joint sets and fault zones, and screen for key-block/wedge formation at crown and sidewalls.
5. **Solver routing**:
   - Route massive, soil-like, or heavily fractured homogeneous ground to **FEM** (`tunnel-fem-modeling`).
   - Route blocky, jointed, fault-brecciated, or rockburst/wedge-dominated ground to **DEM** (`tunnel-dem-modeling`).
   - Cross-check numerical outputs against analytical Ground Reaction Curves (GRC) / convergence-confinement estimates before finalizing support recommendations.
