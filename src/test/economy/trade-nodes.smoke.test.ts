import { beforeAll, describe, expect, it } from "vitest"
import type { GenesisWorld } from "@/model/pipelines/types"
import { GOODS } from "@/model/society/economy/goods"
import { TRADE_NODES } from "@/model/society/economy/trade-nodes"
import type {
	TradeNetwork,
	TradeNetworkParams,
} from "@/model/society/economy/trade-nodes/types"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import { WORLD_CACHE } from "@/test/history-run/world-cache"
import { DEFAULT_WORLD_PARAMS } from "@/ui/genesis/generation/defaults"

const FORAGER_LEVEL = 0.4
const LEVELS = [2.26, 3.15, 7.8]
const G = GOODS.all.length
const IRON = GOODS.byKey("iron")
const GRAIN = GOODS.byKey("grain")
const SILK = GOODS.byKey("silk")
const CLAY = GOODS.byKey("clay")

function generate(targetTechLevel: number): GenesisWorld {
	return WORLD_CACHE.generate({
		params: {
			...DEFAULT_WORLD_PARAMS,
			seed: 14963991,
			numPoints: 60_000,
			targetTechLevel,
			tideLock: null,
		},
	})
}

function input(world: GenesisWorld): TradeNetworkParams {
	const { provinces, markets, population, urbanPopulation, routes, rivers } =
		world
	if (!provinces || !markets || !population || !urbanPopulation)
		throw new Error("World has no markets")
	return {
		provinces,
		places: provinces.seeds,
		markets,
		population: population.population,
		urbanPopulation,
		routes: routes ? TRANSPORT.packRoutes(routes.routes) : null,
		riverId: rivers.riverId,
		riverVisible: rivers.visible,
		r_xyz: world.mesh.r_xyz,
		planetRadiusKm: world.params.planetRadiusKm,
	}
}

function trade(world: GenesisWorld) {
	const { goodShares, population } = world
	if (!goodShares || !population) throw new Error("World has no goods")
	const network = TRADE_NODES.network(input(world))
	const made = TRADE_NODES.made({
		network,
		goodShares,
		population: population.population,
		techLevel: population.techLevel,
		leaderLevel: world.params.targetTechLevel,
	})
	return {
		network,
		made,
		goodShares,
		flows: TRADE_NODES.flows({ network, made }),
	}
}

// Everything made at the first of the three markets, all of one good.
function onlyFirst(good: number): Float64Array {
	const made = new Float64Array(3 * G)
	made[good] = 100
	return made
}

function total(values: Float64Array): number {
	return values.reduce((sum, value) => sum + value, 0)
}

// Three markets in a row, the last with by far the greatest city.
function row(): TradeNetwork {
	return {
		centers: Int32Array.of(0, 1, 2),
		nodeOf: Int32Array.of(0, 1, 2),
		population: Float64Array.of(100_000, 100_000, 100_000),
		townPopulation: Float64Array.of(1_000, 2_000, 50_000),
		links: [
			{ from: 0, to: 1, roadKm: 100, kind: "land" },
			{ from: 1, to: 2, roadKm: 100, kind: "land" },
		],
	}
}

// Two ports 10 degrees apart with a sea route between them, and a third market in
// the middle whose harbor lies on the way and whose center lies inland.
function ports(inlandDeg: number): TradeNetworkParams {
	const at = (lon: number, lat: number) => {
		const [x, y] = [lon, lat].map((deg) => (deg * Math.PI) / 180)
		return [Math.cos(y) * Math.cos(x), Math.cos(y) * Math.sin(x), Math.sin(y)]
	}
	const sea = (fromProvince: number, toProvince: number) => ({
		fromProvince,
		toProvince,
		kind: 2 as const,
		pathRegions: [fromProvince, toProvince],
	})
	return {
		provinces: {
			count: 4,
			adjOffset: Int32Array.of(0, 0, 0, 1, 2),
			adjList: Int32Array.of(3, 2),
			regionProvince: Int32Array.of(0, 1, 2, 3),
		},
		places: Int32Array.of(0, 1, 2, 3),
		markets: Int32Array.of(0, 1, 2, 2),
		population: Float32Array.of(50_000, 200_000, 100_000, 10_000),
		urbanPopulation: Float32Array.of(1_000, 100_000, 60_000, 0),
		routes: TRANSPORT.packRoutes([sea(0, 1), sea(0, 3), sea(3, 1)]),
		riverId: Int32Array.of(-1, -1, -1, -1),
		riverVisible: Uint8Array.of(0, 0, 0, 0),
		r_xyz: Float32Array.from([
			...at(0, 0),
			...at(10, 0),
			...at(5, inlandDeg),
			...at(5, 0),
		]),
		planetRadiusKm: 6371,
	}
}

