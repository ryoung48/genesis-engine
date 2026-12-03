// Vendored from github.com/raguilar011095/planet_heightmap_generation@47edc28acc17719b6bed03e211d20eb87441c2be v2/js/climate/core.js (GPL-3.0, see LICENSE).
// Modified in chaos-machine: diagnose clouds from column moisture, stability and circulation; a stage's own clouds (stages.clouds) are followed by the rain again; the sea's fresh water is passed its months (the anchor phase).
// The new climate — one generator-neutral entry point. DOM-free; runs in a worker or in Node.
//
//   computeClimate(input, options) → { grid, surface, anchors, months, cell, timing }
//
// The climate is computed on a fixed lat-lon grid (grid.js), the same at every terrain resolution and on every
// device, at K points in the year ("anchors"). Twelve months are rebuilt from the anchors (seasons.js). Only local
// work with a fixed physical footprint touches the terrain cells: sampling the grid fields, correcting temperature
// for each cell's own height (lapse rate) and rain for its height above its surroundings, a gentle texture at a size
// fixed in km, and classifying Köppen per cell (koppen.js) — so the large-scale result does not depend on the terrain
// resolution, while the detail follows the terrain.
//
// The fields at the K points come from `options.stages` — { winds, temperature, circulation, ocean, rain }, each a
// function of the context and the stages before it (temperature.js: the energy balance; circulation.js: pressure and
// winds from it; ocean.js: currents and their heat; rain.js: the column-water budget; inputs.js: observations, to
// judge one stage at a time) — or from a single `options.anchorSource` (the Phase 1 oracle run: observedAnchors()
// below feeds real data, measuring the best the rest of the pipeline can do). The coupled order: temperature ↔ winds
// ↔ ocean for a couple of rounds, then rain, then the temperature once more with the clouds the rain brings.

import { CLIMATEV2_TIMING } from '../timing/index.ts';
import { orbitOf } from './insolation.js';
import { CLIMATEV2_CLOUDS } from '../clouds/index.ts';
import { LatLonGrid, EARTH_RADIUS_M } from './grid.js';
import { interpolationMatrix, PRECIP_TRANSFORMS } from './seasons.js';
import { classifyCell } from './koppen.js';
import { FastNoise } from './fast-noise.js';
import { seaFreshwater } from './freshwater.js';

export const CORE_DEFAULTS = Object.freeze({
    gridStepDeg: 1,
    anchors: 6,                 // points in the year (Phase 0: 6 keeps ≥ 92 % of every seasonal regime; 4 does not)
    anchorPhase: 0,             // month of anchor 0 (0 = the month after the northern winter solstice; Earth: January)
    precipTransform: 'sqrt',    // how rain is interpolated between anchors (Phase 0 season test: best with points)
    lapseRateCPerKm: 6.5,       // standard environmental lapse rate
    greenhouseWm2: 0,           // radiative forcing (W/m²): the pages' Greenhouse — in the energy balance (temperature.js)
    precipScale: 1,
    rainPerKm: 1.0,             // rain × e^{this × (cell height − its surroundings’ mean, km)}, bounded 0.4–2.5
    terrainRelief: 0.5,         // share of a cell's own relief (its height beyond its surroundings' 1° mean) the climate
                                //   follows — for the lapse rate and rain by height: the air near the ground mixes over
                                //   small hills; 1 = every cell's own height (speckled on rough terrain)
    texture: { tempC: 1.2, rain: 0.35, km: 200 },   // local variety the grid can't resolve (lakes, soils, mesoscale weather):
                                //   smooth noise at a fixed size in km — °C, and rain × e^{±rain}; null = none
    seed: 1,
    couplings: 2,               // rounds of temperature ↔ winds when the winds are derived …
    couplingsWithOcean: 2,      // … and with the ocean too (a third round changed nothing once clouds came in, Phase 6)
    cloudsFromRain: true,       // then rain → clouds → temperature once more …
    rainAfterClouds: true,      // update rain using the cloud-shaded surface radiation
});

