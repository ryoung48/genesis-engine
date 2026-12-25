import { describe, expect, it } from "vitest"
import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { DISEASE_DISPLAY } from "@/ui/genesis/shared/disease-display"
import { getAvailablePopulationModes } from "@/ui/genesis/shared/population-mode-availability"

const PLAGUE = 0

const MINOR = 0

const MAJOR = 1

const APOCALYPTIC = 2

interface FrameParams {
	disease?: number
	tier?: number
	progress?: number
	aftermath?: number
}

function frame({
	disease = -1,
	tier = MAJOR,
	progress = 0,
	aftermath = 0,
}: FrameParams): WorldFrame {
	return {
		provinceDisease: Int32Array.of(disease),
		provinceDiseaseTier: Uint8Array.of(tier),
		provinceDiseaseProgress: Float32Array.of(progress),
		provinceDiseaseAftermath: Float32Array.of(aftermath),
		diseases: [{ id: 0, key: "plague", name: "Plague", color: [160, 30, 45] }],
	} as unknown as WorldFrame
}

function color(params: FrameParams) {
	return DISEASE_DISPLAY.provinceColor({ frame: frame(params), province: 0 })
}

function distance(a: number[], b: number[]): number {
	return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

describe("disease map color", () => {
	const healthy = color({})

	it("leaves healthy land neutral", () => {
		expect(healthy).toEqual([0.62, 0.6, 0.54])
	})

	it("shows an outbreak the moment it starts and strongest mid-outbreak", () => {
		const start = distance(healthy, color({ disease: PLAGUE, progress: 0 }))
		const mid = distance(healthy, color({ disease: PLAGUE, progress: 0.5 }))
		const late = distance(healthy, color({ disease: PLAGUE, progress: 0.95 }))
		expect(start).toBeGreaterThan(0.05)
		expect(mid).toBeGreaterThan(start)
		expect(mid).toBeGreaterThan(late)
	})

	it("draws larger tiers stronger", () => {
		const strength = (tier: number) =>
			distance(healthy, color({ disease: PLAGUE, tier, progress: 0.5 }))
		expect(strength(MINOR)).toBeLessThan(strength(MAJOR))
		expect(strength(MAJOR)).toBeLessThan(strength(APOCALYPTIC))
	})

	it("keeps an aftermath weaker than any active outbreak", () => {
		const aftermath = distance(healthy, color({ aftermath: 1 }))
		const weakestActive = distance(
			healthy,
			color({ disease: PLAGUE, tier: MINOR, progress: 0 }),
		)
		expect(aftermath).toBeGreaterThan(0)
		expect(aftermath).toBeLessThan(weakestActive)
		expect(distance(healthy, color({ aftermath: 0.5 }))).toBeLessThan(aftermath)
	})
})

describe("disease hover", () => {
	function hover(params: FrameParams) {
		return DISEASE_DISPLAY.hover({ frame: frame(params), province: 0 })
	}

	it("names the tier, disease and months left", () => {
		expect(hover({ disease: PLAGUE, tier: MAJOR, progress: 0.5 })?.value).toBe(
			"Major plague · 3 months left",
		)
		expect(hover({ disease: PLAGUE, tier: MAJOR, progress: 0.99 })?.value).toBe(
			"Major plague · 1 month left",
		)
	})

	it("explains an aftermath and stays empty for healthy land", () => {
		expect(hover({ aftermath: 0.4 })?.value).toBe(
			"Depopulated by a recent outbreak",
		)
		expect(hover({})).toBeNull()
	})
})

describe("disease mode availability", () => {
	const world = {} as SerializedGenesisWorld

	it("is offered when the frame carries diseases", () => {
		expect(getAvailablePopulationModes({ world, frame: frame({}) })).toContain(
			"disease",
		)
	})

	it("is withheld for frames without diseases and for no frame", () => {
		const bare = { ...frame({}), diseases: [] } as unknown as WorldFrame
		expect(getAvailablePopulationModes({ world, frame: bare })).not.toContain(
			"disease",
		)
		expect(getAvailablePopulationModes({ world, frame: null })).not.toContain(
			"disease",
		)
	})
})
