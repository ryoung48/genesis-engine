import { DEPOSIT_CONFIG } from "@/model/geography/terrain/deposit-config"
import { COMMODITIES } from "@/model/geography/terrain/deposits/commodities"
import { SYSTEMS } from "@/model/geography/terrain/deposits/systems"
import { GOODS } from "@/model/society/economy/goods"
import type {
	MiningLevelParams,
	NearestParams,
	Ore,
	OreAtParams,
	ProvinceGoodsParams,
	RawGoods,
	RawGoodsParams,
	TownGoodsParams,
} from "@/model/society/economy/province-goods/types"
import { SETTLEMENT_TUNING } from "@/model/society/settlement-tuning"

const G = GOODS.all.length
const TIMBER = GOODS.byKey("timber")
const NAVAL_SUPPLIES = GOODS.byKey("naval_supplies")
const GAME = GOODS.byKey("game")
const OCEAN_ACCESS = 2
const BYTE = 255

// A deposit is mined from the moderate grade up.
const MIN_GRADE = DEPOSIT_CONFIG.grades[1]
const ORES: readonly Ore[] = GOODS.all.flatMap((good) =>
	good.ores.map((ore) => {
		const commodity = COMMODITIES.index[ore]
		return {
			good: good.index,
			commodity,
			sources: COMMODITIES.list[commodity].sources
				.filter(([system]) => good.systems.includes(system))
				.map(([system, weight]) => ({ row: SYSTEMS.index[system], weight })),
		}
	}),
)

// A town makes goods for the world from twice the size a city starts at; a
// cutoff at once the size left the most settled regions with no raw goods.
const TOWN_CITY_SIZES = 2
// Christaller (1933): each centre of a central-place lattice has six
// neighbours of the same order.
const NEIGHBOUR_COUNT = 6
// Design values: what a missing material and each near town already making the
// good leave of its price when a town chooses.
const MISSING_MATERIAL = 0.35
const SAME_AS_NEIGHBOUR = 0.5

// A good that counts only some of its ore's deposit systems is as rich as the
// best of those: oil and gas share a commodity but form at different depths.
function richness({ ore, rows, numRegions, region }: OreAtParams): number {
	const { commodity, sources } = ore
	if (sources.length === 0)
		return COMMODITIES.richness({ rows, numRegions, region, commodity })
	return sources.reduce(
		(best, { row, weight }) =>
			Math.max(best, (weight * rows[row * numRegions + region]) / BYTE),
		0,
	)
}

// The location draw already leaves out goods the leading provinces do not trade
// yet; an ore also waits until someone in reach can mine it.
function yields(params: RawGoodsParams): Uint8Array {
	const { provinces, locations, material, deposits } = params
	const { techLevel, leaderLevel } = params
	const result = new Uint8Array(provinces.count * G)
	for (let l = 0; l < locations.count; l++) {
		const good = GOODS.byLabel[material[l]]
		const province = locations.locationProvince[l]
		if (good >= 0 && province >= 0) result[province * G + good] = 1
	}
	if (!deposits) return result
	const { rows } = deposits
	const { numRegions } = params
	for (let region = 0; region < numRegions; region++) {
		const l = locations.regionLocation[region]
		if (l < 0) continue
		const province = locations.locationProvince[l]
		if (province < 0 || provinces.desolate[province]) continue
		for (const ore of ORES) {
			const { good } = ore
			if (
				!result[province * G + good] &&
				GOODS.traded({ good, techLevel: techLevel[province], leaderLevel }) &&
				richness({ ore, rows, numRegions, region }) >= MIN_GRADE
			)
				result[province * G + good] = 1
		}
	}
	return result
}

// The good of the largest location that drew a fallback label, for provinces
// that yield nothing else.
function fallbacks({
	provinces,
	locations,
	material,
}: RawGoodsParams): Int8Array {
	const good = new Int8Array(provinces.count).fill(GAME)
	const size = new Int32Array(provinces.count)
	for (let l = 0; l < locations.count; l++) {
		const drawn = GOODS.fallbackByLabel[material[l]]
		const province = locations.locationProvince[l]
		if (drawn < 0 || province < 0 || locations.size[l] <= size[province])
			continue
		good[province] = drawn
		size[province] = locations.size[l]
	}
	return good
}

