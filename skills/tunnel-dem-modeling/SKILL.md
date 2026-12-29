---
name: tunnel-dem-modeling
description: Build, calibrate, and verify discontinuum Discrete Element Method (DEM) models for jointed/blocky tunnel rock masses using Yade or LIGGGHTS.
---

# Tunnel DEM Modeling

Use when modeling jointed, blocky, or fractured rock masses around tunnels where discrete block rotation, joint slip, wedge fallout, or rockburst behavior dominates over continuum deformation.

1. **Discontinuity & block/particle representation**:
   - Construct joint networks (DFN) or bonded-particle / polyhedral assemblies from mapped orientation, spacing, persistence, and aperture distributions (via `tunnel-geology-rock-mechanics`).
   - Avoid oversized particles or overly coarse blocks near the excavation perimeter; ensure sufficient blocks/particles across the tunnel span and pillar widths.
2. **Micro-to-macro calibration**:
   - Calibrate contact/bond parameters (normal/shear stiffness $k_n, k_s$, tensile/shear bond strength, friction $\phi_j$, cohesion $c_j$) against laboratory UCS, Brazilian tensile, and triaxial tests before running the tunnel model.
   - Document calibration targets vs achieved macro $E, \nu, \sigma_c, \sigma_t$.
3. **In-situ stress & excavation**:
   - Equilibrate gravity and in-situ stress ($K_0$) under damped quasi-static conditions until the unbalanced force ratio stabilizes (typically $< 10^{-4}\text{--}10^{-5}$).
   - Excavate by removing or progressively softening core blocks/particles; model rockbolts/liners using structural beam/cable elements coupled to blocks.
4. **Numerical stability & timestep**:
   - Enforce $\Delta t < \Delta t_{\text{crit}}$ (Rayleigh / contact-stiffness stability limit) and distinguish quasi-static local damping from dynamic/rockburst runs (low damping).
   - Monitor kinetic energy, unbalanced force ratio, and block detachment volumes over simulation steps.
5. **Toolchain & verification**:
   - Prefer `Yade` (Python-scripted DEM) or `LIGGGHTS` for particle/block simulations, exporting VTK/CSV snapshots for `PyVista` inspection.
   - Verify kinematic failure modes (roof wedge, toppling, squeezing) against stereonet/key-block predictions and field observations.
