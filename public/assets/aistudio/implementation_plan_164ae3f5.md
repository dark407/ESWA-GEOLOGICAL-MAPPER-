# Implementation Plan: Dual-Window Joint & Dip Surface 3D/2D Tracer Workspace

## Summary
When **Joint Trace** or **Dip Surface** mapping is active in the Field Canvas stage, the workspace transitions automatically into a focused **two-window 50/50 split view** pairing an embedded **3D Inspector & Unrolled 2D Strip Log** on the left with the **Tracer Canvas & Compact Compass** on the right. Switching to any other mapping tool automatically restores the standard workspace layout.

---

## Critical User Decisions & Scope

- **Automatic Split Trigger & Auto-Restore**: Entering **Joint Trace** or **Dip Surface** opens the two-window split immediately; selecting Lithology, Vein/Foliation, Geological Features, Water, or Eraser restores the standard layout without extra clicks.
- **No Audit & Parameters Sidebar**: In this dual-window mode, the 3D Inspector omits the Audit & Parameters side panel completely so 100% of the left half is dedicated to 3D inspection, unrolled 2D verification, and cut controls.
- **Exact Strip-Log Unrolled Geometry**: The lower half of the left inspector renders the exact Strip Log unfolded shape (Left Wall, Crown, Right Wall row above the Excavation Face profile, or Quadrant Strip for vertical shafts) rather than uniform placeholder boxes.
- **Portion Cut Filtering & Explicit `OK` Reflection**: Intersected portions (Face, Left Wall, Crown, Right Wall) can be toggled ON/OFF in the inspector bottom bar; clicking **OK** applies and updates projected cuts across only the enabled portions on both the Tracer Canvas and Unrolled 2D Strip Log.

---

## 1. Overview & Core Concept

Geologists tracing discontinuities or planar facets on rock faces need immediate visual confirmation of how a single 2D trace or dip patch extends in 3D rock space and curves across neighboring tunnel surfaces—without covering the canvas in modal overlays or heavy audit forms.

- **Left Window (50% Width — 3D & Developed 2D Inspector)**:
  - **Top Half**: Interactive Three.js 3D tunnel envelope and cutting plane/surface mesh.
  - **Bottom-Mid Half**: Synchronized Unrolled 2D Strip Log showing both the directly traced element and the mathematically intersected curve across tunnel walls, curved crown arch, and excavation face.
  - **Bottom Control Dock**: Plane mode selector (**Traced Plane**, **Clipped Plane**, **Full Plane**), per-portion intersection toggles (**Face**, **Left Wall**, **Crown**, **Right Wall**), and **OK** action to commit and reflect enabled cuts.
- **Right Window (50% Width — Tracer & Orientation Station)**:
  - Compact top tool bar (including quick tool switcher to exit/auto-restore, Pencil/Brush/Spline/Polyline modes, trace width, and Joint Set selector).
  - Primary interactive 2D Tracer Canvas for sketching traces or painting dip surfaces and selecting existing items.
  - Integrated compact **Compass & Inclinometer** deck positioned neatly inside the right half for manual Dip Direction and Dip Amount entry without occluding the active drawing face.

---

## 2. User Experience & Visual Design

### Layout Architecture (50/50 Split Mode)

```
+---------------------------------------+---------------------------------------+
| LEFT HALF: 3D JOINT & DIP INSPECTOR   | RIGHT HALF: TRACER & COMPASS STATION  |
|---------------------------------------|---------------------------------------|
| Compact Header: Target ID · Set · Dip | Tool Bar: Tools · Draw Mode · Size    |
|---------------------------------------|---------------------------------------|
|                                       |                                       |
|       TOP: 3D TUNNEL VIEWPORT         |                                       |
|   (Interactive Orbit, 3D Cutting      |       MAIN: TRACER CANVAS             |
|    Plane / Tilted Dip Patch &         |   (Trace Joint / Paint Dip Surface,   |
|    Tunnel Perimeter Intersections)    |    Live Preview of Enabled Cuts)      |
|                                       |                                       |
|---------------------------------------|                                       |
|                                       |                                       |
|   MID-BOTTOM: UNROLLED 2D STRIP LOG   |---------------------------------------|
|   +--------+-----------+---------+    | COMPACT COMPASS & INCLINOMETER DECK   |
|   | LEFT   |   CROWN   |  RIGHT  |    | [Compass Dial] [Dip Dir] [Dip Angle]  |
|   | WALL   |  (Curved) |  WALL   |    | [Heading / Collar Flip] [Undo/Cancel] |
|   +--------+-----------+---------+    +---------------------------------------+
|            |   FACE    |                                                      |
|            +-----------+                                                      |
|-------------------------------------------------------------------------------|
| BOTTOM BAR: [Traced] [Clipped] [Full Plane] | Cuts: [Face ✓][LW ✓][Cr ✓][RW] [OK] |
+-------------------------------------------------------------------------------+
```

### Visual Discipline & Ergonomics
- **Clean Dark Engineering Surface**: High-contrast dark slate backgrounds with crisp structural cyan for primary observed traces, warm amber for active 3D cutting planes and dip vectors, and distinct set colors with monospace tabular numerals (`tabular-nums`).
- **Single-Line Controls**: All mode switches (`Traced`, `Clipped`, `Full Plane`), portion toggles, and action buttons stay on crisp non-wrapping rows with clean typographic separators (`·`) instead of cluttered badges.
- **Unified Workflow for Joints & Dip Surfaces**:
  - **Joint Trace (`3_joint_trace`)**: Sketch a trace on any panel -> dial Dip Direction & Dip Amount manually on the right-side Compass -> inspect the 3D plane and curved unrolled trace in the left window -> toggle **Traced / Clipped / Full Plane** and enable/disable intersected portions -> press **OK** to reflect cuts onto enabled panels.
  - **Dip Surface (`4_dip_surface`)**: Paint/outline a dip facet on any panel -> dial orientation manually -> inspect the tilted 3D facet (in `Traced` mode) or extended/clipped geological plane intersecting neighboring walls/crown/face (in `Clipped` / `Full Plane` modes) -> toggle intersected portions ON/OFF -> press **OK** to reflect cuts identically onto enabled panels.
