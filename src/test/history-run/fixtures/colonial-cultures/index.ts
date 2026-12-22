import type { SettleColonialCulturesParams } from "@/model/history/sim/culture/colonial/types"
import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import { NESTED_PARTITION } from "@/model/history/sim/nested-partition"
import type {
	ColonialWorldParams,
	ColonySpec,
} from "@/test/history-run/fixtures/colonial-cultures/types"

const RADIUS_KM = 6371
const START_YEAR = 1700
const PEOPLE = 1000
const HOME_PROVINCES = 101
const HOME_ZONE = 4
const HOME_STEP_KM = 10
const SEED = 7

const COLONY: ColonySpec = {
	provinces: 10,
	density: 0.2,
	isolation: 15_000,
	age: 200,
	zone: HOME_ZONE,
	spacingKm: 10,
	root: -1,
}

// Nation 0 is the colonizer. Every nation is a line of provinces with its own
// culture and heritage; only the first province of a coastal nation has a port.
function world({
	colonies,
}: ColonialWorldParams): SettleColonialCulturesParams {
	const home: ColonySpec = {
		...COLONY,
		provinces: HOME_PROVINCES,
		density: 1,
		isolation: 0,
		spacingKm: HOME_STEP_KM,
	}
	const specs = [home, ...colonies]
	const nationOf = specs.flatMap((spec, nation) =>
		Array.from({ length: spec.provinces }, () => nation),
	)
	const seeds = Int32Array.from(specs, (_, nation) => nationOf.indexOf(nation))
	const count = nationOf.length
	const neighbors: number[][] = nationOf.map((nation, p) =>
		[p - 1, p + 1].filter((other) => nationOf[other] === nation),
	)
	const positionKm = nationOf.map(
		(nation, p) => (p - seeds[nation]) * specs[nation].spacingKm,
	)
	colonies.forEach((spec, k) => {
		if (spec.root < 0) return
		const nation = k + 1
		const last = seeds[spec.root + 1] + specs[spec.root + 1].provinces - 1
		neighbors[last].push(seeds[nation])
		neighbors[seeds[nation]].push(last)
		for (let p = seeds[nation]; nationOf[p] === nation; p++)
			positionKm[p] += positionKm[last] + spec.spacingKm
	})
	const adjOffset = new Int32Array(count + 1)
	neighbors.forEach((list, p) => {
		adjOffset[p + 1] = adjOffset[p] + list.length
	})
	const provinces = {
		count,
		seeds: Int32Array.from(nationOf.keys()),
		adjOffset,
		adjList: Int32Array.from(neighbors.flat()),
	}
	const r_xyz = new Float32Array(count * 3)
	positionKm.forEach((km, p) => {
		r_xyz[3 * p] = Math.cos(km / RADIUS_KM)
		r_xyz[3 * p + 1] = Math.sin(km / RADIUS_KM)
	})
	const colors = GRAPH_PARTITION.generatePartitionColors({
		count: specs.length,
		rng: { random: () => 0.5 } as Parameters<
			typeof GRAPH_PARTITION.generatePartitionColors
		>[0]["rng"],
	})
	const cultures = {
		...NESTED_PARTITION.layerPartition({
			childToGroup: Int32Array.from(nationOf),
			seeds,
			childAdjOffset: provinces.adjOffset,
			childAdjList: provinces.adjList,
			identity: NESTED_PARTITION.identitySeeds({ sources: seeds, seed: SEED }),
			colors,
		}),
		genderSystems: Uint8Array.from(specs, (_, culture) =>
			culture === 0 ? 2 : 0,
		),
		blendSecondary: new Int32Array(count).fill(-1),
		blendWeight: new Float32Array(count),
	}
	const heritageSeeds = Int32Array.from(specs.keys())
	const contactYear = Int32Array.from(
		nationOf,
		(nation) => START_YEAR - specs[nation].age,
	)
	return {
		cultures,
		heritages: NESTED_PARTITION.layerPartition({
			childToGroup: heritageSeeds.slice(),
			seeds: heritageSeeds,
			childAdjOffset: cultures.adjOffset,
			childAdjList: cultures.adjList,
			identity: NESTED_PARTITION.identitySeeds({
				sources: heritageSeeds,
				seed: SEED,
			}),
			colors,
		}),
		nations: {
			seeds,
			assignment: Int32Array.from(nationOf),
			nationColonizer: Int32Array.from(specs, (_, n) => (n === 0 ? -1 : 0)),
		},
		colonyRoot: Int32Array.from(specs, ({ root }, nation) =>
			nation > 0 && root >= 0 ? root + 1 : -1,
		),
		contactYear,
		arrivalYear: contactYear.map(
			(year, p) => year - specs[nationOf[p]].isolation,
		),
		startYear: START_YEAR,
		population: Float32Array.from(
			nationOf,
			(nation) => PEOPLE * specs[nation].density,
		),
		climateZones: Uint8Array.from(nationOf, (nation) => specs[nation].zone),
		provinces,
		waterAccess: Uint8Array.from(nationOf, (nation, p) =>
			p === seeds[nation] && specs[nation].root < 0 ? 2 : 0,
		),
		r_xyz,
		planetRadiusKm: RADIUS_KM,
		seed: SEED,
	}
}

export const COLONIAL_CULTURES_FIXTURE = {
	world,
	colony: COLONY,
	homeProvinces: HOME_PROVINCES,
}
