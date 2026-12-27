# World texture

Scope: terrain generation (not `:history`, `:climate` or `:galaxy`).

The kinds of world without mature plates draw their ground from smooth shapes. On their own those shapes look rounder and more regular than a [mature](tectonics.md) world. `geography/lid/texture` lays noise over them at many sizes, from about 2,600 km down to the size of a region. It is the same kind of bent fractal noise that a mature world uses for its heights. It is noise only: no plate step is involved. Its strength follows the **Roughness** setting, and at zero there is none.

## What it does

- **Coast** (`TEXTURE.roughenShore`). The shoreline moves in and out by an amount that itself changes along the shore. Small islands and inlets come from this. A kind can hold the coast still where it has to stay beside something.
- **Plains** (`TEXTURE.coat`). The height of low ground is multiplied by one field, and the high parts of that field rise into scattered uplands.
- **Highlands**. Raised ground is multiplied by a second, finer field.
- **Sea floor**. A third field is added to the depth, less so near the coast. It also frays the edges of the deep patches.

Continents, plateaus, domes, bulges, rifts and rings are planned before the noise, so it roughens them and does not move them. After erosion the ground gets part of its first shape back, because erosion blurs the noise. Enclosed seas and hollows that this would leave are filled.

## Strength by kind

Each kind has its own strengths in its config, under `texture`. Episodic mobile lid worlds are the measure, and the others were tuned by eye so that their own forms still show.

| Kind | Coast moves by up to (km, before the noise value) | Plains | Highlands | Sea floor | Shape given back |
|---|---|---|---|---|---|
| [Episodic mobile lid](episodic-lid-worlds.md) | 650 to 2,700 | 4 | 2.8 | 1.6 km | 75% |
| [Squishy lid](squishy-lid-worlds.md) | 500 to 1,900 | 3.5 | 1.1 | 1.5 km | 75% of folds and sea floor |
| [Sluggish lid](sluggish-lid-worlds.md) | 500 to 1,900 | 3.6 | 1.6 | 1.2 km | 75% |
| [Stagnant lid](stagnant-lid-worlds.md) | 500 to 1,900 | 2 | 1 | 2 km | 75% |
| [Drip and plume](drip-and-plume-worlds.md) | 300 to 1,200 | 3.2 | 1.3 | 1.8 km | 50% |
| [Young](young-worlds.md) | 300 to 1,000 | 1.3 | none | 2 km | 35% |

[Distributed deformation](distributed-deformation-worlds.md), [early plate tectonics](early-plates-worlds.md), [heat pipe](heat-pipe-worlds.md) and [ridge-only sluggish lid](ridge-only-worlds.md) worlds use the same fields with coast rules of their own. [Deformable lid](deformable-lid-worlds.md) worlds have none, because it would break up their swirls.

## Measurements

Means of four default worlds (seeds 2, 3, 5 and 77031). The land and sea columns give the median difference in height, in metres, between two points 60 and 240 km apart. The coast column gives the length of the coast in thousands of kilometres when it is walked in steps of 60 km, without inland water.

| Kind | Land, 60 km | Land, 240 km | Sea floor, 60 km | Sea floor, 240 km | Coast |
|---|---|---|---|---|---|
| Squishy lid, before and after | 48, 90 | 149, 242 | 42, 121 | 142, 287 | 262, 403 |
| Stagnant lid, before and after | 45, 77 | 138, 198 | 24, 126 | 84, 278 | 211, 336 |
| Sluggish lid, before and after | 53, 89 | 176, 273 | 84, 121 | 218, 292 | 201, 333 |
| Young, before and after | 80, 105 | 236, 276 | 36, 93 | 116, 238 | 438, 497 |
| Drip and plume, before and after | 56, 90 | 156, 220 | 49, 124 | 133, 277 | 324, 405 |
| Mature | 114 | 279 | 117 | 336 | 412 |

- The share of land above 1 and 2 km stays within 6 points of what it was. Drip-and-plume worlds change most, from 22% to 28% above 1 km (34% in their source picture).
- Land comes out as before: within a point of Land Coverage on squishy, stagnant and sluggish lid worlds, 1 to 2 points above it on drip-and-plume worlds and 1 to 4 on young ones.
- Coasts are rougher than in the source pictures of all these kinds, and shelves are more broken. That is the point of the noise, and the cost of it.
- Highland lakes are fewer on young and drip-and-plume worlds than without the noise, because hollows outside craters and rings are now filled.

## Checks

`src/test/tectonics/world-texture.smoke.test.ts`: on the six kinds without a noise test of their own, the land, the coast and the sea floor are all rougher at the default Roughness than at none, and the land share holds.
