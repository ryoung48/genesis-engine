import { DEPOSIT_CONFIG } from "@/model/geography/terrain/deposit-config"
import { COMMODITIES } from "@/model/geography/terrain/deposits/commodities"
import { VEC3 } from "@/model/shared/math/vec3"
import { GOODS } from "@/model/society/economy/goods"
import type {
	CraftsParams,
	CraftTown,
	CraftTownsParams,
	LocationGoods,
	LocationGoodsParams,
	MiningLevelParams,
	NearestTownsParams,
	RawGoods,
	RawGoodsParams,
	SharesParams,
} from "@/model/society/economy/location-goods/types"
import { SETTLEMENT_TUNING } from "@/model/society/settlement-tuning"

const G = GOODS.all.length
const WILD_GAME = GOODS.byKey("wild_game")
const CRAFTS = new Set(GOODS.made)
const OCEAN_ACCESS = 2

// A deposit is mined from the moderate grade up.
const MIN_GRADE = DEPOSIT_CONFIG.grades[1]
const ORES = GOODS.all.flatMap((good) =>
	good.ores.map((ore) => ({
		good: good.index,
		commodity: COMMODITIES.index[ore],
	})),
)

// Design value: a city makes one craft, and one more for each doubling.
const CRAFT_STEP = 2
// Design value: rare crafts need a town of this many times the size a city
// starts at. Christaller (1933): the dearer and rarer a good, the larger the
// centre that sells it.
const RARE_CITY_SIZES = 4
// Christaller (1933): each centre of a central-place lattice has six
// neighbours of the same order.
const NEIGHBOUR_COUNT = 6
// Design values: what a missing material and each near town already making the
// craft leave of its chance when a town chooses, and how many times rarer than
// an everyday craft a rare one is kept.
const MISSING_MATERIAL = 0.1
const SAME_AS_NEIGHBOUR = 0.5
const RARITY = 4

// The location draw already leaves out goods the leading provinces do not trade
// yet; an ore also waits until someone in reach can mine it.
function yields(params: RawGoodsParams): Uint8Array {
	const { provinces, locations, material, deposits } = params
	const { techLevel, leaderLevel, numRegions } = params
	const { count, locationProvince, regionLocation } = locations
	const result = new Uint8Array(count * G)
	for (let l = 0; l < count; l++) {
		const good = GOODS.byLabel[material[l]]
		if (good >= 0) result[l * G + good] = 1
	}
	if (!deposits) return result
	const { rows } = deposits
	for (let region = 0; region < numRegions; region++) {
		const l = regionLocation[region]
		if (l < 0) continue
		const province = locationProvince[l]
		if (province < 0 || provinces.desolate[province]) continue
		for (const { good, commodity } of ORES)
			if (
				!result[l * G + good] &&
				GOODS.traded({ good, techLevel: techLevel[province], leaderLevel }) &&
				COMMODITIES.richness({ rows, numRegions, region, commodity }) >=
					MIN_GRADE
			)
				result[l * G + good] = 1
	}
	return result
}

// Each location makes the good the fewest other locations yield. On a coarse
// mesh some locations hold no land and make nothing.
function raw(params: RawGoodsParams): RawGoods {
	const { provinces, locations } = params
	const { count, locationProvince, size } = locations
	const found = yields(params)
	const spread = new Int32Array(G)
	for (let i = 0; i < found.length; i++) spread[i % G] += found[i]
	const byRarity = GOODS.all
		.map((good) => good.index)
		.sort((a, b) => spread[a] - spread[b] || a - b)
	const good = new Int8Array(count).fill(-1)
	for (let l = 0; l < count; l++) {
		const province = locationProvince[l]
		if (province < 0 || provinces.desolate[province] || size[l] === 0) continue
		good[l] = byRarity.find((g) => found[l * G + g]) ?? WILD_GAME
		found[l * G + good[l]] = 1
	}
	return { yields: found, good }
}

function locationsOf({ locations, provinces }: RawGoodsParams): number[][] {
	const result = Array.from({ length: provinces.count }, (): number[] => [])
	locations.locationProvince.forEach((province, l) => {
		if (province >= 0 && !provinces.desolate[province] && locations.size[l] > 0)
			result[province].push(l)
	})
	return result
}