describe("trade nodes", () => {
	const worlds: ReturnType<typeof trade>[] = []
	beforeAll(() => {
		for (const level of LEVELS) worlds.push(trade(generate(level)))
	}, 300_000)

	it("has no nodes before there are towns", () => {
		const { network, made } = trade(generate(FORAGER_LEVEL))
		expect(network.centers).toHaveLength(0)
		expect(network.links).toHaveLength(0)
		expect(made).toHaveLength(0)
	}, 120_000)

	it("makes each market one node that holds its center", () => {
		for (const { network } of worlds) {
			expect(network.centers.length).toBeGreaterThan(20)
			network.centers.forEach((center, node) => {
				expect(network.nodeOf[center]).toBe(node)
			})
		}
	})

	it("never lets value run in a circle", () => {
		for (const { network } of worlds) {
			const left = new Set<number>()
			let current = -1
			for (const { from, to } of network.links) {
				if (from !== current) left.add(current)
				current = from
				expect(from).not.toBe(to)
				expect(left.has(from)).toBe(false)
				expect(left.has(to)).toBe(false)
			}
		}
	})

	it("joins nearly every market by road, river and sea", () => {
		for (const { network } of worlds) {
			const linked = new Set(
				network.links.flatMap(({ from, to }) => [from, to]),
			)
			// Before ocean navigation a market across the ocean has no partner.
			expect(linked.size).toBeGreaterThan(network.centers.length * 0.8)
			expect(new Set(network.links.map(({ kind }) => kind))).toEqual(
				new Set(["land", "river", "sea"]),
			)
			for (const { roadKm } of network.links) {
				expect(roadKm).toBeGreaterThan(0)
				expect(Number.isFinite(roadKm)).toBe(true)
			}
		}
	})

	it("stops at a center on the way, unless its center lies far inland", () => {
		const pairs = (inlandDeg: number) =>
			TRADE_NODES.network(ports(inlandDeg)).links.map(
				({ from, to }) => `${from}-${to}`,
			)
		expect(pairs(0.2)).toEqual(["0-2", "2-1"])
		expect(pairs(1)).toContain("0-1")
	})

	it("brings value to the greatest cities", () => {
		for (const { network, flows } of worlds) {
			const passing = Array.from(network.centers, (_, node) =>
				total(flows.passing.subarray(node * G, (node + 1) * G)),
			)
			const ranked = (values: ArrayLike<number>) =>
				Array.from(values, (_, node) => node).sort(
					(a, b) => values[b] - values[a],
				)
			const tenth = Math.ceil(network.centers.length / 10)
			const busiest = new Set(ranked(passing).slice(0, tenth * 2))
			const greatest = ranked(network.townPopulation).slice(0, tenth)
			expect(
				greatest.filter((node) => busiest.has(node)).length / tenth,
			).toBeGreaterThan(0.5)
		}
	})

	it("never sends on more than a market has", () => {
		for (const { network, flows, made } of worlds) {
			expect(total(flows.passing)).toBeGreaterThan(total(made))
			network.links.forEach(({ from }, i) => {
				for (let g = 0; g < G; g++)
					expect(flows.carried[i * G + g]).toBeLessThanOrEqual(
						flows.passing[from * G + g],
					)
			})
		}
	})

	it("counts every good the locations of a market make, crafts included", () => {
		for (const { network, made, goodShares } of worlds) {
			goodShares.forEach((share, i) => {
				const node = network.nodeOf[Math.floor(i / G)]
				if (node >= 0 && share > 0)
					expect(made[node * G + (i % G)]).toBeGreaterThan(0)
			})
			expect(
				GOODS.made.some((g) =>
					network.centers.some((_, node) => made[node * G + g] > 0),
				),
			).toBe(true)
		}
	})

	it("trades only the food its people leave over", () => {
		const network = row()
		const even = new Float64Array(3 * G)
		for (let node = 0; node < 3; node++) even[node * G + GRAIN] = 100
		expect(total(TRADE_NODES.flows({ network, made: even }).carried)).toBe(0)
		even[GRAIN] = 400
		const { carried } = TRADE_NODES.flows({ network, made: even })
		expect(carried[GRAIN]).toBeGreaterThan(0)
		expect(carried[GRAIN]).toBeLessThan(200)
	})

	it("keeps everyday food off the roads of a generated world", () => {
		for (const { flows } of worlds) {
			const food = total(
				flows.carried.map((value, i) => (GOODS.all[i % G].food ? value : 0)),
			)
			expect(food / total(flows.carried)).toBeLessThan(0.15)
		}
	})

	it("never carries what is dug where it is used", () => {
		const { carried } = TRADE_NODES.flows({
			network: row(),
			made: onlyFirst(CLAY),
		})
		expect(total(carried)).toBe(0)
	})

	it("keeps more value where towns are and loses bulky goods sooner", () => {
		const iron = TRADE_NODES.flows({
			network: row(),
			made: onlyFirst(IRON),
		})
		const silk = TRADE_NODES.flows({
			network: row(),
			made: onlyFirst(SILK),
		})
		expect(iron.passing[IRON]).toBe(100)
		expect(iron.passing[G + IRON]).toBe(iron.carried[IRON])
		expect(silk.passing[2 * G + SILK]).toBeGreaterThan(
			iron.passing[2 * G + IRON] * 1.3,
		)
	})
})
