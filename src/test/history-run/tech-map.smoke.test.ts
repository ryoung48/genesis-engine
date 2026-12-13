import { expect, it } from "vitest"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { techLevelColor } from "@/ui/genesis/shared/colors/tech-level"
import { computeRegionColors } from "@/ui/genesis/shared/region-colors"

it("colours the tech level map from the frame TL when a census exists and from the generated TL otherwise", () => {
	const world = {
		mesh: { numRegions: 3 },
		climate: { temperature_avg: new Float32Array(3) },
		rainfall: { annual: new Float32Array(3) },
		isLand: new Uint8Array([1, 1, 1]),
		elevation: new Float32Array([1, 1, 1]),
		elevation_km: new Float32Array(3),
		provinces: {
			count: 3,
			regionProvince: new Int32Array([0, 1, 2]),
			desolate: new Uint8Array([0, 0, 1]),
		},
		techLevel: new Float32Array([2.5, 4.5, -100]),
		population: { techLevel: new Float32Array([1, 1, 1]) },
		development: new Float32Array([0.9, 0.1, 0]),
	} as unknown as SerializedGenesisWorld
	const input = {
		colorMode: "population",
		populationMode: "techLevel",
		temperatureMonth: -1,
		rainfallMonth: -1,
		dtrMonth: -1,
		currentMonth: -1,
		provinceNation: null as Int32Array | null,
		viewMode: "globe",
		religionMode: "religions",
		depositsView: "commodities",
		tradeGoodsView: "all",
		manufacturesView: "all",
		year: 0,
	} as const
	const frame = computeRegionColors({ ...input, world })
	if (!frame) throw new Error("Tech level produced no colors")
	const close = (actual: ArrayLike<number> | undefined, expected: number[]) =>
		expected.forEach((value, i) => {
			expect(actual?.[i]).toBeCloseTo(value, 5)
		})
	close(frame.slice(0, 3), techLevelColor(2.5))
	close(frame.slice(3, 6), techLevelColor(4.5))
	const generated = computeRegionColors({
		...input,
		world: { ...world, techLevel: undefined },
	})
	close(generated?.slice(0, 3), techLevelColor(1))
})
