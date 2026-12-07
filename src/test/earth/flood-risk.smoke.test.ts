import { beforeAll, expect, it } from "vitest"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { FLOOD_RISK } from "@/model/geography/terrain/flood-risk"
import { GENERATE_WORLD } from "@/model/pipelines/generate-world"
import type { GenesisParams } from "@/model/pipelines/types"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"
import { parseStoredViewPrefs } from "@/ui/genesis/generation/view-prefs"
import { getHoverHazards } from "@/ui/genesis/hover/hover"

const params: GenesisParams = {
	...DEFAULT_WORLD_PARAMS,
	seed: 14963991,
	numPoints: 8000,
	tideLock: null,
}
const Q_MIN = 250
const SMALL_RADIUS_KM = 500
const ABOVE_ALL_RIVERS_KM = 1000

let world: ReturnType<typeof GENERATE_WORLD.generateGenesisWorld>

beforeAll(() => {
	world = GENERATE_WORLD.generateGenesisWorld({ params })
})

it("produces a deterministic, normalised field that is zero on water", () => {
	const again = GENERATE_WORLD.generateGenesisWorld({ params })
	const risk = world.floodRisk!
	expect(Buffer.from(risk.buffer)).toEqual(Buffer.from(again.floodRisk!.buffer))
	let max = 0
	for (let r = 0; r < risk.length; r++) {
		expect(Number.isFinite(risk[r])).toBe(true)
		expect(risk[r]).toBeGreaterThanOrEqual(0)
		expect(risk[r]).toBeLessThanOrEqual(1)
		if (!world.isLand[r]) expect(risk[r]).toBe(0)
		max = Math.max(max, risk[r])
	}
	expect(max).toBe(1)
})

it("scores river regions above land far from rivers", () => {
	const risk = world.floodRisk!
	let riverSum = 0
	let riverCount = 0
	let dryRiverSum = 0
	let dryCount = 0
	for (let r = 0; r < risk.length; r++) {
		if (!world.isLand[r]) continue
		if (world.rivers.flow[r] >= Q_MIN) {
			riverSum += risk[r]
			riverCount++
		} else if (world.rivers.flow[r] < world.rivers.minFlow) {
			dryRiverSum += risk[r]
			dryCount++
		}
	}
	expect(riverCount).toBeGreaterThan(0)
	expect(riverSum / riverCount).toBeGreaterThan(5 * (dryRiverSum / dryCount))
})

function computeOnSmallPlanet({
	elevationKm,
	flowMonthly,
	topography = world.topography,
}: {
	elevationKm: Float32Array
	flowMonthly: Float32Array
	topography?: Uint8Array
}): Float32Array {
	return FLOOD_RISK.compute({
		mesh: world.mesh,
		planetRadiusKm: SMALL_RADIUS_KM,
		isLand: world.isLand,
		elevationKm,
		topography,
		flow: world.rivers.flow,
		flowMonthly,
	})
}

it("drops floodplain risk to zero for ground far above the river", () => {
	const flow = world.rivers.flow
	const baseline = computeOnSmallPlanet({
		elevationKm: world.elevation_km,
		flowMonthly: world.rivers.flow_monthly,
	})
	const raised = Float32Array.from(world.elevation_km, (z, r) =>
		flow[r] >= Q_MIN ? z : ABOVE_ALL_RIVERS_KM,
	)
	const lifted = computeOnSmallPlanet({
		elevationKm: raised,
		flowMonthly: world.rivers.flow_monthly,
	})
	let floodplainBefore = 0
	for (let r = 0; r < baseline.length; r++) {
		if (flow[r] >= Q_MIN) continue
		if (baseline[r] > 0) floodplainBefore++
		expect(lifted[r]).toBe(0)
	}
	expect(floodplainBefore).toBeGreaterThan(0)
})

it("scores rivers with a strong seasonal peak above steady ones", () => {
	const { flow } = world.rivers
	const n = flow.length
	const monthly = new Float32Array(12 * n)
	for (let m = 0; m < 12; m++)
		for (let r = 0; r < n; r++) {
			const peaky = r % 2 === 0 && m === 0
			monthly[m * n + r] = flow[r] * (peaky ? 4 : 1)
		}
	const risk = computeOnSmallPlanet({
		elevationKm: world.elevation_km,
		flowMonthly: monthly,
	})
	let peakySum = 0
	let peakyCount = 0
	let steadySum = 0
	let steadyCount = 0
	for (let r = 0; r < n; r++) {
		if (!world.isLand[r] || flow[r] < Q_MIN) continue
		if (r % 2 === 0) {
			peakySum += risk[r]
			peakyCount++
		} else {
			steadySum += risk[r]
			steadyCount++
		}
	}
	expect(peakyCount).toBeGreaterThan(0)
	expect(steadyCount).toBeGreaterThan(0)
	expect(peakySum / peakyCount).toBeGreaterThan(1.5 * (steadySum / steadyCount))
})

it("scores confined valleys below plains at equal discharge", () => {
	const { flow } = world.rivers
	const n = flow.length
	const topography = Uint8Array.from({ length: n }, (_, r) =>
		r % 2 === 0 ? CLASSIFICATION.topoMountain : CLASSIFICATION.topoFlat,
	)
	const risk = computeOnSmallPlanet({
		elevationKm: world.elevation_km,
		flowMonthly: world.rivers.flow_monthly,
		topography,
	})
	let mountainSum = 0
	let mountainCount = 0
	let flatSum = 0
	let flatCount = 0
	for (let r = 0; r < n; r++) {
		if (!world.isLand[r] || flow[r] < Q_MIN) continue
		if (r % 2 === 0) {
			mountainSum += risk[r]
			mountainCount++
		} else {
			flatSum += risk[r]
			flatCount++
		}
	}
	expect(mountainCount).toBeGreaterThan(0)
	expect(flatCount).toBeGreaterThan(0)
	expect(mountainSum / mountainCount).toBeLessThan(0.3 * (flatSum / flatCount))
})

it("exposes flood risk to the hover panel", () => {
	const region = world.floodRisk!.findIndex((value) => value > 0)
	expect(region).toBeGreaterThanOrEqual(0)
	const serialized = { ...world } as unknown as Parameters<
		typeof getHoverHazards
	>[1]
	const hover = getHoverHazards({ region } as never, serialized)
	expect(hover?.flood).toBe(world.floodRisk![region])
	expect(
		getHoverHazards(
			{ region } as never,
			{
				...serialized,
				floodRisk: undefined,
			} as never,
		)?.flood,
	).toBe(0)
})

it("persists the flood sub-mode and falls back for unknown values", () => {
	expect(
		parseStoredViewPrefs(JSON.stringify({ dangerSubMode: "flood" }))
			?.dangerSubMode,
	).toBe("flood")
	expect(
		parseStoredViewPrefs(JSON.stringify({ dangerSubMode: "nonsense" }))
			?.dangerSubMode,
	).toBe("earthquake")
})