// Each province is known for the good the fewest other provinces have.
function raw(params: RawGoodsParams): RawGoods {
	const { provinces, leaderLevel, waterAccess } = params
	const P = provinces.count
	const found = yields(params)
	const spread = new Int32Array(G)
	for (let i = 0; i < found.length; i++) spread[i % G] += found[i]
	const byRarity = GOODS.all
		.map((good) => good.index)
		.sort((a, b) => spread[a] - spread[b] || a - b)
	const fallback = fallbacks(params)
	const good = new Int8Array(P).fill(-1)
	const outfitsShips = GOODS.traded({
		good: NAVAL_SUPPLIES,
		techLevel: leaderLevel,
		leaderLevel,
	})
	for (let p = 0; p < P; p++) {
		if (provinces.desolate[p]) continue
		const rarest = byRarity.find((g) => found[p * G + g])
		good[p] = rarest ?? fallback[p]
		if (outfitsShips && good[p] === TIMBER && waterAccess[p] === OCEAN_ACCESS)
			good[p] = NAVAL_SUPPLIES
		found[p * G + good[p]] = 1
	}
	return { yields: found, good }
}

function nearest({ town, settled, seeds, r_xyz }: NearestParams): number[] {
	const a = seeds[town] * 3
	const near: number[] = []
	const dots: number[] = []
	for (const other of settled) {
		const b = seeds[other] * 3
		const dot =
			r_xyz[a] * r_xyz[b] +
			r_xyz[a + 1] * r_xyz[b + 1] +
			r_xyz[a + 2] * r_xyz[b + 2]
		if (near.length === NEIGHBOUR_COUNT && dot <= dots[NEIGHBOUR_COUNT - 1])
			continue
		let at = near.length
		while (at > 0 && dots[at - 1] < dot) at--
		near.splice(at, 0, other)
		dots.splice(at, 0, dot)
		near.length = Math.min(near.length, NEIGHBOUR_COUNT)
		dots.length = near.length
	}
	return near
}

// Largest town first, each takes the dearest good after the discounts for
// materials its market lacks and for near towns that already make it.
function townGoods({
	raw: { yields: found, good },
	towns,
	markets,
	techLevel,
	leaderLevel,
	seeds,
	r_xyz,
}: TownGoodsParams): Int8Array {
	const result = good.slice()
	const materials = new Map<number, Uint8Array>()
	for (let p = 0; p < good.length; p++) {
		if (markets[p] < 0) continue
		const has = materials.get(markets[p]) ?? new Uint8Array(G)
		for (let g = 0; g < G; g++) if (found[p * G + g]) has[g] = 1
		materials.set(markets[p], has)
	}
	const settled: number[] = []
	for (const town of towns) {
		const has = materials.get(markets[town])
		const near = nearest({ town, settled, seeds, r_xyz })
		let best = -1
		let bestScore = 0
		for (const g of GOODS.made) {
			if (!GOODS.traded({ good: g, techLevel: techLevel[town], leaderLevel }))
				continue
			let score = GOODS.price({ good: g, leaderLevel })
			for (const group of GOODS.all[g].inputs)
				if (!has || !group.some((input) => has[input]))
					score *= MISSING_MATERIAL
			for (const other of near)
				if (result[other] === g) score *= SAME_AS_NEIGHBOUR
			if (score > bestScore) {
				best = g
				bestScore = score
			}
		}
		if (best < 0) continue
		result[town] = best
		settled.push(town)
	}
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

function assign(params: ProvinceGoodsParams): Int8Array {
	const { provinces, sovereign, urbanPopulation, leaderLevel } = params
	const minimum =
		TOWN_CITY_SIZES * SETTLEMENT_TUNING.at({ leaderLevel }).cityMin
	const towns = Int32Array.from({ length: provinces.count }, (_, p) => p)
		.filter(
			(p) =>
				!provinces.desolate[p] &&
				sovereign[p] >= 0 &&
				urbanPopulation[p] >= minimum,
		)
		.sort((a, b) => urbanPopulation[b] - urbanPopulation[a] || a - b)
	return townGoods({
		...params,
		raw: raw({ ...params, techLevel: miningLevel(params) }),
		towns,
	})
}

export const PROVINCE_GOODS = {
	raw: (params: RawGoodsParams): Int8Array => raw(params).good,
	assign,
}