// Cities of states, largest first, each with the locations it makes crafts in:
// its own, then the nearest in the province. One location always stays raw
// unless the city's is the only one.
function craftTowns(params: CraftTownsParams): CraftTown[] {
	const { locations, provinces, sovereign, urbanPopulation, r_xyz } = params
	const { settlementRegions, byProvince, leaderLevel } = params
	const { cityMin } = SETTLEMENT_TUNING.at({ leaderLevel })
	return Array.from({ length: provinces.count }, (_, province) => province)
		.filter(
			(p) =>
				byProvince[p].length > 0 &&
				sovereign[p] >= 0 &&
				urbanPopulation[p] >= cityMin,
		)
		.sort((a, b) => urbanPopulation[b] - urbanPopulation[a] || a - b)
		.map((province): CraftTown => {
			const own = byProvince[province]
			const region = settlementRegions[province]
			const at = VEC3.at({
				xyz: r_xyz,
				cell: region >= 0 ? region : locations.seeds[own[0]],
			})
			const town = region >= 0 ? locations.regionLocation[region] : own[0]
			const nearness = (l: number) =>
				l === town
					? Number.POSITIVE_INFINITY
					: VEC3.dot({
							a: at,
							b: VEC3.at({ xyz: r_xyz, cell: locations.seeds[l] }),
						})
			const count =
				1 +
				Math.floor(
					Math.log(urbanPopulation[province] / cityMin) / Math.log(CRAFT_STEP),
				)
			return {
				province,
				sites: own
					.toSorted((a, b) => nearness(b) - nearness(a) || a - b)
					.slice(0, Math.max(1, Math.min(count, own.length - 1))),
				crafts: [],
			}
		})
}

// Sweeps out from each town along x, until a farther step alone is longer than
// the way to its sixth neighbour.
function nearestTowns({
	towns,
	seeds,
	r_xyz,
}: NearestTownsParams): CraftTown[][] {
	const at = towns.map(({ province }) =>
		VEC3.at({ xyz: r_xyz, cell: seeds[province] }),
	)
	const byX = Array.from(towns.keys()).sort((a, b) => at[a][0] - at[b][0])
	const near = towns.map((): CraftTown[] => [])
	byX.forEach((town, start) => {
		const [x, y, z] = at[town]
		const best: number[] = []
		const distances: number[] = []
		for (const step of [-1, 1])
			for (let i = start + step; i >= 0 && i < byX.length; i += step) {
				const [ox, oy, oz] = at[byX[i]]
				const worst =
					best.length < NEIGHBOUR_COUNT
						? Number.POSITIVE_INFINITY
						: distances[NEIGHBOUR_COUNT - 1]
				if ((ox - x) ** 2 >= worst) break
				const distance = (ox - x) ** 2 + (oy - y) ** 2 + (oz - z) ** 2
				if (distance >= worst) continue
				let k = best.length
				while (k > 0 && distances[k - 1] > distance) k--
				best.splice(k, 0, byX[i])
				distances.splice(k, 0, distance)
				best.length = Math.min(best.length, NEIGHBOUR_COUNT)
				distances.length = best.length
			}
		near[town] = best.map((i) => towns[i])
	})
	return near
}

