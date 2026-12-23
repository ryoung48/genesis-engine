import { DRAINAGE } from "@/model/geography/terrain/drainage"
import { ENDORHEIC } from "@/model/geography/terrain/endorheic"
import { HEIGHT_SCALE } from "@/model/geography/terrain/height-scale"
import { LAKE_SEASON } from "@/model/geography/terrain/lakes/season"
import { RIVER_REGIME } from "@/model/geography/terrain/rivers/regime"
import { SNOWPACK } from "@/model/geography/terrain/rivers/snowpack"
import type {
	ComputeRiversParams,
	DropShallowBasinsParams,
	GenesisRivers,
	PolylineLengthKmParams,
	RiverVertex,
} from "@/model/geography/terrain/rivers/types"
import { MATH } from "@/model/shared/math/core"
import { UNITS } from "@/model/shared/units"

// A major river carries at least this much water whatever the share of the land above it: an order of magnitude under
// Earth's own top-5 % cutoff here (876 m³/s on the Earth import; even its top 10 % carry 310), so it does not bind on an
// Earth-like world. On a tidally locked one, the dark side's dry land pulls the share's cutoff down to trickles
// (9 m³/s at 1 bar) and the wet substellar region filled with rivers
const MIN_RIVER_FLOW_M3S = 100
// A lake passes on its year's outflow shaped by its inflow's months, evened out by its storage: each month's outflow is
// 0.4 of that month's inflow plus 0.6 of the year's mean. World Orogen's lakeRegulation (finish-config.js)
const LAKE_REGULATION = 0.6
const MONTHS = 12
// A depression holds a lake only if its floor lies at least this far below its spill point. Lake Chad, among the
// shallowest large lakes, averages 1.5 m deep, so a hollow under a metre deep would not hold standing water across a
// region. Near sea level the height curve is nearly flat, so dips that look deep in normalised elevation are often
// only centimetres deep
const MIN_BASIN_DEPTH_M = 1

function polylineLengthKm({ line, radiusKm }: PolylineLengthKmParams): number {
	let sum = 0
	for (let i = 1; i < line.length; i++) {
		const [lon0, lat0] = line[i - 1]
		const [lon1, lat1] = line[i]
		const lam0 = (lon0 * Math.PI) / 180
		const phi0 = (lat0 * Math.PI) / 180
		const lam1 = (lon1 * Math.PI) / 180
		const phi1 = (lat1 * Math.PI) / 180
		const sin0 = Math.sin(phi0),
			cos0 = Math.cos(phi0)
		const sin1 = Math.sin(phi1),
			cos1 = Math.cos(phi1)
		const cosTheta = sin0 * sin1 + cos0 * cos1 * Math.cos(lam1 - lam0)
		sum += Math.acos(Math.max(-1, Math.min(1, cosTheta))) * radiusKm
	}
	return sum
}

function dropShallowBasins({
	basinId,
	elevation,
	waterLevel,
	params,
}: DropShallowBasinsParams): void {
	const maxElevKm = (params?.maxElevation ?? 6000) / 1000
	const maxDepthKm = UNITS.getMaxOceanDepthKm()
	const metres = (elev: number) =>
		HEIGHT_SCALE.elevToHeightKm({ elev, maxElevKm, maxDepthKm }) * 1000
	const { cells, lowest } = ENDORHEIC.layout({ basinId, elevation })
	const kept = new Int32Array(cells.length).fill(-1)
	let next = 0
	for (let bid = 0; bid < cells.length; bid++) {
		const floor = lowest[bid]
		if (
			metres(waterLevel[floor]) - metres(elevation[floor]) >=
			MIN_BASIN_DEPTH_M
		)
			kept[bid] = next++
	}
	for (let r = 0; r < basinId.length; r++) {
		const bid = basinId[r]
		if (bid < 0) continue
		basinId[r] = kept[bid]
		if (kept[bid] < 0) waterLevel[r] = elevation[r]
	}
}

