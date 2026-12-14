import { GOODS } from "@/model/society/economy/goods"
import { MARKETS } from "@/model/society/economy/markets"
import { SETTLEMENT_TIER } from "@/model/society/economy/settlement-tier"
import { CRAFTS } from "@/model/society/economy/trade-profile/crafts"
import { IMPORTS } from "@/model/society/economy/trade-profile/imports"
import type {
	ImportEntry,
	ImportReason,
	ImportScope,
} from "@/model/society/economy/trade-profile/imports/types"
import { SUPPLY } from "@/model/society/economy/trade-profile/supply"
import type {
	ExportEntry,
	ExportSource,
	IsStateParams,
	ProvinceListParams,
	RawExportsParams,
	TradeProfileBuild,
	TradeProfileParams,
} from "@/model/society/economy/trade-profile/types"

// Bairoch (1988): a pre-industrial agricultural surplus supports an urban
// share of about 10-15%; above the top of that range a town imports food.
const FOOD_IMPORT_URBAN_SHARE = 0.15

// Christaller (1933): each centre of a central-place lattice has six
// neighbours of the same order.
const NEIGHBOUR_COUNT = 6

const EXPORT_SOURCES: readonly ExportSource[] = ["raw", "craft"]
const IMPORT_REASONS: readonly ImportReason[] = [
	"food",
	"need",
	"luxury",
	"ingredient",
]
const IMPORT_SCOPES: readonly ImportScope[] = ["market", "outside"]

function isState({ params, province }: IsStateParams): boolean {
	return !params.provinces.desolate[province] && params.sovereign[province] >= 0
}

function foodImporters(params: TradeProfileParams): Uint8Array {
	const { provinces, urbanPopulation, ruralPopulation } = params
	const flag = new Uint8Array(provinces.count)
	for (let p = 0; p < provinces.count; p++) {
		if (urbanPopulation[p] <= 0 || !isState({ params, province: p })) continue
		let rural = ruralPopulation[p]
		for (let k = provinces.adjOffset[p]; k < provinces.adjOffset[p + 1]; k++) {
			const q = provinces.adjList[k]
			if (!provinces.desolate[q] && urbanPopulation[q] <= 0)
				rural += ruralPopulation[q]
		}
		const urban = urbanPopulation[p]
		if (urban / (urban + rural) > FOOD_IMPORT_URBAN_SHARE) flag[p] = 1
	}
	return flag
}

function rawExports({ params, foodImporter }: RawExportsParams): number[][] {
	const { provinces, locations, techLevel, material } = params
	const largest: Map<number, number>[] = Array.from(
		{ length: provinces.count },
		() => new Map(),
	)
	for (let l = 0; l < locations.count; l++) {
		const p = locations.locationProvince[l]
		if (p < 0 || !isState({ params, province: p })) continue
		const g = GOODS.byLabel[material[l]]
		if (g < 0 || techLevel[p] < GOODS.all[g].depositTechLevel) continue
		if (foodImporter[p] && IMPORTS.isStaple(g)) continue
		const size = locations.size[l]
		if ((largest[p].get(g) ?? -1) < size) largest[p].set(g, size)
	}
	return largest.map((goods) =>
		[...goods].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([g]) => g),
	)
}