// Fills one craft per town a round, largest town first, so one round's crafts
// are materials for the next. Each town takes the craft that is least made in
// the world so far, passing over ones its market lacks materials for or near
// towns make. Rare crafts are kept rarer, and come after a great city's first.
function crafts({
	raw: { yields: found, good },
	towns,
	near,
	locationProvince,
	markets,
	waterAccess,
	urbanPopulation,
	techLevel,
	leaderLevel,
}: CraftsParams): Int8Array {
	const result = good.slice()
	const rareMin =
		RARE_CITY_SIZES * SETTLEMENT_TUNING.at({ leaderLevel }).cityMin
	const materials = new Map<number, Uint8Array>()
	for (let l = 0; l < good.length; l++) {
		const market = good[l] >= 0 ? markets[locationProvince[l]] : -1
		if (market < 0) continue
		const has = materials.get(market) ?? new Uint8Array(G)
		for (let g = 0; g < G; g++) if (found[l * G + g]) has[g] = 1
		materials.set(market, has)
	}
	const makers = new Int32Array(G)
	const rounds = Math.max(0, ...towns.map(({ sites }) => sites.length))
	for (let round = 0; round < rounds; round++)
		towns.forEach(({ province, sites, crafts: made }, i) => {
			if (round >= sites.length) return
			const has = materials.get(markets[province])
			let best = -1
			let bestScore = 0
			for (const g of GOODS.made) {
				const { rare, coastal, inputs } = GOODS.all[g]
				if (
					made.includes(g) ||
					(rare && (round === 0 || urbanPopulation[province] < rareMin)) ||
					(coastal && waterAccess[province] !== OCEAN_ACCESS) ||
					!GOODS.traded({
						good: g,
						techLevel: techLevel[province],
						leaderLevel,
					})
				)
					continue
				let score = 1 / (1 + (rare ? RARITY : 1) * makers[g])
				for (const group of inputs)
					if (!has || !group.some((input) => has[input]))
						score *= MISSING_MATERIAL
				for (const other of near[i])
					if (other.crafts.includes(g)) score *= SAME_AS_NEIGHBOUR
				if (score > bestScore) {
					best = g
					bestScore = score
				}
			}
			if (best < 0) return
			made.push(best)
			makers[best]++
			result[sites[round]] = best
			if (has) has[best] = 1
		})
	return result
}

// Townspeople make the crafts, split evenly; everyone else works the raw
// locations, split by their land. With only one kind, all people make it.
function shares({
	good,
	byProvince,
	size,
	population,
	urbanPopulation,
}: SharesParams): Float32Array {
	const result = new Float32Array(byProvince.length * G)
	byProvince.forEach((locations, p) => {
		const making = locations.filter((l) => CRAFTS.has(good[l]))
		const working = locations.filter((l) => !CRAFTS.has(good[l]))
		const land = working.reduce((sum, l) => sum + size[l], 0)
		const urban =
			population[p] > 0 ? Math.min(1, urbanPopulation[p] / population[p]) : 0
		const crafted = making.length === 0 ? 0 : working.length === 0 ? 1 : urban
		for (const l of making) result[p * G + good[l]] += crafted / making.length
		for (const l of working)
			result[p * G + good[l]] += ((1 - crafted) * size[l]) / land
	})
	return result
}

// Farmers and herders dig what the leading provinces can, as they grow any crop
// the leaders trade: Bronze Age Europe mined copper with villages and no states
// (O'Brien 2015). Among foragers, miners follow trade: a province digs what the
// most advanced province of its market can.
function miningLevel({
	markets,
	techLevel,
	leaderLevel,
	wayOfLife,
}: MiningLevelParams): Float32Array {
	const best = new Map<number, number>()
	markets.forEach((market, p) => {
		if (market >= 0 && techLevel[p] > (best.get(market) ?? 0))
			best.set(market, techLevel[p])
	})
	return techLevel.map((own, p) =>
		wayOfLife && wayOfLife.farm[p] + wayOfLife.herd[p] > wayOfLife.forage[p]
			? leaderLevel
			: (best.get(markets[p]) ?? own),
	)
}

function assign(params: LocationGoodsParams): LocationGoods {
	const { provinces, locations, r_xyz } = params
	const byProvince = locationsOf(params)
	const towns = craftTowns({ ...params, byProvince })
	const good = crafts({
		...params,
		raw: raw({ ...params, techLevel: miningLevel(params) }),
		locationProvince: locations.locationProvince,
		towns,
		near: nearestTowns({ towns, seeds: provinces.seeds, r_xyz }),
	})
	return {
		good,
		shares: shares({ ...params, good, byProvince, size: locations.size }),
	}
}

export const LOCATION_GOODS = {
	raw: (params: RawGoodsParams): Int8Array => raw(params).good,
	assign,
}
