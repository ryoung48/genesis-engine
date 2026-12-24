import { expect, it } from "vitest"
import { PLACEMENT_PARTITION } from "@/model/history/sim/nations/placement/partition"
import type { GenesisProvinces } from "@/model/society/types"

it("splits toward area targets without exceeding the planned nation count", () => {
	const run = (maxNations: number) => {
		const provinces = {
			count: 2,
			areaKm2: Float32Array.of(10000, 10000),
			desolate: new Uint8Array(2),
			adjOffset: Int32Array.of(0, 1, 2),
			adjList: Int32Array.of(1, 0),
		} as GenesisProvinces
		const assignment = Int32Array.of(0, 0)
		const seeds = [0]
		PLACEMENT_PARTITION.partitionRealms({
			provinces,
			titles: {
				count: 0,
				tier: new Uint8Array(0),
				seat: new Int32Array(0),
				holder: new Int32Array(0),
				regionOf: new Int32Array(4).fill(-1),
			},
			assignment,
			seeds,
			sizes: [2],
			budgets: [0, 2],
			buckets: [
				[2, 100],
				[1, 1],
			],
			areaWeighted: true,
			maxNations,
			habitability: Float32Array.of(1, 1),
			coastal: Uint8Array.of(1, 1),
			agrarian: null,
			leaderLevel: 3.15,
		})
		return { assignment: Array.from(assignment), count: seeds.length }
	}
	expect(run(1)).toEqual({ assignment: [0, 0], count: 1 })
	expect(run(2)).toEqual({ assignment: [0, 1], count: 2 })
})
