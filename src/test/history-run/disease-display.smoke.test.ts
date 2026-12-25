import { describe, expect, it } from "vitest"
import type { WorldFrame } from "@/model/history/world-frame/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { DISEASE_LABELS } from "@/ui/genesis/renderer/disease-overlay/labels"
import { DISEASE_DISPLAY } from "@/ui/genesis/shared/disease-display"

const PLAGUE = 0

const EPIDEMIC = 7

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
		provinceCount: 1,
		provinceCulture: Int32Array.of(0),
		cultures: [{ name: "Varnic" }],
		provinceEpidemic: Int32Array.of(disease < 0 ? -1 : EPIDEMIC),
		epidemics:
			disease < 0
				? []
				: [{ id: EPIDEMIC, diseaseId: disease, tier, originProvince: 0 }],
		provinceDisease: Int32Array.of(disease),
		provinceDiseaseTier: Uint8Array.of(tier),
		provinceDiseaseProgress: Float32Array.of(progress),
		provinceDiseaseAftermath: Float32Array.of(aftermath),
		diseases: [{ id: 0, key: "plague", name: "Plague", color: [160, 30, 45] }],
	} as unknown as WorldFrame
}

function weight(params: FrameParams): number {
	return DISEASE_DISPLAY.tint({ frame: frame(params), province: 0 }).weight
}

describe("disease tint", () => {
	it("leaves the map below healthy land untouched", () => {
		expect(weight({})).toBe(0)
	})

	it("shows an outbreak the moment it starts and strongest mid-outbreak", () => {
		const start = weight({ disease: PLAGUE, progress: 0 })
		const mid = weight({ disease: PLAGUE, progress: 0.5 })
		const late = weight({ disease: PLAGUE, progress: 0.95 })
		expect(start).toBeGreaterThan(0.5)
		expect(mid).toBeGreaterThan(start)
		expect(mid).toBeGreaterThan(late)
	})

	it("draws larger tiers stronger", () => {
		const strength = (tier: number) =>
			weight({ disease: PLAGUE, tier, progress: 0.5 })
		expect(strength(MINOR)).toBeLessThan(strength(MAJOR))
		expect(strength(MAJOR)).toBeLessThan(strength(APOCALYPTIC))
		expect(strength(APOCALYPTIC)).toBeLessThan(1)
	})

	it("keeps an aftermath weaker than any active outbreak", () => {
		const aftermath = weight({ aftermath: 1 })
		expect(aftermath).toBeGreaterThan(0)
		expect(aftermath).toBeLessThan(
			weight({ disease: PLAGUE, tier: MINOR, progress: 0 }),
		)
		expect(weight({ aftermath: 0.5 })).toBeLessThan(aftermath)
	})
})

describe("disease hover", () => {
	function hover(params: FrameParams) {
		return DISEASE_DISPLAY.hover({ frame: frame(params), province: 0 })
	}

	it("names the epidemic, its tier and the months left", () => {
		expect(hover({ disease: PLAGUE, tier: MAJOR, progress: 0.5 })?.value).toBe(
			"Varnic Plague · Major · 3 months left",
		)
		expect(hover({ disease: PLAGUE, tier: MAJOR, progress: 0.99 })?.value).toBe(
			"Varnic Plague · Major · 1 month left",
		)
	})

	it("explains an aftermath and stays empty for healthy land", () => {
		expect(hover({ aftermath: 0.4 })?.value).toBe(
			"Depopulated by a recent outbreak",
		)
		expect(hover({})).toBeNull()
	})
})

describe("disease overlay", () => {
	const RING = 12

	/** A ring of regions around the equator, the first `land` of them in the one province. */
	function ring(land: number): SerializedGenesisWorld {
		const r_xyz = new Float32Array(3 * RING)
		const adjList = new Int32Array(2 * RING)
		for (let region = 0; region < RING; region++) {
			const angle = (2 * Math.PI * region) / RING
			r_xyz.set([Math.cos(angle), Math.sin(angle), 0], 3 * region)
			adjList.set([(region + RING - 1) % RING, (region + 1) % RING], 2 * region)
		}
		return {
			mesh: {
				r_xyz,
				adjList,
				adjOffset: Int32Array.from({ length: RING + 1 }, (_, i) => 2 * i),
			},
			provinces: {
				regionProvince: Int32Array.from({ length: RING }, (_, region) =>
					region < land ? 0 : -1,
				),
			},
		} as unknown as SerializedGenesisWorld
	}

	function overlay(params: FrameParams) {
		return DISEASE_DISPLAY.overlay({ frame: frame(params), world: ring(3) })
	}

	it("marks only the sick land, with its epidemic", () => {
		const sick = overlay({ disease: PLAGUE, progress: 0.5 })
		expect([...(sick?.regionEpidemic ?? [])].slice(0, 4)).toEqual([
			EPIDEMIC,
			EPIDEMIC,
			EPIDEMIC,
			-1,
		])
		expect(sick?.regionSeverity[0]).toBeGreaterThan(0)
		expect(sick?.regionSeverity[3]).toBe(0)
	})

	it("tints only the province's land", () => {
		const { regionTint } = overlay({ disease: PLAGUE }) ?? {}
		expect(regionTint?.[0]).toBeGreaterThan(0)
		expect(regionTint?.[4 * 3]).toBe(0)
	})

	it("keeps an aftermath without outline or name, and is absent on a healthy world", () => {
		const aftermath = overlay({ aftermath: 1 })
		expect(aftermath?.regionEpidemic.every((id) => id < 0)).toBe(true)
		expect(aftermath?.names.size).toBe(0)
		expect(overlay({})).toBeNull()
	})

	it("lays one name over the middle of an outbreak", () => {
		const sick = overlay({
			disease: PLAGUE,
			tier: APOCALYPTIC,
			progress: 0.5,
		})
		if (!sick) throw new Error("expected an overlay")
		const [label, ...others] = DISEASE_LABELS.layout(sick)
		expect(others).toHaveLength(0)
		expect(label.name).toBe("Great Varnic Plague")
		const middle = Math.PI / 6
		expect(label.center.x).toBeCloseTo(Math.cos(middle))
		expect(label.center.y).toBeCloseTo(Math.sin(middle))
	})
})