export function computeClimate(input, options = {}) {
    const o = { ...CORE_DEFAULTS, ...options };
    const timing = [];
    let t0 = performance.now();
    const lap = ({ stage, children = [] }) => { const t = performance.now(); timing.push({ stage, ms: t - t0, children }); t0 = t; };

    const n = input.elevKm.length;
    const grid = new LatLonGrid(o.gridStepDeg, EARTH_RADIUS_M * (o.radiusScale ?? 1)), G = grid.size;
    const land = input.land ?? (() => { const l = new Uint8Array(n); for (let r = 0; r < n; r++) l[r] = input.elevKm[r] > 0 ? 1 : 0; return l; })();

    // 1. Where each terrain cell is
    const lat = new Float32Array(n), lon = new Float32Array(n);
    cellLatLon(input.xyz, input.axes, lat, lon);
    lap({ stage: 'cell positions' });

    // 2. The surface as the grid sees it
    const surface = aggregateSurface(grid, lat, lon, input.elevKm, land);
    lap({ stage: 'surface → grid' });

    // 3. The climate at K points in the year — from the stages (winds → temperature → rain; each reads only earlier
    //    ones), or from a single anchor source (Phase 1's oracle run)
    const K = o.anchors;
    const anchorMonths = Array.from({ length: K }, (_, k) => o.anchorPhase + k * 12 / K);
    const sctx = { grid, surface, anchorMonths, options: o };
    let anchors, stages = null;
    if (o.stages) {
        let winds = o.stages.winds ? o.stages.winds(sctx) : null;
        lap({ stage: 'winds' });
        let temperature, circulation = null, ocean = null, rounds = 0;
        if (o.stages.circulation) {
            // Temperature, winds and ocean need each other (winds carry heat and drive the currents; pressure comes
            // from temperature; the currents move heat): a few rounds settle them. The first temperature has the
            // given winds (or none) and no ocean heat; later ones the derived winds and the ocean's heat.
            rounds = o.stages.ocean ? o.couplingsWithOcean : o.couplings;
            for (let it = 0; it < rounds; it++) {
                temperature = o.stages.temperature({ctx: sctx, winds, init: temperature?.state, qflux: ocean?.qflux ?? null, ocean});
                lap({ stage: `temperature (round ${it + 1})`, children: CLIMATEV2_TIMING.temperature(temperature.profile) });
                circulation = o.stages.circulation(sctx, temperature);
                lap({ stage: `circulation (round ${it + 1})` });
                winds = circulation;
                // (the last round's ocean is only needed if the rain gives no fresh water to redo it with, so it waits for the rain)
                if (o.stages.ocean && it < rounds - 1) {
                    ocean = o.stages.ocean(sctx, circulation, temperature);
                    lap({ stage: `ocean (round ${it + 1})` });
                }
            }
        } else {
            temperature = o.stages.temperature({ctx: sctx, winds});
            lap({ stage: 'temperature', children: CLIMATEV2_TIMING.temperature(temperature.profile) });
        }
        let rain = o.stages.rain(sctx, winds, temperature);
        lap({ stage: 'rain' });
        // (the ocean once more, now with the sea's fresh water from the rain and the rivers: its barrier layers)
        if (o.stages.ocean && circulation && rain.E) {
            const freshwater = seaFreshwater({ grid, surface, P: rain.P, E: rain.E, K, yearScale: orbitOf(o).yearScale, anchorPhase: o.anchorPhase });
            ocean = o.stages.ocean(sctx, circulation, temperature, freshwater);
            lap({ stage: 'ocean with fresh water' });
        } else if (o.stages.ocean && circulation && rounds > 0) {
            ocean = o.stages.ocean(sctx, circulation, temperature);
            lap({ stage: `ocean (round ${rounds})` });
        }
        let clouds = null;
        if (o.cloudsFromRain && o.stages.circulation) {
            const rainfall = monthsFromAnchors(rain.P, grid.size, K, o.anchorPhase, o.precipTransform);
            clouds = CLIMATEV2_CLOUDS.estimate({ ctx: sctx, winds, humidity: rain.r, stability: rain.stability, temperatureMonthly: temperature.monthly, rainfall, yearScale: orbitOf(o).yearScale });
            temperature = o.stages.temperature({ctx: sctx, winds, init: temperature.state, qflux: ocean?.qflux ?? null, rain: rainfall, ocean, clouds});
            lap({ stage: 'temperature with clouds', children: CLIMATEV2_TIMING.temperature(temperature.profile) });
            if (o.rainAfterClouds) {
                rain = o.stages.rain(sctx, winds, temperature, rain.state ?? null);
                lap({ stage: 'rain again' });
            }
        }
        if (o.stages.clouds) {
            clouds = o.stages.clouds({ ctx: sctx, temperature });
            temperature = o.stages.temperature({ctx: sctx, winds, init: temperature.state, qflux: ocean?.qflux ?? null, ocean, clouds});
            lap({ stage: 'temperature with clouds', children: CLIMATEV2_TIMING.temperature(temperature.profile) });
            rain = o.stages.rain(sctx, winds, temperature);
            lap({ stage: 'rain again' });
        }
        anchors = { T: Float32Array.from(temperature.T), P: rain.P };
        stages = { winds, temperature, circulation, ocean, rain, clouds };
    } else {
        anchors = o.anchorSource(sctx);
        lap({ stage: 'anchors' });
    }
    // (the pages' Greenhouse and Precipitation work inside the stages — a forcing in the energy balance, the water
    // cycle's pace in the rain budget — so the ice, winds, currents and rain answer them; an anchor source, which has
    // no physics, takes only the rain's, as a scale)

    // 4. Twelve months on the grid (temperature at the grid's reference height)
    const months = synthesizeGrid(grid, anchors, K, o.stages ? { ...o, precipScale: 1 } : o);
    lap({ stage: '12 months (grid)' });

    // 5. Per terrain cell: sample, correct for height, classify
    const cell = finishCells(grid, surface, months, lat, lon, input.elevKm, land, o, input.xyz, o.onCell ?? null);
    lap({ stage: 'terrain cells + Köppen' });

    return { grid, surface, anchorMonths, anchors, months, cell, stages, timing };
}