function build(params: TradeProfileParams): TradeProfileBuild {
	const { provinces, sovereign, urbanPopulation, techLevel } = params
	const P = provinces.count
	const G = GOODS.all.length
	const MAX_SLOTS = CRAFTS.maxSlots

	const foodImporter = foodImporters(params)
	const raw = rawExports({ params, foodImporter })
	const exporter = new Uint8Array(P * G)
	raw.forEach((goods, p) => {
		for (const g of goods) exporter[p * G + g] = 1
	})
	const markets = MARKETS.assign({
		graph: provinces,
		urbanPopulation,
		provinceNation: sovereign,
	})
	const graph = SUPPLY.graph(params)
	const state = SUPPLY.create({ graph, exporter, provinceMarket: markets })

	const tier = Uint8Array.from(urbanPopulation, (urban) =>
		SETTLEMENT_TIER.index(urban),
	)
	const settlementList: number[] = []
	for (let p = 0; p < P; p++)
		if (urbanPopulation[p] > 0 && isState({ params, province: p }))
			settlementList.push(p)
	settlementList.sort(
		(a, b) => urbanPopulation[b] - urbanPopulation[a] || a - b,
	)
	const settlements = Int32Array.from(settlementList)
	const slots = Uint8Array.from(tier, (t, p) =>
		isState({ params, province: p }) ? SETTLEMENT_TIER.slots(t) : 0,
	)
	const crafting = settlements.filter((p) => slots[p] > 0)
	const crafts = CRAFTS.assign({
		state,
		settlements: crafting,
		slots,
		techLevel,
		coastal: Uint8Array.from(provinces.waterAccess, (access) =>
			access === 2 ? 1 : 0,
		),
		neighbours: SUPPLY.neighbours({
			graph,
			settlements: crafting,
			count: NEIGHBOUR_COUNT,
		}),
		neighbourCount: NEIGHBOUR_COUNT,
	})
	const imports = IMPORTS.assign({
		state,
		settlements,
		tier,
		foodImporter,
		techLevel,
		crafts,
	})

	const craftOffset = new Int32Array(P + 1)
	const craftGood: number[] = []
	const exportOffset = new Int32Array(P + 1)
	const exportGood: number[] = []
	const exportSource: number[] = []
	for (let p = 0; p < P; p++) {
		for (let s = 0; s < MAX_SLOTS; s++) {
			const g = crafts.good[p * MAX_SLOTS + s]
			if (g < 0) continue
			craftGood.push(g)
			if (GOODS.all[g].local) continue
			exportGood.push(g)
			exportSource.push(EXPORT_SOURCES.indexOf("craft"))
		}
		craftOffset[p + 1] = craftGood.length
		for (const g of raw[p]) {
			if (GOODS.all[g].local) continue
			exportGood.push(g)
			exportSource.push(EXPORT_SOURCES.indexOf("raw"))
		}
		exportOffset[p + 1] = exportGood.length
	}
	const entryOf = new Map<number, number>()
	for (let p = 0; p < P; p++)
		for (let e = exportOffset[p]; e < exportOffset[p + 1]; e++)
			entryOf.set(p * G + exportGood[e], e)
	const buyers: number[][] = exportGood.map((): number[] => [])
	const importOffset = new Int32Array(P + 1)
	const flat: ImportEntry[] = []
	imports.forEach((entries, p) => {
		for (const entry of entries) {
			flat.push(entry)
			const e = entryOf.get(entry.partner * G + entry.good)
			if (e === undefined)
				throw new Error(`Import partner ${entry.partner} lacks export`)
			buyers[e].push(p)
		}
		importOffset[p + 1] = flat.length
	})
	const exportBuyerOffset = new Int32Array(exportGood.length + 1)
	buyers.forEach((list, e) => {
		exportBuyerOffset[e + 1] = exportBuyerOffset[e] + list.length
	})

	return {
		markets,
		tradeProfiles: {
			tier,
			foodImporter,
			craftOffset,
			craftGood: Uint8Array.from(craftGood),
			exportOffset,
			exportGood: Uint8Array.from(exportGood),
			exportSource: Uint8Array.from(exportSource),
			exportBuyerOffset,
			exportBuyer: Int32Array.from(buyers.flat()),
			importOffset,
			importGood: Uint8Array.from(flat, (entry) => entry.good),
			importReason: Uint8Array.from(flat, (entry) =>
				IMPORT_REASONS.indexOf(entry.reason),
			),
			importPartner: Int32Array.from(flat, (entry) => entry.partner),
			importScope: Uint8Array.from(flat, (entry) =>
				IMPORT_SCOPES.indexOf(entry.scope),
			),
			importDecimas: Float32Array.from(flat, (entry) => entry.decimas),
		},
	}
}

function exportsOf({ profiles, province }: ProvinceListParams): ExportEntry[] {
	const entries: ExportEntry[] = []
	for (
		let e = profiles.exportOffset[province];
		e < profiles.exportOffset[province + 1];
		e++
	)
		entries.push({
			good: profiles.exportGood[e],
			source: EXPORT_SOURCES[profiles.exportSource[e]],
			buyers: Array.from(
				profiles.exportBuyer.subarray(
					profiles.exportBuyerOffset[e],
					profiles.exportBuyerOffset[e + 1],
				),
			),
		})
	return entries
}

function craftsOf({ profiles, province }: ProvinceListParams): number[] {
	return Array.from(
		profiles.craftGood.subarray(
			profiles.craftOffset[province],
			profiles.craftOffset[province + 1],
		),
	)
}

function importsOf({ profiles, province }: ProvinceListParams): ImportEntry[] {
	const entries: ImportEntry[] = []
	for (
		let i = profiles.importOffset[province];
		i < profiles.importOffset[province + 1];
		i++
	)
		entries.push({
			good: profiles.importGood[i],
			reason: IMPORT_REASONS[profiles.importReason[i]],
			partner: profiles.importPartner[i],
			scope: IMPORT_SCOPES[profiles.importScope[i]],
			decimas: profiles.importDecimas[i],
		})
	return entries
}

export const TRADE_PROFILE = {
	build,
	exports: exportsOf,
	crafts: craftsOf,
	imports: importsOf,
	exportSources: EXPORT_SOURCES,
	foodImportUrbanShare: FOOD_IMPORT_URBAN_SHARE,
	neighbourCount: NEIGHBOUR_COUNT,
}