function computeRivers({
	mesh,
	elevation,
	rainfall,
	climate,
	hydrology,
	isLand,
	params,
}: ComputeRiversParams): GenesisRivers {
	const N = mesh.numRegions
	const { adjOffset, adjList, r_xyz } = mesh
	const DEG = 180 / Math.PI
	const radiusKm = params?.planetRadiusKm ?? 6371
	// Per-cell area: adaptive meshes pack more, smaller cells onto land, so a
	// uniform 4piR**2/N would overstate discharge from every land cell.
	const regionAreaKm2 = UNITS.regionAreasKm2({ mesh, planetRadiusKm: radiusKm })
	const cellAreaM2 = new Float64Array(N)
	for (let r = 0; r < N; r++) cellAreaM2[r] = regionAreaKm2[r] * 1e6
	const secondsPerYear = UNITS.secondsPerYear({
		daysPerYear: params?.daysPerYear,
		hoursPerDay: params?.hoursPerDay,
	})

	// ── 1. Priority-flood drainage ──────────────────────────────────
	const land = isLand
	const filled = DRAINAGE.order({
		mesh,
		elevation,
		isLand: land,
		sinks: new Uint8Array(N),
	})
	const { waterLevel } = filled
	let { drainTarget, processOrder } = filled

	// ── 2a. Basin identification ─────────────────────────────────────
	// Label connected components where priority-flood water level > ground.
	// computeLakes (lakes.ts) uses basinId to determine lake cells after this returns.
	const basinId = new Int32Array(N).fill(-1)
	let nextBasin = 0

	for (let r = 0; r < N; r++) {
		if (!land[r] || waterLevel[r] <= elevation[r] + 1e-6 || basinId[r] >= 0)
			continue
		const id = nextBasin++
		const stack = [r]
		basinId[r] = id
		while (stack.length > 0) {
			const c = stack.pop()!
			for (let j = adjOffset[c]; j < adjOffset[c + 1]; j++) {
				const nb = adjList[j]
				if (
					basinId[nb] < 0 &&
					land[nb] &&
					waterLevel[nb] > elevation[nb] + 1e-6
				) {
					basinId[nb] = id
					stack.push(nb)
				}
			}
		}
	}
	dropShallowBasins({ basinId, elevation, waterLevel, params })
	const basins = ENDORHEIC.layout({ basinId, elevation })
	const basinOutlets = ENDORHEIC.outlets({
		basinId,
		drainTarget,
		basinCount: basins.cells.length,
	})
	const deficitMm = ENDORHEIC.evaporationDeficit({
		petMonthly: climate.pet_monthly,
		rainfallAnnual: rainfall.annual,
		numRegions: N,
	})

	// ── 2b. Flow accumulation (per-month) ───────────────────────────
	// Use the Pasta AET (actual evapotranspiration) soil-water balance model
	// to compute runoff = rainfall - AET. This accounts for temperature-driven
	// PET, soil moisture storage (500mm bucket), and saturation excess.
	const flow_monthly = new Float32Array(12 * N)
	const flow = new Float32Array(N)
	const secondsPerMonth = secondsPerYear / 12
	const hydro = hydrology
	const aetMonthly = hydro.aet_monthly
	const aridityMonthly = hydro.aridity_monthly
	const baseflowMonthly = hydro.baseflow_monthly
	const runoffBoost = new Float32Array(N)
	const passThroughElevBoost = new Float32Array(N)
	for (let r = 0; r < N; r++) {
		const elev = MATH.smoothstep({ edge0: 0, edge1: 0.5, x: elevation[r] })
		runoffBoost[r] = 1 + elev * 0.5
		passThroughElevBoost[r] = elev * 0.003
	}

	// Per-cell pass-through: gentle loss from riparian ET, scaled by monthly PET.
	// This keeps hot/dry months leakier than cool/wet months instead of using one annual value.
	const monthlyPetHigh = 2000 / 12
	const ownFlow = new Float32Array(12 * N)
	const passThroughMonth = new Float32Array(12 * N)
	// Reference discharge (m³/s) at which hydraulic-geometry scaling halves the loss.
	// Loss fraction scales as Q^-0.4, motivated by: wetted perimeter ~ Q^0.5, volume ~ Q^0.9.
	const Q_REF = 500

	// Surface runoff that falls while the ground is frozen waits in the snowpack and runs off when it melts
	const surplusMm = new Float64Array(MONTHS)
	const temperatureC = new Float64Array(MONTHS)
	const timedMm = new Float64Array(MONTHS)
	for (let r = 0; r < N; r++) {
		if (!land[r]) continue
		for (let month = 0; month < MONTHS; month++) {
			const idx = month * N + r
			surplusMm[month] =
				Math.max(0, rainfall.monthly[idx] - aetMonthly[idx]) * runoffBoost[r]
			temperatureC[month] = climate.temperature_monthly[idx]
		}
		SNOWPACK.timing({ surplusMm, temperatureC, out: timedMm })
		for (let month = 0; month < MONTHS; month++) {
			const idx = month * N + r
			const totalMm = timedMm[month] + baseflowMonthly[idx]
			ownFlow[idx] =
				totalMm > 0 ? ((totalMm / 1000) * cellAreaM2[r]) / secondsPerMonth : 0
		}
	}

	for (let month = 0; month < 12; month++) {
		const mOff = month * N
		for (let r = 0; r < N; r++) {
			const idx = mOff + r
			if (!land[r]) continue
			const pet = climate.pet_monthly[idx]
			const loss =
				0.001 +
				MATH.smoothstep({ edge0: 0, edge1: monthlyPetHigh, x: pet }) * 0.004
			passThroughMonth[idx] = Math.min(
				0.999,
				1 - loss + passThroughElevBoost[r],
			)
		}
	}

	const terminalOutlet = new Uint8Array(N)
	const basinTerminal = new Uint8Array(basins.cells.length)
	const basinInflow = new Float32Array(basins.cells.length)
	const basinEvaporation = new Float32Array(basins.cells.length)

	const lakeOutlet = new Uint8Array(N)

	// The open basins that hold a lake: their outlets pass on the lake's evened-out year
	function markLakeOutlets(): void {
		lakeOutlet.fill(0)
		const exits = ENDORHEIC.outlets({
			basinId,
			drainTarget,
			basinCount: basins.cells.length,
		})
		for (let bid = 0; bid < basins.cells.length; bid++) {
			if (basinTerminal[bid]) continue
			if (
				!ENDORHEIC.holdsOpenLake({
					cells: basins.cells[bid],
					rainfallAnnual: rainfall.annual,
				})
			)
				continue
			for (const cell of exits[bid]) lakeOutlet[cell] = 1
		}
	}

	// The year at each region lies in 12 adjacent slots while routing, so a region's months are read together
	const routed = new Float32Array(12 * N)
	const passBase = new Float32Array(12 * N)
	for (let r = 0; r < N; r++) {
		for (let month = 0; month < MONTHS; month++) {
			const idx = month * N + r
			const temp = climate.temperature_monthly[idx]
			let pt =
				passThroughMonth[idx] *
				(0.9 +
					0.1 *
						MATH.smoothstep({
							edge0: 0.2,
							edge1: 0.9,
							x: aridityMonthly[idx],
						}))
			if (temp <= 0) pt *= MATH.smoothstep({ edge0: -20, edge1: 0, x: temp })
			else if (temp >= 90)
				pt *= MATH.smoothstep({ edge0: 150, edge1: 90, x: temp })
			passBase[r * MONTHS + month] = pt
		}
	}

	function regulate(r: number): void {
		const at = r * MONTHS
		let mean = 0
		for (let month = 0; month < MONTHS; month++) mean += routed[at + month]
		mean /= MONTHS
		for (let month = 0; month < MONTHS; month++)
			routed[at + month] =
				(1 - LAKE_REGULATION) * routed[at + month] + LAKE_REGULATION * mean
	}

	function accumulate(): void {
		for (let r = 0; r < N; r++)
			for (let month = 0; month < MONTHS; month++)
				routed[r * MONTHS + month] = ownFlow[month * N + r]
		for (let i = processOrder.length - 1; i >= 0; i--) {
			const r = processOrder[i]
			const target = drainTarget[r]
			if (target < 0 || terminalOutlet[r]) continue
			if (lakeOutlet[r]) regulate(r)
			const from = r * MONTHS
			const to = target * MONTHS
			for (let month = 0; month < MONTHS; month++) {
				const inFlow = routed[from + month]
				if (inFlow <= 0) continue
				// Larger rivers lose proportionally less: scale loss by Q^-0.4
				const pt =
					1 - (1 - passBase[to + month]) / Math.pow(1 + inFlow / Q_REF, 0.4)
				routed[to + month] += inFlow * pt
			}
		}
		for (let r = 0; r < N; r++)
			for (let month = 0; month < MONTHS; month++)
				flow_monthly[month * N + r] = routed[r * MONTHS + month]

		// Annual average flow (mean of monthly)
		for (let r = 0; r < N; r++) {
			let sum = 0
			for (let month = 0; month < 12; month++)
				sum += flow_monthly[month * N + r]
			flow[r] = sum / 12
		}
	}

	// A depression whose lake could not stay filled against evaporation keeps
	// its water; flows below it fall, which can starve basins further down, so
	// the verdicts repeat until no basin is newly terminal.
	for (;;) {
		markLakeOutlets()
		accumulate()
		let added = 0
		for (let bid = 0; bid < basins.cells.length; bid++) {
			if (basinTerminal[bid]) continue
			let inflow = 0
			for (const outlet of basinOutlets[bid]) inflow += flow[outlet]
			basinInflow[bid] = inflow
			const { terminal, evaporationM3s } = ENDORHEIC.verdict({
				inflowM3s: inflow,
				cells: basins.cells[bid],
				deficitMm,
				areaM2: cellAreaM2,
				secondsPerYear,
			})
			basinEvaporation[bid] = evaporationM3s
			if (!terminal) continue
			basinTerminal[bid] = 1
			for (const outlet of basinOutlets[bid]) terminalOutlet[outlet] = 1
			added++
		}
		if (added === 0) break
	}

	if (basinTerminal.includes(1)) {
		const sinks = new Uint8Array(N)
		for (let bid = 0; bid < basins.cells.length; bid++)
			if (basinTerminal[bid]) sinks[basins.lowest[bid]] = 1
		;({ drainTarget, processOrder } = DRAINAGE.order({
			mesh,
			elevation,
			isLand: land,
			sinks,
		}))
		terminalOutlet.fill(0)
		markLakeOutlets()
		accumulate()
	}

	// ── 3. Threshold (top 5% of land flow) ──────────────────────────
	const landCount = processOrder.length
	const landFlows = new Float32Array(landCount)
	for (let i = 0; i < landCount; i++) landFlows[i] = flow[processOrder[i]]
	landFlows.sort()

	let landArea = 0
	for (let i = 0; i < landCount; i++)
		landArea += mesh.regionArea[processOrder[i]]
	const landCoverage = landArea / (4 * Math.PI)
	const majorRiverFraction = (() => {
		if (landCoverage <= 0.3) return 0.05
		if (landCoverage >= 0.9) return 0.01
		const t = (landCoverage - 0.3) / 0.6
		return 0.05 + (0.01 - 0.05) * t
	})()
	const thresholdIdx = Math.floor(landCount * (1 - majorRiverFraction))
	const threshold = Math.max(landFlows[thresholdIdx] || 1, MIN_RIVER_FLOW_M3S)

	const MIN_VISIBLE_RIVER_LENGTH_KM = 500

	// ── 4. Extract river polylines with per-vertex flow + elevation ──
	const riverCells: number[] = []
	for (let i = 0; i < landCount; i++) {
		const r = processOrder[i]
		if (flow[r] >= threshold) riverCells.push(r)
	}
	riverCells.sort((a, b) => elevation[b] - elevation[a])
	const { regime, floodFrom, floodTo, farFed } = RIVER_REGIME.classify({
		flowMonthly: flow_monthly,
		numRegions: N,
		cells: riverCells,
		rainfallAnnual: rainfall.annual,
		petMonthly: climate.pet_monthly,
	})

	const traced = new Uint8Array(N)
	const visible = new Uint8Array(N)
	const lines: RiverVertex[][] = []
	const lineRiverIds: number[] = []
	const riverId = new Int32Array(N).fill(-1)
	const riverLengthKm = new Float32Array(N)
	const terminal = new Uint8Array(N)
	const terminalCoastal = new Uint8Array(N)
	const terminalInterior = new Uint8Array(N)
	const terminalSeen = new Int32Array(N)
	const riverSystemLengths: number[] = []
	let nextRiverId = 0
	let maxFlow = 0
	let terminalStamp = 1
	const lineCells: number[] = []

	for (const start of riverCells) {
		if (traced[start]) continue
		const line: RiverVertex[] = []
		lineCells.length = 0
		let cur = start

		while (cur >= 0) {
			const x = r_xyz[3 * cur],
				y = r_xyz[3 * cur + 1],
				z = r_xyz[3 * cur + 2]
			const f = flow[cur]
			if (f > maxFlow) maxFlow = f
			line.push([
				Math.atan2(y, x) * DEG,
				Math.asin(Math.max(-1, Math.min(1, z))) * DEG,
				f,
				elevation[cur],
				regime[cur],
			])
			lineCells.push(cur)

			if (!land[cur]) break
			if (cur !== start && traced[cur]) break // include this junction cell, then stop
			traced[cur] = 1

			const next = drainTarget[cur]
			if (next < 0) break
			if (land[next] && flow[next] < threshold) break
			if (!land[next]) {
				const ox = r_xyz[3 * next],
					oy = r_xyz[3 * next + 1],
					oz = r_xyz[3 * next + 2]
				line.push([
					Math.atan2(oy, ox) * DEG,
					Math.asin(Math.max(-1, Math.min(1, oz))) * DEG,
					f,
					elevation[next],
					regime[cur],
				])
				break
			}
			// If next cell was already traced, add it for visual junction then stop
			if (traced[next]) {
				const ox = r_xyz[3 * next],
					oy = r_xyz[3 * next + 1],
					oz = r_xyz[3 * next + 2]
				line.push([
					Math.atan2(oy, ox) * DEG,
					Math.asin(Math.max(-1, Math.min(1, oz))) * DEG,
					flow[next],
					elevation[next],
					regime[next],
				])
				lineCells.push(next)
				break
			}
			cur = next
		}

		if (line.length >= 2) {
			// Assign river ID: if this polyline merges into an already-IDed river,
			// adopt that river's ID (same river system). Otherwise assign a new one.
			const lastCell = lineCells[lineCells.length - 1]
			const id = riverId[lastCell] >= 0 ? riverId[lastCell] : nextRiverId++
			const lineLengthKm = polylineLengthKm({ line, radiusKm })
			lines.push(line)
			lineRiverIds.push(id)
			riverSystemLengths[id] = (riverSystemLengths[id] ?? 0) + lineLengthKm
			for (const cell of lineCells) {
				if (land[cell]) visible[cell] = 1
				if (riverId[cell] < 0) riverId[cell] = id
			}
		}
	}

	for (let r = 0; r < N; r++) {
		const id = riverId[r]
		if (id >= 0) riverLengthKm[r] = riverSystemLengths[id] ?? 0
	}

	// Filter: only show river systems >= MIN_VISIBLE_RIVER_LENGTH_KM
	for (let r = 0; r < N; r++) {
		if (visible[r] && riverLengthKm[r] < MIN_VISIBLE_RIVER_LENGTH_KM) {
			visible[r] = 0
		}
		if (!visible[r]) {
			regime[r] = 0
			farFed[r] = 0
		}
	}
	const visibleLines = lines.filter(
		(_, i) =>
			(riverSystemLengths[lineRiverIds[i]] ?? 0) >= MIN_VISIBLE_RIVER_LENGTH_KM,
	)

	for (let r = 0; r < N; r++) {
		if (!visible[r]) continue
		const next = drainTarget[r]
		if (
			next >= 0 &&
			land[next] &&
			visible[next] &&
			riverId[next] === riverId[r]
		)
			continue

		let cur = next
		const stamp = terminalStamp++
		while (cur >= 0 && land[cur] && terminalSeen[cur] !== stamp) {
			terminalSeen[cur] = stamp
			if (basinId[cur] >= 0) {
				terminal[r] = 1
				terminalInterior[r] = 1
				break
			}
			cur = drainTarget[cur]
		}
		if (!terminal[r] && (cur < 0 || !land[cur])) {
			terminal[r] = 1
			if (cur < 0) terminalInterior[r] = 1
			else terminalCoastal[r] = 1
		}
	}

	return {
		lines: visibleLines,
		maxFlow,
		minFlow: threshold,
		flow,
		flow_monthly,
		riverId,
		riverLengthKm,
		terminal,
		terminalCoastal,
		terminalInterior,
		visible,
		basinId,
		waterLevel,
		basinTerminal,
		basinInflow,
		basinEvaporation,
		lakeKind: new Uint8Array(N),
		...LAKE_SEASON.empty(N),
		regime,
		floodFrom,
		floodTo,
		farFed,
	}
}

export const RIVERS = {
	computeRivers,
	lakeRegulation: LAKE_REGULATION,
}
