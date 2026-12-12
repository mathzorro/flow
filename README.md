# Permutation Flows Explorer

An interactive, single-page explorer for permutation flows on framed graphs, written as a companion to the paper *Permutation Flows I*.

**Open it:** `index.html` is self-contained. Open it in a browser, or serve it with GitHub Pages.

## What's in it

- **oru₃, the cube:**
  - flows and the flow polytope;
  - coherent routes and simplices;
  - how a framing decides when routes cross;
  - triangulations and their dual graphs;
  - adjacency;
  - the families of objects in bijection with the simplices: cliques, vines, groves, permutation flows, integer flows and final summaries.
- **PS₃, the paper's example:** cells and simplices for the planar and length framings.
- **Build your own:** choose a graph, a netflow vector and a framing, then explore the poset of permutation flows (or shuffles, or integer flows) with its raising and lowering operators.

## Source layout

| File | Role |
| --- | --- |
| `head.html` | Page head, all CSS and the static markup |
| `core.js` | Pure computation, with no DOM: routes, cliques, permutation flows, shuffles, covers and counts |
| `app.js` | Rendering and interaction |
| `build.sh` | Concatenates the three into `index.html` |
| `tests/` | Core checks (Node) and browser checks (Playwright) |
| `PROJECT.md` | Detailed design notes: definitions, algorithms, decisions and the development plan |

## Build and test

```sh
sh build.sh                 # writes index.html
sh tests/run-all.sh         # needs Node, plus Playwright and Chrome for the e2e checks
```

The e2e scripts expect Chrome at `/usr/bin/google-chrome`; change `executablePath` in the scripts if yours is elsewhere.