export function cellClimate(res, xyz, elevKm, land, options = {}, onCell = null) {
    return finishCells(res.grid, res.surface, res.months, res.cell.lat, res.cell.lon, elevKm, land, { ...CORE_DEFAULTS, ...options }, xyz, onCell);
}

// ── 1 ─────────────────────────────────────────────────────────────────────────
export function cellLatLon(xyz, axes, lat, lon) {
    const n = lat.length, R = 180 / Math.PI;
    if (axes === 'z-up') {
        for (let r = 0; r < n; r++) {
            const x = xyz[3 * r], y = xyz[3 * r + 1], z = xyz[3 * r + 2];
            lat[r] = Math.asin(Math.max(-1, Math.min(1, z))) * R;
            lon[r] = Math.atan2(y, x) * R;
        }
    } else if (axes === 'y-up') {
        for (let r = 0; r < n; r++) {
            const x = xyz[3 * r], y = xyz[3 * r + 1], z = xyz[3 * r + 2];
            lat[r] = Math.asin(Math.max(-1, Math.min(1, y))) * R;
            lon[r] = Math.atan2(x, z) * R;
        }
    } else throw new Error(`computeClimate: unknown axes '${axes}' (expected 'y-up' or 'z-up')`);
}

// ── 2 ─────────────────────────────────────────────────────────────────────────
export function aggregateSurface(grid, lat, lon, elevKm, land) {
    const G = grid.size, n = lat.length;
    const cnt = new Float64Array(G), landCnt = new Float64Array(G), sumAll = new Float64Array(G), sumLand = new Float64Array(G);
    for (let r = 0; r < n; r++) {
        const c = grid.cellAt(lat[r], lon[r]);
        cnt[c]++; sumAll[c] += elevKm[r];
        if (land[r]) { landCnt[c]++; sumLand[c] += elevKm[r]; }
    }
    const from = rowFill(grid, cnt);
    const landFrac = new Float32Array(G), meanLandKm = new Float32Array(G), meanKm = new Float32Array(G);
    for (let c = 0; c < G; c++) {
        const s = from[c];
        landFrac[c] = cnt[s] ? landCnt[s] / cnt[s] : 0;
        meanKm[c] = cnt[s] ? sumAll[s] / cnt[s] : 0;
        meanLandKm[c] = landCnt[s] ? sumLand[s] / landCnt[s] : NaN;
    }
    return { landFrac, meanLandKm, meanKm };
}

function rowFill(grid, count) {
    const from = new Int32Array(grid.size);
    for (let j = 0; j < grid.h; j++) for (let i = 0; i < grid.w; i++) {
        const c = j * grid.w + i;
        from[c] = c;
        if (count[c]) continue;
        for (let d = 1; d < grid.w; d++) {
            const a = j * grid.w + (i + d) % grid.w, b = j * grid.w + (i - d + grid.w) % grid.w;
            if (count[a]) { from[c] = a; break; }
            if (count[b]) { from[c] = b; break; }
        }
    }
    return from;
}

