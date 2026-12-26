import { describe, expect, it } from "vitest"
import { LID_SEDIMENT } from "@/model/geography/lid/sediment"
import type { LidSedimentSettings } from "@/model/geography/lid/sediment/types"
import { LID_SEDIMENT_CONFIG } from "@/model/geography/lid/sediment-config"
import { CRUST } from "@/model/geography/tectonics/crust"
import { SIM_MESH } from "@/model/geography/tectonics/sim-mesh"

const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8]
const EARTH_KM = 6371
const EXHUM_KM = 9
const CRATER_KM = 1200
const ISLAND_HALF_COS = 0.998

const space = SIM_MESH.space(EARTH_KM)
const { r_xyz } = space.mesh
const n = space.mesh.numRegions
const every = Int32Array.from({ length: n }, (_, c) => c)
const sample = { regionOfCell: every, cellOfRegion: every }
const crater = space.nearest({ x: 0.4, y: 0.4, z: 0.82 })
const cells = [...every]
const inland = cells.filter((c) => r_xyz[3 * c + 2] > 0.4)
const island = cells.filter((c) => -r_xyz[3 * c + 2] > ISLAND_HALF_COS)
const belt = inland.filter((c) => Math.abs(r_xyz[3 * c]) < 0.08)
const plain = inland.filter((c) => Math.abs(r_xyz[3 * c]) >= 0.08)

function lay({
	seed,
	settings,
	fresh,
}: {
	seed: number
	settings: Partial<LidSedimentSettings>
	fresh: boolean
}) {
	const crust = CRUST.create(n)
	const land = new Uint8Array(n)
	const heightKm = new Float32Array(n).fill(-3)
	for (const c of [...inland, ...island]) {
		land[c] = 1
		crust.type[c] = CRUST.TYPE.CONTINENT
		crust.exhumKm[c] = EXHUM_KM
		heightKm[c] = 0.2 + Math.max(0, r_xyz[3 * c + 1])
		if (!fresh) continue
		crust.volcType[c] = CRUST.VOLCANIC.TRACK
		crust.volcAt[c] = -5
	}
	for (const c of belt) {
		crust.oroType[c] = CRUST.OROGENY.HIMALAYAN
		crust.oroStart[c] = -40
	}
	LID_SEDIMENT.lay({
		space,
		sample,
		crust,
		seed,
		land,
		heightKm,
		craters: [{ region: crater, diameterKm: CRATER_KM }],
		settings: { ...LID_SEDIMENT_CONFIG.still, ...settings },
	})
	return crust
}

function mean({
	of,
	field,
}: {
	of: number[]
	field: ArrayLike<number>
}): number {
	return of.reduce((sum, c) => sum + field[c], 0) / of.length
}

describe("sediment on drawn worlds", () => {
	it("fills crater floors", () => {
		const bare = lay({ seed: 1, settings: {}, fresh: false })
		const filled = lay({
			seed: 1,
			settings: { craterFillKm: 1.5 },
			fresh: false,
		})
		expect(filled.coverKm[crater]).toBeGreaterThan(bare.coverKm[crater] + 0.5)
	})

	it("leaves fresh lava bare", () => {
		const { coverKm } = lay({ seed: 1, settings: {}, fresh: true })
		expect(Math.max(...inland.map((c) => coverKm[c]))).toBe(0)
	})

	it("keeps how deep each kind wears its own crust", () => {
		const { exhumKm } = lay({ seed: 1, settings: {}, fresh: false })
		expect(inland.every((c) => exhumKm[c] === EXHUM_KM)).toBe(true)
	})

	it("never turns ordinary land into an old island arc", () => {
		for (const seed of SEEDS) {
			const { geoFlags, arcMyr } = lay({ seed, settings: {}, fresh: false })
			expect(inland.some((c) => geoFlags[c] & CRUST.GEO.WAS_ARC)).toBe(false)
			expect(inland.some((c) => arcMyr[c] > 0)).toBe(false)
		}
	})

	it("dates a belt as active or quiet within its span, and lays a foreland beside it", () => {
		const quietMyr = 200
		const lasts = SEEDS.map((seed) => {
			const crust = lay({
				seed,
				settings: { quietMyr, forelandKm: 3 },
				fresh: false,
			})
			expect(new Set(belt.map((c) => crust.oroLast[c])).size).toBe(1)
			expect(
				belt.every(
					(c) =>
						crust.oroStart[c] <=
						crust.oroLast[c] - LID_SEDIMENT_CONFIG.buildMyr + 0.01,
				),
			).toBe(true)
			expect(plain.some((c) => crust.geoFlags[c] & CRUST.GEO.FORELAND)).toBe(
				true,
			)
			return crust.oroLast[belt[0]]
		})
		expect(lasts.some((last) => last === 0)).toBe(true)
		expect(lasts.some((last) => last < 0)).toBe(true)
		expect(Math.min(...lasts)).toBeGreaterThanOrEqual(-quietMyr)
	})

	it("lays limestone in patches, and little of it on small islands", () => {
		const even = lay({
			seed: 1,
			settings: { limestonePatch: 0, islandKm2: 0 },
			fresh: false,
		})
		const patchy = lay({ seed: 1, settings: {}, fresh: false })
		const carb = { of: inland, field: patchy.coverCarb }
		expect(mean(carb)).toBeLessThan(mean({ of: inland, field: even.coverCarb }))
		expect(mean({ of: island, field: patchy.coverKm })).toBeLessThan(
			0.5 * mean({ of: island, field: even.coverKm }),
		)
	})
})
