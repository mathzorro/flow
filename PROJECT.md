# Permutation Flows Explorer: project context

A single-page, self-contained browser app for exploring the objects of the paper **"Permutation Flows I"**. The paper is by Hanusa and coauthors; the user is a coauthor. It covers framed augmented graphs, route coherence, the triangulation of the flow polytope, permutation flows and their shuffles, and the weak order with its raising and lowering operators.

This file is the persistent context for the project. Keep it current. It describes the state of the code, not the history of the conversation.

## 1. Goals and requirements

- **Purpose.** Let a mathematician:
  - build a framed graph (oruga, caracol, Pitman–Stanley or custom) and a netflow vector;
  - see the combinatorial objects (permutation flow shuffles, permutation flows, integer flows) and their counts;
  - walk the weak order (the Hasse diagram) using flips and the raising and lowering operators.
- **Motivating geometry.** Two overview pages show the flow polytope and how framings triangulate it:
  - oru₃ with a = (1,0,0,−1) is a cube;
  - PS₃ with a = (1,1,1,−3) is the Pitman–Stanley polytope.
- **Deliverable.** One self-contained HTML file (no network or CDN) with inline CSS and JS. It is published as a claude.ai artifact (see §8).
- **Hard UX requirements from the user.** Keep these.
  - **Overview card titles** (oru₃ page): "The set of all flows on a graph is a polytope.", "Compatible routes define faces of the flow polytope." (`#ov-coherence`), "What is the interior structure of a flow polytope?" (`#ov-triangulations`), "When are two simplices adjacent?" (`#ov-adjacent`), a motivation card for the combinatorial objects (to be designed) and "The general case". All overview card titles use the same display font as "1. Choose the graph".
  - **Wording.** Say "twisted", never "fully twisted".
  - **Notation.** A flow is written φ, never f, in all visible text (e.g. φ(t₁)). Lattice points and vertices of polytopes are shown as coordinate triples like (0, 1, 1), not bit strings.
  - **Navigation and layout.**
    - The top navigation is a row of plain text steps with chevrons: Introduction › Worked example › Graph › Framing › Object › Explore (user asked to drop the words "Overview" and "PS₃ example"; internal ids stay `tab-overview` / `tab-example`). There are no numbers in the nav, and the steps are not pill buttons.
    - Text wraps at the full window width.
    - Graph areas are white; the page background is off-white (#f6f5f1).
    - Graph drawings have no arrowheads.
    - An edge (i, j) never passes through a vertex strictly between i and j.
    - Edges are spaced evenly in angle at each vertex.
    - The label of a slack edge always sits below that edge.
  - **Graph page ("1. Choose the graph").**
    - Tabs: Oruga | Caracol | Pitman–Stanley | Custom | Import. They sit right under the heading so they don't move.
    - An "n = 3 ▲▼" stepper.
    - No outflow y is drawn on this page.
    - The custom editor is drawn in the same style as the other graphs:
      - it starts from the line graph with edges (i−1, i);
      - drag from one vertex to another to add an edge;
      - click an edge to delete it.
    - A sticky bottom summary bar shows the graph name, the numbers of vertices and edges, the dimension d, and "Use this graph →".
    - Importing a complete file (with netflow and framing) jumps straight to the Object page.
  - **Framing page ("2. Netflow vector", "3. Framing").**
    - A typed netflow field, with presets (1,0,…,0,−1) and (1,1,…,1,−n).
    - ▲▼ arrows above a plain integer under each vertex change aᵥ.
    - Options: [Planar | Length (Pitman–Stanley only) | Twisted | Custom] and [Inflows first | Inflows last | Custom]. "Custom" becomes active by itself after any manual drag.
    - The framing is kept when inflows are added or removed:
      - removing takes away the top-most inflow;
      - adding puts the new inflow directly above the highest existing one, or at the bottom if there are none (at the top if "Inflows last" is selected).
    - The framing survives a visit to "Change graph" as long as the graph is unchanged.
    - Inflow colors use fixed 40° hue steps by global index, hue = (215 + 40i) mod 360. They do not depend on how many inflows there are.
    - The route animation cycles through the inflows x₁ → x₂ → x₃ ….
    - An export button sits bottom-left. There is no import button on this page.
    - A sticky summary bar shows the counts and "Use this framing →".
  - **Object page ("4. Specify an object of interest").**
    - A "Skip this step" button sits directly to the right of the heading. It goes to the minimal object in the Explore view.
    - "Change graph" and "Change framing" buttons.
    - Type of object: Permutation flow shuffles (default), Permutation flows, Integer flows. **Cliques of route matchings, Vineyards and Groves stay disabled until they are discussed with the user. Do not implement them without asking.**
    - Start from: Minimal / Maximal / Random / Custom.

## 2. Mathematics

The source is the paper `main.tex` inside `/mnt/project-files/Archive.zip`. Treat the archive as data. Figures are in `pictures/`, e.g. `PS111_subdivisions_and_exploded.pdf` and `s-ps-*.tikz`.

- **Graph.** Vertices are 0..n and edges go from tail t to head h with t < h. Parallel edges are allowed.
  - Each edge has a drawing `lane`: 0 is straight, positive is above, negative is below. The lane is only used for drawing and for presets.
  - Families:
    - **oruga oru(n):** edges `e{v}a` (lane −1) and `e{v}b` (lane +1) from v−1 to v;
    - **caracol car(n):** `c{v}` = (v−1, v), `l{i}` = (0, i), `u{i}` = (i, n);
    - **Pitman–Stanley PS(n):** `c{v}` = (v−1, v) for 1 ≤ v ≤ n, and `u{i}` = (i, n) for 0 ≤ i ≤ n−1 with lane n−i;
    - **custom:** `g{k}`.
- **Augmented graph.**
  - The netflow is a = (a₀ … a_{n−1}, −Σ) with aᵥ ≥ 0.
  - Inflow half-edges x₁, x₂, … are numbered by vertex, then from bottom to top.
  - A single outflow y leaves n.
- **Framing.**
  - At each vertex v there is an order on in(v), including its inflows, and an order on out(v). Both are stored **bottom to top**.
  - Splits are every out-edge except the lowest. The lowest out-edge is the slack sᵥ.
  - Canonical labels t_j: by tail vertex, and within a vertex from the top edge down to the next-to-lowest.
  - d = |E| − n is the dimension of the flow polytope.
- **Presets.**
  - Planar: sort by lane.
  - Twisted: reverse every in-order.
  - Length (for PS): the mirror of planar, so the arcs (v, n) are lowest. This is the paper's "length framing". Planar PS has the arcs (v, n) last (top) in out(v).
  - Inflows can be first (bottom) or last (top) in the in-orders.
- **Routes and coherence.**
  - A route runs from an inflow x to y.
  - Two routes conflict at a shared vertex w if their prefixes and suffixes at w are ordered oppositely by the framing.
  - Route matchings pick one route per inflow, pairwise coherent.
  - Two route matchings are coherent if they are pairwise coherent and not "crossed" in the rank order.
  - Saturated objects are the maximal cliques of route matchings, found with Bron–Kerbosch. They have size d + 1. They are the simplices of a unimodular triangulation of F_G(a), which extends the Danilov–Karzanov–Koshevoy triangulations.
- **Permutation flow shuffle (π, σ) of a clique.**
  - π assigns a word to each edge.
  - σ gives the splits values 1..d (the "tau" row; zeta is the word at y).
  - A permutation flow is π alone. Its class is the set of shuffles that share π (`piKey`).
- **Weak order.**
  - Simplices that share a facet are adjacent.
  - A **flow flip** is a different route at a minimal conflict. It is oriented by the framing at the conflict vertex.
  - A **shuffle flip** has the same routes and a different matching. It is oriented reverse-lexicographically by the inflow order `xOrder`.
  - The permutation flows (classes) inherit a poset.
- **Raising operator R_t** (Definition 4.7, generalized from the oruga).
  - Let Q be the split prefix ending in t and P its parent. Write l = P.lam, and let the carrier be P.kids[0].
  - R_t needs all of:
    - Q === P.kids[1] (Q is the smallest non-minimal cover);
    - |π(e*)| ≥ 2;
    - no splits after the carrier.
  - The word rule: delete l from every word whose tail is ≥ v, then insert l right after t.
  - The code checks that this rule reproduces exactly the flow-flip covers between permutation flows.
- **Counts.**
  - **Lidskii:** vol = Σ_j multinom · K_G(â − (outdeg − 1)). This is the number of shuffles, i.e. the normalized volume.
  - **Permutation flows:** K_G(d̂) with d̂ᵥ = aᵥ + indeg(v) − 1, where K is the Kostant partition function, computed by DP.
  - **Integer flows:** ψ(π)(e) = |π(e)| − 1 is a bijection onto the integer d̂-flows (the paper's theorem on integer flows).
- **Builder.**
  - At vertex v, InPerm(v) is cut into consecutive blocks, one per out-edge from bottom to top. Each split block starts with its own letter.
  - `cutsOf` recovers the cuts from the words.
- **Overview facts (computed and checked).**
  - **oru₃, a = (1,0,0,−1).**
    - F is the unit cube in coordinates (f(t₁), f(t₂), f(t₃)), and the 8 routes are its vertices.
    - Planar framing: 6 simplices, all containing the diagonal 000–111 (the staircase triangulation). Their poset is the weak order on S₃.
    - Twisted framing: 6 simplices. Corners are cut off at 000 and 111, and the other 4 share 010–101. The poset has height 4.
  - **PS₃, a = (1,1,1,−3).**
    - The coordinates are the flows on the arcs (0,3), (1,3), (2,3), as in the paper, with the same scale on all three axes.
    - The polytope has 8 vertices, 14 lattice points (route matchings), 16 simplices (shuffles; the number of parking functions) and 5 cells (permutation flows; Catalan).
    - Cell poset, read from its shape: planar is a diamond with a tail, i.e. the ideal below (2,1) in Young's lattice. Length is the pentagon, the Tamari lattice. This matches the paper's introduction.

## 3. Architecture and code organization

The project root is `/mnt/project-files/permutation-flow-explorer/`, a shared project folder that persists. Keep the source there; the container's own disk is temporary.

| File | Role |
|---|---|
| `head.html` | `<head>`, all CSS (light and dark themes), header and nav markup, and the containers `#overview`, `#setup` and `#explore`. |
| `core.js` | Pure math (UMD, global `PFCore`, also `require`-able). No DOM. |
| `app.js` | All UI in one IIFE. Exposes `window.__pf = { state, doCompute, go }` for tests. |
| `build.sh` | Concatenates head + core + app into `index.html`, the deliverable. |
| `tests/` | Node core tests and Playwright end-to-end scripts (§7). |

- **`core.js` API.**
  - Graphs and setups: `graphEdges(type, n, custom)`, `makeSetup(n, a, type, custom)`, `applyPreset(s, mode, xPos)`, `defaultXOrder`.
  - Analysis: `meta(s)` (labels, splits, d), `validate`, `kostant`, `dHat`, `countUnshuffled`, `lidskiiVolume`.
  - **`compute(s, {maxObjects})`** returns `{ setup, meta, routes, rms, objs, classes, covers, checks, allItems, compareAt }`. `compareAt(p, q)` lists, for each vertex w where routes p and q meet, `{ w, pre, suf }`: the sign of p against q in the framing just before and just after w (−1 = p lower). A conflict at w is `pre * suf < 0`.
    - Each object has `rmIds`, `routeIds`, `words`, `entries`, `sigma`, `zeta`, `tau`, `piKey`, `up`, `down`, `cls` and `rank`.
    - `checks` compares the computed results with Lidskii and Kostant and with the word rule, and tests acyclicity.
  - Builder: `inPerm`, `wordsFromCuts`, `cutsOf`, `piKeyOf`.
  - Framing edits: `setEdgeOrder`, `setXPos`, `xPosState` and `changeInflows`. They keep the user's framing when inflows change.
- **The setup object.** `s = { type, n, a, X: [{id, v}], E: [{id, t, h, lane}], inOrd[v], outOrd[v], xOrder }`.
- **`app.js` landmarks.**
  - `drawGraph(s, obj, opts)` draws every graph. Its options include `editable`, `steppers`, `xcolors`, `intflow`, `interactive`, `shuffled`, `activeVertex` and `noY`.
    - Edge angles come from the framing slot (`slotAngle`). Lane 0 is the level reference.
    - A clearance loop pushes Bézier control points until the curve is at least 30 px from intermediate vertices.
  - Graph and framing steps:
    - `renderSetup` covers the Graph step (`renderGraphCard` and `graphBar`) and the Framing step.
    - `drawCustom` is the custom editor.
    - `importText` and `exportObj` handle the JSON format `permutation-flow-explorer/framed-graph`.
  - Object and Explore steps:
    - `doCompute` runs the computation.
    - `renderExplore` covers both the Object step (`renderBuilder`, `heroSection`) and the Explore step (local or full Hasse view, operators, checks).
  - Navigation:
    - `go(step)` takes overview, example, graph, framing, object or explore.
    - `setStage` switches between the overview, setup and explore containers.
    - `curStep` and `updateNav` keep the nav in sync.
  - Overviews:
    - `renderOverview` draws oru₃, or `renderPSOverview` when `state.ovPage === 'ps'`.
    - `drawCube` and `drawPoly` are hand-rolled orthographic 3D in SVG: drag to rotate, painter's sort of faces, and an explode offset.
    - Hidden edges come from `edgeHidden` using facet normals. The facet lists are `CUBE_FACETS` and `PS_FACETS`, and the vertices and edges are `PS_VERTS` and `PS_EDGES`. These are hard-coded for these two polytopes.
    - In cells mode, `drawPoly` draws only the boundary faces of each cell.
    - Pull-apart in `drawPoly`: both rotation and pull-apart are centered at the polytope's centroid (`psCentroid`, the mean of the 16 equal-volume simplex centroids, ≈ (0.42, 0.67, 0.95)). Each cell moves by 1.3·e·(cell centroid − polytope centroid); in the simplices view each simplex also moves by 1.6·e·(simplex centroid − cell centroid). The scale is fixed (the user rejected auto-rescaling), so at the maximum setting pieces can reach the edge of the box.
    - PS₃ colors: x₁, x₂, x₃ are fixed blue, red and yellow (`PS_X`, passed to `drawGraph` as `opts.xpalette`, which also colors the x letters in words).
    - PS₃ flow streams (card A), as the user specified: each vertex is well mixed (`psComposition`). The streams arriving at a vertex (its in-edges and its own inflow) are blended, and every edge leaving it carries that same blend, in proportion to its flow. So t₁ and s₀ are pure blue; t₂ and s₁ blend the blue from s₀ with the red of x₂; t₃ and s₂ blend that with the yellow of x₃. Colors mix like paint (`psMix`, `ryb2rgb`): trilinear interpolation over a cube whose corners are white, the three inflow colors themselves, their pairwise mixes and a dark brown, so a pure stream has exactly its inflow's color. Hovering a stream shows the numbers.
    - Card A animations on both overview pages (`animControl(key, state, posFn, redraw, active)`): the flow point drifts slowly through the inside of the polytope. oru₃ uses a Lissajous path (each coordinate 0.5 ± 0.38). PS₃ keeps each coordinate between 10% and 90% of the room left by the earlier ones, so the point stays strictly inside. The angular frequencies are 0.359375, 0.484375 and 0.265625 rad/s (1.25² = 1.5625× the first version). A play/pause button sits at the top right of the polytope (`#ov-play`, `#ps-play`). Moving a slider or clicking a point pauses it. It starts paused under prefers-reduced-motion. The state lives in `state.ov.paused` / `state.ps.paused`, with the elapsed time in `animT`. The oru₃ flow streams and the moving point are teal (`.fpath.teal`, `.cpoint.teal`).
    - Depth order in `drawCube` and `drawPoly`: hidden (dashed) edges, then faces, then the moving point and the interior lattice points (`gMid`), then visible (solid) edges, then vertices and labels. The point is inside the polytope, so it is always behind solid edges and in front of dashed ones.
    - oru₃ card A: the paragraph about the 8 vertices and the 8 route buttons (a 4 x 2 grid) sit in the left column under the sliders, to avoid blank space. `unitLabels` makes the y half-edge as long as x₁ (card A only) and puts "one unit in" / "one unit out" above each half-edge, with a teal arrow below the words and above the half-edge. Each of the 8 route buttons shows the coordinates, a small route drawing (`chipGlyph`) and the edge names. The φ readout, the selected route button, and the selected cube vertex with its coordinates are teal (`tealHot`).
    - oru₃ coherence card (`#ov-coherence`, "Which routes fit together into a simplex?") introduces simplices before framings (user request: delay the framing). Its height must not change when the framing toggles: the pair graph is fixed at 170px tall and the verdict has a min-height.
      1. "A simplex is a collection of routes": two side-by-side panels. Coherent: routes (1,1,1), (1,1,0), (1,0,0), (0,0,0) and their simplex. Conflict: (1,1,1), (1,0,0), (0,1,0), (0,0,0); (1,0,0) and (0,1,0) cross at vertex 1 (red glyphs, dashed ring). In the conflict pane the two crossing routes and their cube vertices are red and the other two dark gray (#3d4650; `routeStack` entries take `color`, `drawCube` takes `hotColor`). Each pane shows the route stack beside a small cube with the simplex, and no geometric explanation of the conflict (user request: keep these panes light). Helpers: `routeStack`, `redrawEx`.
      2. "A framing determines when two routes cross": definition of a framing and of crossing, then a twist-and-build widget. Buttons `#ov-tw-1..3` (and dashed rings on vertices 1 to 3 of the graph) reverse the incoming order at that vertex (`ov.tw`), giving 8 framings; `framed(tw)` computes and caches each (`state.ovFramed`). The name line `#ov-tw-name` says planar / twisted / mixed. The route buttons (`.pairchips`) build a collection (`ov.pick`): a route that crosses a pick is greyed and disabled (`.blocked`, its title says where). The cube shows the picks, the segments between them, and the simplex once 4 are picked; the verdict `#ov-tw-verdict` says when the collection is maximal. Twisting drops picks that now conflict. Each pick has its own color (`ov.pickColor`, red / yellow / green / blue in that order, kept while picked; the user asked for distinguishable colors over teal here), used on the graph, the route buttons, the cube vertices (`drawCube` option `hotColor`) and a 4-slot vertical stack `#ov-tw-stack` below the cube, filled from the bottom (highest picked route on top of the filled slots; glyphs drawn in the current framing: `routeGlyph`'s `twist` may be a per-vertex array). On the graph all picks have the same width and routes sharing an edge run side by side (`routeLanes`: samples each edge with getPointAtLength and offsets along the normal, highest route on the upper side; needs the svg attached). Edges can be dragged across their vertex as on the framing page: `drawGraph` option `onGrab(item, v, side, ev)` replaces the setup-page drag; `dragTwist` toggles `ov.tw[v]` (in side) or `ov.two[v]` (out side, reverses `outOrd[v]`). `framed(tw, two)` caches all framings. Layout (`.twgrid`): a left column with the twist buttons, a `#ov-tw-reset` button (untwists everything and clears the picks), the graph, the hint, the route buttons and the verdict; a right column with the cube (no hint, drag note in its aria label) and the stack beneath it. The sizes are tuned so the two columns come out about equally tall, leaving no gap under the route buttons. In the cube every face spanned by the picks is filled with the plain RGB average of its routes' colors: edges for pairs, the triangle for three picks (`drawCube` option `faces: [{verts, color}]`, `segs[].color`), the tetrahedron for four. Helper: `redrawTw`. (This replaced an earlier two-route picker with a planar/twisted toggle, which the user found non-intuitive.)
      3. The next card, "What is the interior structure of a flow polytope?" (`#ov-triangulations`), states the triangulation theorem, defines the dual graph (a node per simplex at its centroid, an edge per shared facet = flip; oriented, it is the poset), then the pull-apart pane and the two framing columns. Column cubes use `pad: 55` so selected vertex labels are not clipped.
    - `drawCube` options added for this: `noExplode`, `scale`, `pad` (extra margin around the viewBox), `segs: [{a, b, cls}]` (classes ok/bad/swap), `marks: [{p, cls}]`.
    - oru₃ card A point: `drawCube` options `sphere` (radial-gradient shading, set via style because CSS `.cpoint` sets fill) and `shadow` (light-teal ellipse at the projection to the t₁–t₂ plane plus a teal hairline to the point). `pointOff` shifts the point (unused now).
    - Triangulation card (`#ov-triangulations`): the columns hold the graph, the cube (pull apart, dual graph) and a caption; no posets. A flow locator was tried and removed (the user found the moving point there overwhelming).
    - Visual style trial, "colour fields" (user's pick among journal plate / alternating bands / colour fields), so far on the oru₃ page only: `renderOverview` toggles class `cf` on `#overview` for the oru₃ page. CSS block `#overview.cf ...` at the end of head.html: every card is a flat full-width field (box-shadow + clip-path bleed) cycling through the user's palette starting with Slate Grey #6c809a, then Sand Dune #d7ceb2 (dark text), Midnight Violet #3b1c32, Tomato Jam #bb342f, Carbon Black #222222 (white text). On this page the header is a Carbon Black bar (`body.cfpage`, toggled in renderOverview and cleared by setStage when leaving the overview). A 1px dark hairline separates consecutive fields (`section.card + section.card::before`, bled full width with horizontal box-shadows so it adds no scroll overflow; do not use negative left/right, which made the page scroll sideways). Framing panels (`.ovcol.tri.fr-*`) are tinted 7% of their framing colour, with transparent inner boxes. The 8 vertex chips in card A show only the coordinates and a larger route glyph (80×37), centred under the graph. Titles and intro text run the full content width (no ch caps). Every card starts with an `h3.ovsub` subheading after its title; square corners everywhere; Archivo (800 for 44px titles, 16–17px body); figures, controls and readouts on plain surface panels; framing columns are white panels with an 8px top band in the framing colour; the bottom bar is Carbon Black with a Sand Dune primary button. 
    - φ is rendered as \varphi (loopy): head.html embeds a one-glyph STIX Two Text subset as font-family 'VarPhi' (unicode-range U+3C6, base64 woff2) and puts it first in --display, --body, --mono and --gro. Source text keeps U+03C6.
    - If the user approves, extend the colour fields to the PS₃ page and the later stages (and the global header).
    - Framing columns carry a class `fr-<mode>` with their own dominant color (`--fr`: planar #2e8b57 green, twisted #d98e04 amber (chosen to stay clear of the field palette), length #8b3a8f): a top band, the heading color and a light tint, so parallel planar/twisted cards stay distinct.
    - Interior card: "Pull the simplices apart", then "Show the dual graph" on its own line; the column graphs are fixed at 150px tall so both framings take the same space. The adjacency card has its own pull-apart slider (`#ov-explode-adj`), kept in step with `#ov-explode` by `syncExplode` (both set `ov.explode`).
    - Adjacency card (`#ov-adjacent`, `adjacencyColumn`): defines adjacency as cliques sharing all but one route (3 of 4). Per framing: the triangulation pulled apart (`drawCube` option `explode: 0.6`) with its dual graph, whose edges are clickable (`drawCube` options `onDualEdge(a, b)`, `dualSel`; `line.dualhit`); a small cube with the two chosen simplices put back together and their shared triangle dark; the two cliques as route stacks tinted with the simplex colors, the one unshared route in a darker shade of its simplex color (`darken(hex, f)`); the chosen dual edge is black and thick; and a readout `#ov-adjdef-<mode>`. State `ov.adjSel[mode]`. The user's plan: next, a card motivating the combinatorial objects (how to find all cliques and adjacencies without looking at the geometry). Earlier attempts (a flips card, two adjacency drafts) were dropped; their helpers `flipColumn`, `adjDiff`, `diffLines`, `miniPF` remain in app.js, unused, and may help the motivation card.
    - Flips card (`#ov-flips`, `flipColumn`): per framing, the graph with the current permutation flow, a cube showing the lower and upper simplices of the selected flip with the shared triangle (dark), the leaving route vertex red and the entering one green, lower/upper route stacks, a readout (`#ov-flipinfo-<mode>`) and the poset (`miniHasse(..., opts)` with `opts.onEdge` making covers clickable via `line.hlhit`, `opts.flip` highlighting one). Clicking a cover shows that flip at rest (an animation was tried and removed as distracting); clicking a node shows its first upper (or lower) cover. This card is provisional: the user wants the focus to be how to describe the adjacencies of the dual graph, possibly through other objects. State `ov.flip[mode] = {lo, hi, t}`; the default is the bottom simplex's first cover, shown at rest. The Explore buttons moved here.
    - Both example pages end with a floating bar (`exampleBar(kicker, title, links, buttons)`, class `.sumbar.exbar`, sticky at the bottom): "Example 1 of 2 / 2 of 2", jump links to each card (card ids `ov-flows`, `ov-coherence`, `ov-triangulations`, `ov-general`; `ps-graph`, `ps-framings`, `ps-build`) with the current card highlighted on scroll, and next/previous buttons (PS₃: only "Build your own →").
    - A selected clique node in `miniHasse` keeps its teal routes (the user rejected white routes); selection is a darker fill and a thick outline.
    - oru₃ card B posets (`miniHasse`): each node shows its clique, i.e. the 4 coherent routes as small route drawings stacked vertically (highest route on top). In the twisted column the glyphs are drawn twisted (`routeGlyph(..., twist)`: each edge pair swaps sides before its head, as in the twisted drawing). The permutation flow word is in the hover title.
    - "Label the vertices by their routes" (oru₃ card A, `ov.routeLabels`) replaces each coordinate label with a tiny drawing of its route (`routeGlyph`): the oru₃ graph in grey with the route in teal, taking the upper edge t where the coordinate is 1.
    - Dual graph toggle ("Show the dual graph", `ov.dual` / `ps.dual`, drawn by `drawDual`): a dot at the centroid of each pulled-apart piece, colored like the piece, with an edge for every pair that shares a facet (the covers). Flow flips are solid, shuffle flips dashed. On PS₃ the cells view shows the dual graph of the cells (class covers) and the simplices view that of the simplices.
    - The oru₃ poset (`miniHasse`) uses `layered`, whose barycenter row order makes the planar weak order on S₃ a convex hexagon with no crossing.
    - The mini posets are `miniHasse`, `cellHasse` and `tetHasse`, laid out with `layered`: rank is the longest chain from the bottom, and rows are ordered by barycenter.
    - PS₃ shuffle posets use the node positions of the paper's figure (`PS3_PAPER_LAYOUT`, keyed by object key piKey#shuffle). They were extracted from `pictures/s-ps-planar-poset-permuflowshuffles.tikz` and `s-ps-length-poset-inverted-permuflowshuffles.tikz` by matching the words on every edge and the shuffle values; all 16 matched in both framings, and every cover points upward. In the TikZ labels, `$x_21$` means x₂ followed by 1.
    - PS₃ cell posets (`cellLayout`): height = (longest chain below) / (longest chain through the node), so the Tamari pentagon is drawn as a pentagon. Left and right come from the mean paper x of the cell's simplices.
- **Non-obvious choices.**
  - Everything is computed from the definitions (route coherence, then cliques), so the paper's formulas serve as independent checks. Nothing is hard-coded from the paper's figures, except the polytope facets used for drawing.
  - The lane is not the framing: the drawing follows the framing order, so twisted framings show crossings and the Length framing draws the PS arcs below.
  - The user's framing is preserved deliberately across inflow and graph-page changes (a user requirement).

## 4. Limits

- n ≤ 6, each aᵥ ≤ 4, and at most 16 edges in an imported or custom graph.
- `MAX_OBJECTS` = 20000 (refuse above it); `BIG_OBJECTS` = 4000 (show a warning).

## 5. Status

**Implemented and tested:**
- all four graph families;
- import and export;
- the Graph and Framing pages with summary bars;
- the Object builder for shuffles, permutation flows and integer flows;
- the Explore page (local and full Hasse diagram, operators, checks);
- the oru₃ overview;
- the PS₃ overview with cells and simplices views, a working pull-apart slider, and blue/red/yellow inflows with paint-mixed streams;
- the chevron navigation;
- facet-based hidden edges.

**Outstanding or ideas (not started; discuss with the user first):**
- Object types: cliques of route matchings, vineyards, groves.
- Earlier suggestions to the user:
  - lattice presets and a "lattice lab";
  - a geometry view for general setups;
  - side-by-side framings for any graph;
  - TikZ export;
  - a guided tour.

## 6. Known issues and open questions

- **Wording to check with the user:** the overview text, in particular:
  - the Danilov–Karzanov–Koshevoy attribution;
  - "the paper shows these posets are lattices" (the lattice property is a conjecture in general);
  - the Young's lattice and Tamari identifications for PS₃.
- **Overview polytopes:** the 3D views exist only for oru₃ and PS₃ (hard-coded facets). They are not available for general setups.
- **Mini Hasse layout:** some cover lines can still cross nodes when a cover skips ranks.
- **Small graphs in the overview columns:** the left inflow label can be clipped at narrow widths.
- **Unused code:** `drawEditor` in `app.js`.
- **Old tests:** older ad-hoc scripts in the former work directory (`shot11`, `shot13`) target an older UI and were not migrated.

## 7. Correctness criteria and testing

- **Core (node).**
  - For every setup, these must hold:
    - saturated cliques = Lidskii volume;
    - every maximal clique has d + 1 elements;
    - cliques map to distinct shuffles, with σ bijective onto 1..d;
    - classes = K(d̂);
    - the cover digraph is acyclic;
    - the word rule for R_t has 0 unexplained, 0 non-cover and 0 non-object outcomes;
    - no facet is shared by more than two simplices.
  - `tests/core-oruga.test.js`: 14 oruga setups, each printing `problems=0`.
  - `tests/core-general.test.js`: caracol n = 2..5 and 400 random custom graphs; the expected count of "BAD" is 0.
  - `tests/core-ps.test.js`: Pitman–Stanley n = 1..4 in three framings, plus the PS₃ numbers 16 / 5 / 14; prints `BAD total 0`.
- **End to end (Playwright with system Chrome).**
  - `tests/e2e-*.js` click through every page and print `errors []`. Screenshots go to `/tmp`. `e2e-shot19.js` checks the framing widget on the oru₃ overview: blocking and unblocking by a twist, greedy maximal collections of 4 routes in four framings, and a constant card height. It exits non-zero on a failure.
  - Playwright is installed globally (`npm root -g`), with `executablePath: /usr/bin/google-chrome` and the `--no-sandbox` argument.
- **Run everything:** `sh tests/run-all.sh` (it builds first).

## 8. Build and deploy

1. Run `sh build.sh` to write `index.html` in this folder.
2. Publish `index.html` as the claude.ai artifact "Permutation Flows Explorer":
   - slug: `7dab60b9-e7d8-445b-836e-a94951698e72`
   - URL: https://claude.ai/artifact/GX4DoVNezJMMdMvaFAKCv5
   - Use `publish_files` with `as: index.html`, and pass the current live version (from `get_artifact`) as `base_version`.
   - Never inline a network resource.

- **Edge colours (global):** split and slack edges are both dark grey #3d4650, and split edge names are muted like slack ones (user asked to de-emphasise the split/slack distinction). `.edge.split` / `.edge.slack` classes remain in case colours return.
- **Later colour-field tweaks:**
  - The header on the oru₃ page uses Archivo and is padded to line up with the content column: `max(24px, (100% − 1180px)/2 + 24px)`.
  - The coherent / conflict panels use `fr-coh` (teal #12908e) and `fr-bad` (red #d1495b), tinted like the framing panels.
  - The selected vertex chip in card A is light teal (#d5efed) with a teal border.
  - Picked route chips in the framing builder keep a white background and a coloured border and text.
  - **Triangulation card:** clicking a simplex shows its clique rather than a permutation flow, because permutation flows are not explained yet at that point.
    - The 4 routes are drawn side by side on the graph with `routeLanes(g, ovl, keys, colorOf)`, coloured with PICK_COLORS from the lowest route up (red, yellow, green, blue).
    - The cube vertices use the same colours via `hotColor`.
    - The info line lists the clique in those colours.
  - The sentence "Each simplex is a saturated permutation flow" was removed from that card's intro.
- **Families card** (`#ov-families`, "Each simplex has many combinatorial names.").
  - **Placement:** between Adjacency and General case. The example bar has a "Families" link.
  - **Content:** for a = e₀ − e₃ (one inflow, so the shuffle is unique), it shows the paper's unshuffled families in bijection with the simplices:
    - Clique (route stack);
    - Vine (the Hasse diagram of `o.pre`, read left to right; leaves ordered by route rank; splits drawn larger and labelled by λ);
    - Grove (γ_v at each vertex);
    - Permutation flow (`drawGraph`, with letters coloured by route);
    - Integer flow (`drawGraph` with `intflow`);
    - Final summary (τ over ζ = π(y)).
  - **Controls:** the left column (sticky) has a planar/twisted toggle (`#ov-fam-planar` / `#ov-fam-twisted`), a clickable cube and six `.famchip` buttons. State is `ov.fam = {mode, sel}`.
  - **Colours:** `cliqueColors(Dm, o)` gives each route a PICK_COLORS colour by route rank, lowest first. The triangulation card uses the same helper.
    - A vine or grove edge is coloured by `minextRoute(o, key)`, the route reached by always taking the minimal continuation.
    - So a split and the route it names share a colour.
  - **Grove layout:** in γ_v, the left vertices are `o.entries[it]` for `it` in `inOrd[v]` (bottom to top), and the right vertices are `outOrd[v]`. They are joined when `o.pre[P + ',' + e]` exists.
  - **Not built:** shuffled versions (multicliques, vineyard and grove shuffles) are not shown. The explorer's object-type selector still has Cliques, Vineyards and Groves disabled.
  - **Test:** tests/e2e-shot23.js checks that:
    - all six cards appear for all 12 simplices;
    - grove edges = vine nodes − 1;
    - no grove has crossing edges;
    - the final summaries are distinct within each framing.
- **Web-pass fixes (Dec 12):**
  - **Twisting graph:** it has a fixed viewBox, `0 60 W 206`. Before this, drawGraph cropped to the drawing, so twisting rescaled the graph. The triangulation columns use the same frame, so planar and twisted are drawn at the same scale.
  - **Rotating cubes:** rotation in both `drawCube` and the PS cube starts only once the pointer has moved more than 4px. Before this, any jitter redrew the cube between mousedown and mouseup, replacing the polygon under the pointer and losing the click; that was the "can't select a twisted simplex" bug.
  - **Cube clicks:** cube vertex dots and labels have `pointer-events: none` (`svg.cube .cvert, svg.cube text`).
  - **Triangulation cube size:** 220, pad 14, scale 0.46, for less white space. The graphs are 130px tall.
  - **"Explore this … example →" buttons** (`.gobtn`): shaded, as wide as their text.
  - **Adjacency stacks:** the route that differs sits on a white band outlined in the simplex colour and is drawn in the full simplex colour, rather than a darkened one.
  - **Test:** tests/e2e-shot24.js covers the fixed frame and clicking with jitter.
- **Repository:** github.com/mathzorro/flow (public, main branch). GitHub Pages serves index.html at https://mathzorro.github.io/flow/.
  - The source of truth stays in this folder. To publish, copy the files into a clone of the repo, commit and push.
  - The Pages API is not reachable from Claude sessions; the user turned Pages on by hand.
- **Objects card, reworked (Dec 12, later):** `#ov-families` is now titled "Better ways to record a simplex.", with the subheading "From cliques to permutation flows". This supersedes the six-card grid described above.
  - **Story:** cliques are awkward to work with; each later object fixes something. The card follows one simplex through four numbered stages:
    1. Clique, then the step "glue the routes together along their common beginnings";
    2. Vine, then "cut the tree at each vertex";
    3. Grove, then "forget the prefixes and keep only the route names";
    4. Permutation flow, with a toggle (`#ov-fam-pf` / `#ov-fam-if`, state `ov.fam.view`) to the Integer flow and back.
  - **Removed:** the final summary card.
  - **Left column:** framing toggle, cube, six simplex chips, and a legend of the four routes (`.famkey`).
  - **Pointing at a route** (hovering anything with `data-rid` or `data-rids`) dims everything that does not belong to that route, and draws the route along the permutation-flow graph (`.famlane`, via `routeLanes`).
    - Vine and grove marks carry `data-rids`, the list of routes through that prefix (`routesThrough`), so a route lights up along its whole path.
  - **Transition card** `#ov-general` is now "What if there are several inflows?". It gives a short explanation (matchings of routes, shuffles), a primary button "See three inflows: PS₃ →" (`#btn-next-ps`) and a text link to build your own (`#btn-start`, class `.linkbtn`).
  - **Example bar links:** Objects, More inflows.
  - **Pane titles:** `clamp(28px, 3.1vw, 40px)`, so "Compatible routes define faces of the flow polytope." fits on one line at laptop widths.
  - **TEMPORARY:** the fifth field (`#ov-families`, formerly Carbon Black) shows six labelled vertical stripes of candidate colours so the user can choose: Deep Teal #24515c, Spruce #2f5141, Ink Blue #2b3f63, Umber #5a4232, Olive #545433, Graphite #3a3f47.
    - The CSS block is marked TEMPORARY in head.html, and the `.stripelabels` div is in app.js.
    - Once the user picks, replace it with the chosen colour for nth-of-type(5n+5) and remove the stripes.
- **Order card** (`#ov-hasse`, "Adjacent simplices come with a direction.", subheading "Flips and the Hasse diagram").
  - **Placement:** right after Adjacency, on the Graphite field (#3a3f47). Graphite replaces Carbon Black at nth-of-type(5n+5), at the user's pick.
  - **Orientation rule** (paper §"ordering on minimally conflicting route matchings", single inflow): adjacent cliques exchange P (lower) for Q (higher). The two routes cross, and coming out of the crossing P leaves on the lower side.
    - In code: `flipInfo(Dm, lo, hi)` uses `r.compareAt(P, Q)` conflict entries (`pre * suf < 0`).
    - For every cover in both framings `suf = -1`, which was verified.
  - **Controls:** a framing toggle (`#ov-hs-planar` / `#ov-hs-twisted`) and an object toggle (`#ov-hs-obj-clique|vine|grove|pf|if`).
  - **Layout:** the diagram takes the full width. Edges are an svg with mid-edge arrowheads pointing up. Nodes are absolutely positioned `.hsnode` boxes from `layered()`, with a top band in the simplex colour and the label "Simplex k" (k = position in `Dm.order`, the same numbering as the Objects card).
  - **Edge clicks:** clicking an edge (`.hshit`) highlights it and its two nodes. `#ov-hs-info` names the exchanged routes, where they cross, and which simplex is lower.
  - **Test:** tests/e2e-shot25.js.
  - **Example bar link:** "Order".
- **Objects card colour stripes (TEMPORARY):** five new candidates, since the earlier six were rejected or used: Mulberry #6a2c48, Clay #8b5a42, Moss #55623a, Steel Navy #2f3e57, Ochre #8a6a2b.
- **Field colours settled (Dec 12):** in order the fields are Slate Grey, Sand Dune, Midnight Violet, Tomato Jam, Graphite (#3a3f47, the Order card), then Ochre #8a6a2b (`#ov-families`) and Moss #55623a (`#ov-general`). Ochre and Moss are set by id in head.html. The temporary colour stripes were removed.
- **Colour fields on every page (Dec 12):** the style now covers the PS₃ page, the build-your-own stages and Explore.
  - All colour-field CSS is scoped `:is(#overview, #setup, #explore).cf`, which keeps the id specificity.
  - `setStage` adds `cf` to the three roots and `cfpage` to the body, so the header is Carbon Black and the page background #222 everywhere.
  - On every page, sections cycle through the same five-field palette by nth-of-type. Ochre and Moss are pinned by id on the oru₃ page.
  - Section h2 headings use Archivo 800.
  - Figures (`.scroll`), operator tables (`.ops`) and the builder step (`.step`) sit on surface panels.
  - Loose hints, notes and option labels in a section use `--onsoft`.
- **Order card, side panel layout (Dec 12, later):** supersedes the Layout, Edge clicks and Test bullets of the Order card above.
  - **Layout:** `.hsgrid` with two columns. The left column (`.hsleft`) has the framing toggle, the diagram (`.hsstage`) and, under it, "Show in each node:" (`#ov-hs-obj-*`). The right column is a sticky panel `.hsside#ov-hs-info`.
  - **Nodes:** each `.hsnode` is tinted with the simplex colour (`color-mix(var(--sc) 30%, white)`, border in the colour), as in the Adjacency card. Sizes: nodeW {clique 190, vine 290, grove 270, pf/if 310}, nodeH {clique 130, vine 170, grove 250, pf/if 96}. Content comes from `hasseNodeContent(Dm, o, kind, tw, k)`.
    - Grove nodes show the four γ_v trees in a 2×2 grid (`.famgrove.mini`, CSS grid), scaled 0.8. Inside nodes and the side panel, grove labels are 11.5px and the svgs have `overflow: visible`, so long prefixes are not clipped.
  - **Side panel:** a prompt ("Click an edge…") until an edge is clicked. Then "Simplex X sits above Simplex Y", the Upper and Lower simplices in the chosen object, and the reason from `flipReason(Dm, lo, hi, kind)`:
    - clique: the two exchanged routes, where they cross, and which leaves on the lower side (with a crossing graph in each simplex's darkened colour);
    - vine: the branch named t moves from one prefix to another (the raising operator);
    - grove: the S–Z move at the vertex;
    - permutation flow: R(t) removes one letter from every word from the tail of t on and writes it right after t;
    - integer flow: a unit of flow moves.
  - **Test:** tests/e2e-shot25.js checks the prompt, that the toggle is below the diagram and the panel to its right, and for every edge and every object kind the header, two boxes and the reason text.
- **Objects card text simplified (Dec 12, later):** shorter captions per stage; the figures are larger (clique ×1.65, vine ×1.75, grove ×1.45) and captions are 16px.
- **First page restructured (Dec 13):** supersedes earlier notes on subheadings, pane order and the example bar.
  - **Panes, in order, each pinned to a colour by id in head.html:** `#ov-title` (Deep Teal #24515c, the opening pane: "The set of all flows through a network is a polytope." in large type, then "Let's explore." in tan), `#ov-flows` "A basic example: the 3-oruga graph" (Slate Grey), `#ov-coherence` "Compatible routes define faces of the flow polytope." (Sand Dune, the simplex part only), `#ov-framing` "A framing decides when two routes cross." (Clay #8b5a42, new: split from the simplex pane), `#ov-triangulations` (Midnight Violet), `#ov-adjacent` (Tomato Jam), `#ov-hasse` (Graphite), `#ov-families` (Ochre), `#ov-general` (Moss).
  - **No subheadings:** every `h3.ovsub` was removed. Panes have one title only.
  - **Bottom bars:** `exampleBar(buttons)` now holds only a button: "Next: Multiple inflows →" on the oru₃ page and "Next: Build your own graph →" on the PS₃ page. The pane links and kicker were removed. The bar is a compact black chip at the bottom right.
  - **All bottom bars** (`.sumbar`, including the Graph and Framing step summaries) are black (#222) with white text and a tan (#d7ceb2) primary button; the warning states use an inset stripe.
  - **Tests:** e2e-shot21 checks the pane order and titles, no subheadings, distinct neighbouring colours, and the bar contents and colours on the three pages. e2e-shot19 and e2e-shot24 now look at `#ov-framing`.
- **Story navigation, one pane at a time (Dec 13):** the user's choice after a scrollytelling draft was rejected (the panes themselves must not change; no element stays on screen across panes; no graph on the title pane).
  - **Sticky header** (`body.cfpage header.top`, `position: sticky`). Its height is kept in the CSS variable `--hdr` (`setHdr`), and sticky side panels (`.hsside`, `.famleft`) sit below it.
  - **Story strip** `#storynav` inside the header, under the stage navigation: numbered pane names. On the oru₃ page they are Polytope, Flows, Simplices, Framing, Interior, Adjacency, Order, Objects and More inflows. On the PS₃ page they are The graph, Cells and simplices, and Build your own. The current name is tan and earlier ones are filled. Clicking a name jumps to that pane. `setStage` empties and hides the strip; only `storyPager` fills it.
  - **`storyPager(root, page, panes, last)`** replaces `exampleBar`:
    - Only `section.card.cur` is shown. The other panes stay in the layout at full width with zero height and hidden, so drawings still measure correctly.
    - Switching cross-fades: the old pane fades out over 0.2 s, then the new one fades and slides in (`panein`) and the window scrolls to the top.
    - The current pane is stored in `state.pane[page]` and is set at once, so quick clicks step correctly.
    - The bottom bar has "← Back" and "Next: ‹next pane› →". On the last pane, Next reads "Next: Multiple inflows →" (oru₃) or "Next: Build your own graph →" (PS₃).
    - The left and right arrow keys work too, except while typing or using a slider.
  - **Tab:** "Worked example" is renamed "Multiple inflows".
  - **Test hook:** `body.allpanes` shows every pane. The e2e tests that work across panes add it right after loading. e2e-shot21 tests the pager itself: strip names, Back/Next, strip clicks, arrow keys, the PS₃ strip, and that the strip disappears on the Graph step.
  - **Known:** run-all sometimes crashes a Playwright test with no output, apparently from load. Each test passes when run alone.
- **Story strip in the header, and scrolling between panes (Dec 13, later):** supersedes the strip layout above.
  - The tagline was removed. The pane names now sit under "Permutation Flows Explorer" in the header's left block (`.brand`), in plain 13px type. The current pane is white with a tan underline, earlier panes are brighter, and later panes are dim. The header keeps its old height: it is one row (`flex-wrap: nowrap`, wrapping only below 1000px).
  - **Scrolling flips panes.** Scrolling on past the bottom of a pane fades in the next one; scrolling up past the top brings back the previous one, shown from its end.
    - A flip needs the page to rest at the edge for 250 ms and then about 140px more of wheel. Flips are then locked for 900 ms, so the momentum of one scroll does not skip panes.
    - Wheel events inside a box that can still scroll are left alone.
    - On touch screens, a swipe of 70px or more that starts and ends at an edge flips.
    - Code: `edgePush`, `atEdge`, `innerScrolls`, `pagerStep` (set by `storyPager`).
  - **Flows pane text** (user's wording): "The 3-oruga graph has three pairs of parallel edges. … so the flow polytope F_G(a) is the unit cube.", with G as a subscript.
  - **run-all:** it must be run with `NODE_PATH=$(npm root -g)`. Late tests (23, 24, 25, 7) sometimes die under load in the full run and pass alone.
- **Header, scrolling and compact panes (Dec 13, later still):** supersedes the header and scrolling notes above.
  - **Header:** the title sits on the left, centred vertically. On the right (`.navcol`) is the stage navigation, with the pane names below it, separated by bullets (`.storylink + .storylink::before`). The current name is underlined in tan.
  - **Title pane:** its text is centred horizontally and vertically.
  - **Scrolling:** any wheel scroll on past the bottom (or top) flips the pane at once, after about 30px of push, with no resting pause. After a flip, further flips are locked for 900 ms, so the rest of the same scroll cannot skip a second pane.
  - **Removed:** the "More inflows" pane (`#ov-general`) is gone. The last intro pane (Objects) leads on with "Next: Multiple inflows →". The tests now reach PS₃ with `#tab-example` and the Graph step with `#tab-graph`.
  - **Back/Next bar:** it floats at the bottom right (`position: fixed`). Panes have 76px of bottom padding to leave room for it, and `main` has no bottom padding on these pages.
  - **Compact panes, measured at 1440×900:** Polytope through Adjacency each fit on one screen with no scrolling. Order still scrolls about 210px, and Objects about 1100px.
    - Story panes have 26px top padding.
    - Interior: the two option controls share one row. Each framing panel is a grid: the graph across the top, then the cube on the left with the readout, the note and the Explore button on its right.
    - Adjacency: the dual-graph cube (230, scale 0.46) has the note to its right. Below them, the pair cube and the two route stacks sit side by side.
    - Order: the framing toggle moved above the side panel (`.hsright`, which is sticky). The rank gap is nodeH + 46.
  - At 1280×800, Flows, Interior and Adjacency still scroll by about 30 to 100px.
- **Simplices pane text (Dec 13):** the title is now "Coherent routes define faces of the flow polytope." The intro uses the user's wording in two paragraphs, with *coherent* and *route conflict* in italics.
- **Flows → Simplices handover (Dec 13):** built from the user's design.
  - **Shared right-hand block (`.keepcol`):** the Flows and Simplices panes both place, in exactly the same spot, the cube (340), with the 8 route buttons in a 2-column grid beside it, and a footer row under them (the vertex-label checkbox and "Drag the cube to turn it."). On Simplices, a hidden play-button slot keeps the sizes equal. The intro block (`.leadtext`) has a fixed min-height of 104px, so the block starts at the same height on both panes; e2e-shot26 checks they match to the pixel.
  - **Soft handover:** both sections carry `data-pair="cube"`. `storyPager.show` sees the pair and adds `softleaving` to the old pane, which fades only its `.fadeable` parts (text, graph, sliders, readout), the title, the moving point, its shadow and hairline, the play button and the axes. The new pane gets `softin`: its field colour animates from the old one (`bgshift`, using `--fromfield`), and its text, title and hull fade in. The cube and the buttons do not move.
  - **Simplices picker** (replaces the side-by-side coherent and conflict panels):
    - Pick up to 4 routes with the buttons or by clicking cube vertices (`drawCube` option `onVertex`, which adds transparent `.cvhit` circles).
    - The convex hull is drawn: a segment, a triangle, or the 4 faces of a tetrahedron. It is teal when coherent and red when there is a route conflict.
    - Crossing pairs come from the planar `framed(...)` setup via `compareAt`. Their buttons, cube vertices and route-stack rows turn red, and `#ov-sp-verdict` names the crossing routes and the vertex.
    - The selection is `ov.sel4` and starts on the coherent example (1,1,1), (1,1,0), (1,0,0), (0,0,0). Buttons: `#ov-sp-coh`, `#ov-sp-bad`, `#ov-sp-clear`.
  - **Test:** tests/e2e-shot26.js.
  - **Testing note:** run tests with cwd /tmp. The project-files mount can drop the process's cwd mid-run (ENOENT uv_cwd), which was the cause of the "Node.js v22" failures of the late tests in run-all.
- **Handover reverted (Dec 13):** the user did not like the Flows → Simplices handover and dropped scrollytelling for now. app.js and head.html are back to commit 2a798c8, and e2e-shot26 is removed. The note above on the handover describes code that no longer exists. Paging one pane at a time stays.
- **Pane names (Dec 13):** Welcome, Polytope, Faces, Framing, Triangulation, Adjacency, Weak Order, Combinatorics, for the panes ov-title, ov-flows, ov-coherence, ov-framing, ov-triangulations, ov-adjacent, ov-hasse and ov-families.
- **Testing:** run tests with cwd /tmp. The project-files mount can drop a process's cwd (ENOENT uv_cwd).
- **Faces text (Dec 13):** the intro now reads "…a simplex is a collection of 4 routes, also called a **clique**. A clique is **coherent** when no two of its routes cross, and has a **route conflict** when two of them do." The key terms are in bold.
- **Framing text (Dec 13):** the title is now "A framing determines when two routes cross." The intro uses the user's wording (with **framing** in bold), and the hint under the graph reads "Build a collection of coherent routes based on your framing."
- **Framing route buttons (Dec 13):** each button shows a small picture of its route in the current framing (`routeGlyph` with a twist array: step k is drawn crossed when `ov.tw[k+1]` XOR `ov.two[k]`). The picture is redrawn on every twist. It is dark grey, or the pick colour once picked. The hint "Build a collection…" is 17px.
- **Framing picker (Dec 13):** the information box under the buttons is gone. The line above the buttons reads "Build a collection of four coherent routes based on your framing.", with a status on the right (`#ov-tw-verdict`, `.twstatus`): "N to go." or "You found a clique!". The route buttons are a centred 4-column grid, as on the Polytope pane. Hovering a greyed-out button still names the crossing in its tooltip.
- **Dec 13, Framing and Triangulation:** the Framing prompt starts with a tan "TRY IT" tag and is set in semibold. The Triangulation pane is titled "A framing determines a triangulation." and its first paragraph uses the user's DKK wording. Its "Pull the simplices apart" slider starts at 0 (`ov.explode`). The Adjacency pane now has its own amount (`ov.explodeAdj`, default 0.35, passed as `explode` to drawCube), so its dual graph stays readable. The two sliders are no longer linked.
  - With the simplices closed (explode 0), faces shared by two simplices ignore clicks, so a click reaches the outer face. Only the simplices with a face on the visible side of the cube can be clicked until the cube is turned or pulled apart. e2e-shot24 checks that the pane starts closed, then pulls it apart before its click test.

## Multiple inflows, round 1: Polytope and Faces panes (2026-12-13)
- PS strip is now Polytope · Faces · Cells and simplices · Build your own (round 2 will replace "Cells and simplices" with Triangulation and Weak Order, then Combinatorics).
- New helpers before `renderPSOverview`: `psRmByKey`, `psRoutesOf(Dm, key)` (route ids per inflow for a lattice point), `rmGlyph(Dm, key, opts)` (tiny PS₃ with the three routes in the PS_X colours, lanes offset by inflow), `psRouteLanes(svg, r, [{rid,color,dash}], ringVertices)`, `psConflict(Dm, a, b)` → `{type:'route', i, j, ws, ra, rb}` | `{type:'inflow', i, j}` | null, `ptStr`.
- psConflict agrees with core: in both framings the 41 coherent pairs are exactly the edges of the 16 simplices (35 route-conflict pairs, 15 inflow-conflict pairs).
- The same lattice point splits into different routes in the planar and length framings (6 of the 14 differ), so glyphs are drawn per framing.
- Polytope pane (ps-graph): the 14 buttons are route-matching glyphs in a 7×2 grid; at an integer flow the graph shows the three routes instead of the mixed streams.
- Faces pane (ps-faces, Sand): planar/length switch, framed graph, TRY IT line with "N to go." / "You found a clique!" / "Route conflict" / "Inflow conflict" and a sentence naming the routes and vertices; chips (up to 4 picks, oldest dropped); hull in the polytope (`drawPoly` got `noExplode`); picked stack; example buttons per framing (clique, route conflict, inflow conflict, clear). Route conflicts ring the shared vertices; inflow conflicts draw both matchings' routes at the two inflows (second dashed).
- Test: tests/e2e-shot27.js; e2e-shot21 updated for the new strip.

## Multiple inflows, round 2: Triangulation, Weak Order, Combinatorics (2026-12-13)
- PS strip: Polytope · Faces · Triangulation · Weak Order · Combinatorics · Build your own. Ids ps-tri (Violet), ps-weak (Graphite), ps-comb (Ochre), ps-build (Slate), pinned in head.html. The old "Cells and simplices" pane (ps-framings) with its mini Hasse diagrams is gone; `cellHasse`/`tetHasse` are now unused but kept.
- psState now starts with explode 0 and view 'simplices'.
- Triangulation (ps-tri): Simplices/Cells switch (#ps-view-simplices/#ps-view-cells), pull-apart, dual graph, both framings side by side. Clicking a simplex shows its clique (4 route-matching glyphs in standard form, from `psStd`); clicking a cell shows its permutation flow on the graph.
- Weak Order (ps-weak): SVG Hasse diagram of the 16 simplices on the paper's layout (PS3_PAPER_LAYOUT), node content Clique / Multiclique / Permutation flow shuffle (`psNodeSvg`), nodes tinted by cell, dashed edges = shuffle flips. Clicking an edge shows the upper and lower nodes and `psFlipReason`: the exchanged route matchings, their conflict (via psConflict), and either "shuffle flip" (splits t_a, t_b swap values i, i+1) or "flow flip" (raising operator R(t_j) at vertex v).
- Combinatorics (ps-comb): simplex picker (polytope + 16 buttons) and five stages: clique (P⁰..P³), multiclique array (rows x₃..x₁, columns M⁰..M³), vineyard shuffle (`psVineyard`, σ values in boxes on splits), grove shuffle (`psGrove`, γ_v forests with σ boxes on split edges), permutation flow shuffle (drawGraph shuffled). Hovering any route dims everything not on it and draws it on the graph.
- rmGlyph takes opts.rids (draw just those routes), lanes offset by inflow, paths carry data-rid.
- Tests: e2e-shot28 (new), e2e-shot21 and e2e-shot17 updated. All pass.

## Two-motion scrolling, Easy/Hard faces, Coherence pane (2026-12-13)
- Scrolling (all story pages): `edgePush` now needs two motions. A wheel gesture (events less than 250 ms apart) that scrolls to the end of a pane never flips; only a new gesture that starts at that edge flips. Inflow from the flipping gesture is ignored (900 ms lock, and edge.seen is reset). Touch already required the swipe to start at the edge. e2e-shot21 checks that one long gesture does not flip and a second one does.
- Faces (ps-faces): Easy / Hard switch (#ps-fc-easy / #ps-fc-hard), Easy by default (P.fc.level). Easy greys out and disables route matchings that conflict with any pick (like the oru₃ builder), offers only the "A clique" example, and clears the picks if a framing switch makes them conflict. Hard is the previous behaviour with conflict messages and all examples. The intro now only defines a clique and points to the next pane.
- New Coherence pane (ps-coh, Clay), between Faces and Triangulation: the paper's definition (route coherent / route conflict / inflow conflict between x and x′ / coherent), a planar/length switch, three example cards (coherent, route conflict, inflow conflict) with both matchings drawn on the graph (solid/dashed), their glyphs and a sentence; a button "Play the clique game on Hard mode" that sets Hard, clears the picks and returns to Faces.
- Strip: Polytope · Faces · Coherence · Triangulation · Weak Order · Combinatorics · Build your own.

## PS3 Polytope pane fits one screen (2026-12-13)
- ps-graph rebuilt like the oru₃ Polytope pane: graph (max 190px), three equal sliders in one row (`.sliders.three`), a short φ(t)/φ(s) readout, one short paragraph, then the 14 route-matching chips (7×2) in the left column under the sliders; the polytope (size 340, pad 20, scale 0.26) on the right. Fits 1440×900 with no scrolling.
- Shorter intro; the long colour-mixing hint is now one line under the polytope.
- `drawPoly` got `shadow` (floor shadow at t₃ = 0 plus hairline) and `sphere` (purple radial-gradient ball), like drawCube's teal point on oru₃.