function monthsFromAnchors(fieldK, G, K, phase, transform) {
    const M = interpolationMatrix(K, phase, 0), tf = PRECIP_TRANSFORMS[transform], out = new Float32Array(12 * G);
    const pt = new Float64Array(K);
    for (let c = 0; c < G; c++) {
        for (let k = 0; k < K; k++) pt[k] = tf.fwd(Math.max(0, fieldK[k * G + c]), 5);
        for (let m = 0; m < 12; m++) { let p = 0; for (let k = 0; k < K; k++) p += M[m * K + k] * pt[k]; out[m * G + c] = tf.inv(p, 5); }
    }
    return out;
}

// ── 4 ─────────────────────────────────────────────────────────────────────────
function synthesizeGrid(grid, anchors, K, o) {
    const G = grid.size;
    const M = interpolationMatrix(K, o.anchorPhase, 0);
    const tf = PRECIP_TRANSFORMS[o.precipTransform];
    const T = new Float32Array(12 * G).fill(NaN), P = new Float32Array(12 * G).fill(NaN);
    const pt = new Float64Array(K);
    for (let c = 0; c < G; c++) {
        let ok = true;
        for (let k = 0; k < K && ok; k++) ok = anchors.T[k * G + c] === anchors.T[k * G + c] && anchors.P[k * G + c] === anchors.P[k * G + c];
        if (!ok) continue;
        for (let k = 0; k < K; k++) pt[k] = tf.fwd(anchors.P[k * G + c] * o.precipScale, 5);
        for (let m = 0; m < 12; m++) {
            let t = 0, p = 0;
            for (let k = 0; k < K; k++) { const w = M[m * K + k]; t += w * anchors.T[k * G + c]; p += w * pt[k]; }
            T[m * G + c] = t; P[m * G + c] = tf.inv(p, 5);
        }
    }
    return { T, P };
}

