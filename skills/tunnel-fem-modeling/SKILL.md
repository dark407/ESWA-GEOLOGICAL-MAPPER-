---
name: tunnel-fem-modeling
description: Build, run, and verify continuum Finite Element Method (FEM) models for tunnels using Gmsh, CalculiX, FEniCSx, and PyVista.
---

# Tunnel FEM Modeling

Use when modeling tunnel excavation, ground-support interaction, seepage, or plastic yielding as a continuum (soft ground, weathered/massive rock, TBM/NATM/SEM).

1. **Domain & mesh design**:
   - Place far-field boundaries at least $5\text{--}8 \times D$ (tunnel diameter) from the excavation centerline to prevent artificial boundary clamping; justify any symmetry plane (e.g., vertical centerline when geology and $K_0$ loading are symmetric).
   - Refine mesh around the crown, springlines, invert, and support interface; verify element quality (Jacobian, aspect ratio) in `Gmsh` before solving.
2. **Initial stress & equilibrium check**:
   - Initialize in-situ vertical stress $\sigma_v = \gamma H$, horizontal stress $\sigma_h = K_0 \sigma_v$, and pore pressure $u_0$.
   - Run a **geostatic / equilibrium step** before excavation and confirm near-zero spurious displacements.
3. **Sequential excavation & support**:
   - Model 2D stress-relief (convergence-confinement / $\lambda$-factor) or 3D staged advance explicitly; never install full-stiffness lining before initial ground relaxation unless modeling a pre-installed/jacked pipe.
   - Represent shotcrete, steel sets, and rockbolts with appropriate structural/truss/shell elements or equivalent composite zones, tracking axial force $N$, bending moment $M$, and shear $V$.
4. **Toolchain**:
   - Use `calculix_gmsh_run_fea` (from `cad_cad`) for CalculiX + Gmsh structural/geomechanical runs, or `FEniCSx` + `Gmsh` + `meshio` for custom coupled hydro-mechanical / elasto-plastic PDEs.
   - Post-process stress, displacement, and plastic strain fields with `PyVista` / VTK.
5. **Verification**:
   - Run a mesh-refinement check on peak crown settlement and plastic-zone radius.
   - Sanity-check elastic displacements against analytical Kirsch / Carranza-Torres solutions before trusting non-linear runs.