- **Responsive Stacking on Narrow Viewports**: On small screens where horizontal 50/50 width becomes cramped, the two windows preserve proportional split parity cleanly or adapt vertically while keeping both Inspector and Tracer accessible without modal lockouts.

---

## 3. Key Product Decisions & Trade-Offs

1. **Embedded Inspector vs. Floating Modal**:
   - *Decision*: Render the 3D Inspector inline inside the left half during Joint/Dip mapping while retaining standalone modal capability only when explicitly opened outside those two tools (such as stage-level joint grouping review).
   - *Why*: Eliminates repeated modal opening/closing after every traced fracture while keeping live visual feedback simultaneous with drawing.
2. **Arc-Length Parameterized Curved Cuts vs. Linear Endpoints**:
   - *Decision*: Compute 3D plane intersections strictly where the plane equation equals zero across densely sampled arch segments, and parameterize transverse crown coordinates by **true unrolled surface arc length** rather than flat horizontal chord width.
   - *Why*: On curved horseshoe, D-shaped, circular, or custom tunnel arches, a planar discontinuity forms a smooth curved arc across the unrolled crown and connects seamlessly across springline seams into the walls. Prior linear chords and unclamped sampling caused straight-line distortions and edge streaks.
3. **Explicit `OK` Reflection vs. Forced Auto-Creation**:
   - *Decision*: Live previews of the active cut (respecting ON/OFF portion toggles) update immediately inside the 3D viewport and the Unrolled 2D Strip Log; clicking **OK** commits/updates the persisted projected cuts onto the Tracer Canvas and Round Strip Log for all enabled portions (and removes/omits cuts on portions toggled OFF).
   - *Why*: Lets geologists test orientation changes and turn off spurious or obscured wall continuations before committing geometry to the mapping record.

---

## 4. Technical Architecture & Data Strategy

### Data Flow & State Synchronization

```
Right Half (Tracer + Compass)              Left Half (Embedded 3D + Strip Log)
=============================              ====================================
[Draw Joint / Paint Dip Surface]  ------>  [Active Discontinuity State]
[Manual Dip Dir & Dip Angle]               |
                                           v
                                  [3D Plane / Facet Solver]
                                    |-- Traced Mode: finite trace / facet
                                    |-- Clipped Mode: tunnel-bounded polygon
                                    '-- Full Plane Mode: extended plane
                                           |
                                           v
                                  [Exact Curved Perimeter Solver]
                                    |-- Samples tunnel cross-section curve
                                    |-- Solves plane=0 root crossings only
                                    '-- Parameterizes arch by arc length (s/S)
                                           |
        [OK Click: Reflect]  <-------------+-------------> [Portion Toggles]
        Writes/updates linked                               Face / LW / Crown / RW
        traces/cuts on enabled                              ON/OFF masks live preview
        panels only (omits OFF)                             in 3D & Strip Log 2D
```

### Core Engineering Mechanisms
- **Exact Curved Intersection Solver**:
  - Replace non-root-checked sweep sampling on the tunnel crown/haunches with strict root-crossing detection along each cross-section arch segment across longitudinal advance steps.
  - Convert `(x_drive, y_transverse, z_elev)` intersection points along the curved roof into normalized **unrolled arc length** $u = s(y, z) / S_{\text{arch}} \in [0, 1]$ so the 2D unrolled Strip Log crown curve traces exact geometry across any arch radius or custom cross-section profile, meeting Left Wall and Right Wall cuts cleanly at the springlines.
- **Dip Surface Plane Projection Parity**:
  - Derive a consistent 3D plane equation from any Dip Surface centroid/footprint plus manual Dip Direction & Dip Amount so **Clipped** and **Full Plane** display modes, **Portion Cut Toggles**, Unrolled 2D curved traces, and **OK** panel reflection operate identically for both Dip Surfaces and Joint Traces.
- **Workspace Split Controller**:
  - Controlled reactively by `(stage === 'field_canvas' && (activeTool === '3_joint_trace' || activeTool === '4_dip_surface'))`.
  - Automatically unmounts standard outer dock/parameter drawers in split mode and restores the exact prior standard multi-pane layout whenever any other tool or stage is chosen.
- **Portion Cut Mask & Persistence**:
  - Store enabled portion flags (`enabledCutPanels`: `face`, `left_wall`, `crown`, `right_wall`, plus shaft fourth quadrant when applicable) per inspected joint or dip surface.
  - Turning a portion OFF immediately suppresses its intersection trace in both the 3D scene and the Inspector's Unrolled 2D Strip Log; pressing **OK** synchronizes linked projected cuts on the round record so enabled portions display curved/projected cuts on the Tracer Canvas and report Strip Log while disabled portions remain clear.
- **WebGL Lifecycle & Performance**:
  - Embedded 3D viewport uses an isolated canvas container with stable resize observation, on-demand render coalescing, explicit GPU geometry/material disposal on geometry updates, and zero CSS `backdrop-filter` over the WebGL layer.