// ── 5 ─────────────────────────────────────────────────────────────────────────
function finishCells(grid, surface, months, lat, lon, elevKm, land, o, xyz, onCell = null) {
    const G = grid.size, n = lat.length, w = grid.w, h = grid.h, gamma = o.lapseRateCPerKm * (o.gravityScale ?? 1);
    // sea-level-reduced temperature and rain, with gaps filled
    const valid = new Uint8Array(G);
    for (let c = 0; c < G; c++) valid[c] = months.T[c] === months.T[c] ? 1 : 0;
    const redirect = nearestValid(grid, valid);
    const Tsl = new Float32Array(12 * G), P = new Float32Array(12 * G);
    for (let c = 0; c < G; c++) {
        const s = redirect[c];
        if (s < 0) continue;
        const href = surface.meanLandKm[s] === surface.meanLandKm[s] ? Math.max(0, surface.meanLandKm[s]) : 0;
        for (let m = 0; m < 12; m++) { Tsl[m * G + c] = months.T[m * G + s] + gamma * href; P[m * G + c] = months.P[m * G + s]; }
    }

    const hLand = new Float32Array(G);
    for (let c = 0; c < G; c++) { const s = redirect[c]; const v = s >= 0 ? surface.meanLandKm[s] : NaN; hLand[c] = v === v ? Math.max(0, v) : 0; }
    // texture: two smooth noise fields on the unit sphere, a fixed size in km (so the same at every terrain resolution)
    const tex = o.texture && (o.texture.tempC || o.texture.rain) ? o.texture : null;
    const noiseT = tex ? new FastNoise(o.seed * 7919 + 17) : null, noiseP = tex ? new FastNoise(o.seed * 7919 + 29) : null;
    const texScale = tex ? grid.radiusM / 1000 / tex.km : 0;
    const koppen = new Uint8Array(n);
    const tAnnual = new Float32Array(n).fill(NaN), pAnnual = new Float32Array(n).fill(NaN);
    const T12 = new Float64Array(12), P12 = new Float64Array(12), P12k = new Float64Array(12);
    const step = grid.step;
    for (let r = 0; r < n; r++) {
        if (!land[r]) continue;
        const x = (lon[r] + 180) / step - 0.5, y = Math.max(0, Math.min(h - 1, (90 - lat[r]) / step - 0.5));
        const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
        const i0 = ((x0 % w) + w) % w, i1 = i0 + 1 === w ? 0 : i0 + 1;
        const j1 = y0 + 1 < h ? y0 + 1 : y0;
        const c00 = y0 * w + i0, c10 = y0 * w + i1, c01 = j1 * w + i0, c11 = j1 * w + i1;
        const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
        // the height the climate sees: the surroundings' (the 1° mean land height) and a share of the cell's own relief
        const hAround = w00 * hLand[c00] + w10 * hLand[c10] + w01 * hLand[c01] + w11 * hLand[c11];
        const hc = hAround + o.terrainRelief * (Math.max(0, elevKm[r]) - hAround);
        // rain grows with the cell's height above its surroundings (orographic enhancement: ridges wetter, valleys
        // drier), bounded — so rain, like temperature, follows the terrain below the grid's scale
        let pf = o.rainPerKm ? Math.max(0.4, Math.min(2.5, Math.exp(o.rainPerKm * (o.gravityScale ?? 1) * (hc - hAround)))) : 1, dt = 0;
        if (tex) {
            const x = xyz[3 * r] * texScale, y = xyz[3 * r + 1] * texScale, z = xyz[3 * r + 2] * texScale;
            dt = tex.tempC * noiseT.fbm(x, y, z, 3, 0.5);
            pf *= Math.exp(tex.rain * noiseP.fbm(x + 31.7, y - 12.3, z + 5.1, 3, 0.5));
        }
        let ts = 0, ps = 0;
        for (let m = 0, off = 0; m < 12; m++, off += G) {
            const t = w00 * Tsl[off + c00] + w10 * Tsl[off + c10] + w01 * Tsl[off + c01] + w11 * Tsl[off + c11] - gamma * hc + dt;
            const p = pf * (w00 * P[off + c00] + w10 * P[off + c10] + w01 * P[off + c01] + w11 * P[off + c11]);
            T12[m] = t; P12[m] = p; ts += t; ps += p;
        }
        if (!(ts === ts)) continue;                       // no data anywhere near (cannot happen with global fields)
        tAnnual[r] = ts / 12; pAnnual[r] = ps;
        // (Köppen's rain thresholds are per Earth month and year: a twelfth of a longer year holds more rain)
        const ys = o.yearScale ?? 1;
        if (ys !== 1) for (let m = 0; m < 12; m++) P12k[m] = P12[m] / ys;
        koppen[r] = classifyCell(T12, ys !== 1 ? P12k : P12);
        if (onCell) onCell(r, T12, P12);
    }
    return { koppen, tAnnual, pAnnual, lat, lon };
}

function nearestValid(grid, valid) {
    const G = grid.size, w = grid.w, h = grid.h;
    const out = new Int32Array(G).fill(-1), queue = new Int32Array(G);
    let head = 0, tail = 0;
    for (let c = 0; c < G; c++) if (valid[c]) { out[c] = c; queue[tail++] = c; }
    while (head < tail) {
        const c = queue[head++], i = c % w, j = (c - i) / w;
        const nb = [j * w + (i + 1) % w, j * w + (i - 1 + w) % w, j > 0 ? c - w : -1, j < h - 1 ? c + w : -1];
        for (const d of nb) if (d >= 0 && out[d] < 0) { out[d] = out[c]; queue[tail++] = d; }
    }
    return out;
}

// ── Anchor sources ────────────────────────────────────────────────────────────
export function observedAnchors(monthlyT, monthlyP) {
    return ({ grid, anchorMonths }) => {
        const G = grid.size, K = anchorMonths.length;
        const T = new Float32Array(K * G), P = new Float32Array(K * G);
        anchorMonths.forEach((mf, k) => {
            const m0 = Math.floor(mf), f = mf - m0, a = ((m0 % 12) + 12) % 12, b = (a + 1) % 12;
            for (let c = 0; c < G; c++) {
                T[k * G + c] = (1 - f) * monthlyT[a * G + c] + (f ? f * monthlyT[b * G + c] : 0);
                P[k * G + c] = (1 - f) * monthlyP[a * G + c] + (f ? f * monthlyP[b * G + c] : 0);
            }
        });
        return { T, P };
    };
}
