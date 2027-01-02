import { VEGETATION } from "@/model/climate/classification/vegetation"
import type {
	ArmyRealmParams,
	GoodsParams,
	LandParams,
	LandShares,
	ProvinceParams,
	TraitSharesParams,
	WealthParams,
} from "@/model/history/army/conditions/types"
import type { ForceConditions } from "@/model/history/force/types"
import { CULTURE_TRADITIONS } from "@/model/history/sim/culture/traditions"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import { TERRAIN } from "@/model/history/sim/engine/terrain"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import { RELIGION_TENETS } from "@/model/history/sim/religion/tenets"
import { TENET_CATALOG } from "@/model/history/sim/religion/tenets/catalog"
import { MATH } from "@/model/shared/math/core"
import { GOODS } from "@/model/society/economy/goods"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import type { GovernmentType } from "@/model/society/types"

const ELEPHANTS = "elephants"
const OCEAN_ACCESS = 2
const TRIBAL_LAND = 0.5
const OPEN_VEGETATION = new Set(["grasslands", "sparse"])
const WOODED_VEGETATION = new Set(["woods", "forest"])
const WARM_CLIMATES = new Set(["subtropical", "tropical"])
const SNOW_CLIMATES = new Set(["arctic", "subarctic", "boreal"])
// In a world of this many people; the bounds grow with the world's population.
const REFERENCE_WORLD = 3e8
const LARGE_POPULATION = { from: 2e6, to: 40e6 }
const SMALL_POPULATION = { from: 1e6, to: 1e5 }
// Revenue per person against the ordinary realm's, in doublings, for a fully rich or poor realm.
const WEALTH_DOUBLINGS = 1.5
const FULLY_URBAN = 0.3
const FULL_FLEET = 100
const MOUNTED = {
	base: 0.2,
	open: 0.45,
	herders: 0.6,
	horseGoods: 0.15,
	horseBreeders: 0.15,
	jungle: -0.5,
	mountains: -0.2,
	woods: -0.1,
	typical: 0.35,
}

const SHOWN_LAND = [
	"open",
	"woods",
	"jungle",
	"desert",
	"hills",
	"mountains",
	"marsh",
	"snow",
	"coast",
	"farmers",
	"herders",
	"foragers",
	"camels",
] as const
const SHOWN_ABROAD = ["herders", "horses", "mountains"] as const

function landShares({ realm, provinces }: LandParams): LandShares {
	const { world, frame, wayOfLife, year } = realm
	const seeds = world.provinces?.seeds
	const shares: LandShares = {
		population: 0,
		open: 0,
		woods: 0,
		jungle: 0,
		desert: 0,
		hills: 0,
		mountains: 0,
		marsh: 0,
		snow: 0,
		coast: 0,
		urban: 0,
		farmers: 0,
		herders: 0,
		foragers: 0,
		horses: 0,
		camels: 0,
		tribal: 0,
	}
	if (!seeds) return shares
	for (const province of provinces) {
		const people = frame.provincePopulation[province]
		if (!(people > 0)) continue
		const region = seeds[province]
		const { topography, vegetation } = TERRAIN.labels({
			topography: world.topography[region],
			vegetation: world.vegetation[region],
		})
		const steep = topography === "mountains"
		const desert = vegetation === "desert"
		const herd = wayOfLife?.herd[province] ?? 0
		const forage = wayOfLife?.forage[province] ?? 0
		const adopted = world.farming?.herdAdoptionYear[province] ?? year
		const herds = adopted <= year
		shares.population += people
		shares.urban += frame.provincePopulationUrban[province]
		shares.farmers += people * (wayOfLife?.farm[province] ?? 1)
		shares.herders += people * herd
		shares.foragers += people * forage
		if (OPEN_VEGETATION.has(vegetation) && !steep && topography !== "marsh")
			shares.open += people
		if (WOODED_VEGETATION.has(vegetation)) shares.woods += people
		if (vegetation === "jungle") shares.jungle += people
		if (desert) shares.desert += people
		if (topography === "hill" || topography === "plateau")
			shares.hills += people
		if (steep) shares.mountains += people
		if (topography === "marsh") shares.marsh += people
		if (SNOW_CLIMATES.has(VEGETATION.climateLabels[world.climateZones[region]]))
			shares.snow += people
		if (world.waterAccess?.[province] === OCEAN_ACCESS) shares.coast += people
		if (herds) shares.horses += people
		if (herds && desert) shares.camels += people
		if (
			herd + forage >= TRIBAL_LAND ||
			frame.provinceTechLevel[province] < GOVERNMENT.tribalFloor
		)
			shares.tribal += people
	}
	if (shares.population === 0) return shares
	const total = shares.population
	for (const key of Object.keys(shares) as Array<keyof LandShares>)
		if (key !== "population") shares[key] /= total
	return shares
}

function neighbors({ world, frame, provinces }: ArmyRealmParams): number[] {
	const graph = world.provinces
	if (!graph) return []
	const own = new Set(provinces)
	const beyond = new Set<number>()
	for (const province of provinces)
		for (
			let edge = graph.adjOffset[province];
			edge < graph.adjOffset[province + 1];
			edge++
		) {
			const other = graph.adjList[edge]
			if (!own.has(other) && frame.provincePopulation[other] > 0)
				beyond.add(other)
		}
	return [...beyond]
}

function traitShares({
	realm: { frame, provinces },
	assignment,
	traits,
	slots,
}: TraitSharesParams): Map<number, number> {
	const people = new Map<number, number>()
	let total = 0
	for (const province of provinces) {
		const group = assignment[province]
		const population = frame.provincePopulation[province]
		if (group < 0 || !(population > 0)) continue
		people.set(group, (people.get(group) ?? 0) + population)
		total += population
	}
	const shares = new Map<number, number>()
	for (const [group, population] of people)
		for (let slot = 0; slot < slots; slot++) {
			const trait = traits[group * slots + slot]
			if (trait === undefined || trait === CULTURE_TRADITIONS.none) continue
			shares.set(trait, (shares.get(trait) ?? 0) + population / total)
		}
	return shares
}

function mainCultureShare({ frame, provinces }: ArmyRealmParams): number {
	const people = new Map<number, number>()
	let total = 0
	for (const province of provinces) {
		const culture = frame.provinceCulture[province]
		const population = frame.provincePopulation[province]
		people.set(culture, (people.get(culture) ?? 0) + population)
		total += population
	}
	return total > 0 ? Math.max(...people.values()) / total : 1
}

function nationPeople({
	frame,
}: Pick<ArmyRealmParams, "frame">): Map<number, number> {
	const people = new Map<number, number>()
	for (let province = 0; province < frame.provinceCount; province++) {
		const nation = frame.provinceNation[province]
		if (nation < 0) continue
		people.set(
			nation,
			(people.get(nation) ?? 0) + frame.provincePopulation[province],
		)
	}
	return people
}

function wealthDoublings({
	realm: { frame, nation, economy },
	people,
}: WealthParams): number {
	if (!frame.economy) return 0
	const { nations, revenue } = frame.economy
	const perHead = Array.from(
		nations,
		(id, index) => revenue[index] / (people.get(id) ?? 0),
	)
		.filter((value) => value > 0 && Number.isFinite(value))
		.sort((a, b) => a - b)
	const ordinary = perHead[Math.floor(perHead.length / 2)]
	const own = economy.revenue / (people.get(nation.id) ?? 0)
	const ratio = own / ordinary
	return ratio > 0 && Number.isFinite(ratio) ? Math.log2(ratio) : 0
}

function warm({ world, province }: ProvinceParams): boolean {
	const region = world.provinces?.seeds[province] ?? 0
	return WARM_CLIMATES.has(VEGETATION.climateLabels[world.climateZones[region]])
}

function goodsMade({ realm: { world, provinces } }: GoodsParams): Set<string> {
	const { locationGoods, locations } = world
	const made = new Set<string>()
	if (!locationGoods || !locations) return made
	const own = new Set(provinces)
	locations.locationProvince.forEach((province, location) => {
		const good = GOODS.all[locationGoods[location]]
		if (!good || !own.has(province)) return
		made.add(good.key)
		if (good.key === "ivory" && warm({ world, province })) made.add(ELEPHANTS)
	})
	return made
}

function of(realm: ArmyRealmParams): ForceConditions {
	const { world, frame, nation, economy, provinces } = realm
	const land = landShares({ realm, provinces })
	const abroad = landShares({ realm, provinces: neighbors(realm) })
	const goods = goodsMade({ realm })
	const signals = new Map<string, number>()
	for (const key of SHOWN_LAND) signals.set(`land:${key}`, land[key])
	signals.set("land:high", land.hills + land.mountains)
	signals.set("land:urban", MATH.clamp01(land.urban / FULLY_URBAN))
	for (const good of ["iron", "petroleum", ELEPHANTS])
		signals.set(`land:${good}`, Number(goods.has(good)))
	for (const key of SHOWN_ABROAD) signals.set(`abroad:${key}`, abroad[key])

	const family =
		GOVERNMENT_CATALOG.entries[nation.government as GovernmentType]?.family ??
		"monarchy"
	signals.set(`family:${family}`, 1)
	signals.set(`government:${nation.government}`, 1)

	const { cultureTraditions, religionTenets } = world
	if (cultureTraditions) {
		for (const [trait, share] of traitShares({
			realm,
			assignment: frame.provinceCulture,
			traits: cultureTraditions.traditions,
			slots: CULTURE_TRADITIONS.slots,
		}))
			signals.set(`tradition:${TRADITION_CATALOG.entries[trait].key}`, share)
		for (const [trait, share] of traitShares({
			realm,
			assignment: frame.provinceCulture,
			traits: cultureTraditions.ethos,
			slots: 1,
		}))
			signals.set(`ethos:${TRADITION_CATALOG.ethoses[trait].key}`, share)
	}
	if (religionTenets)
		for (const [trait, share] of traitShares({
			realm,
			assignment: frame.provinceReligion,
			traits: religionTenets.tenets,
			slots: RELIGION_TENETS.perReligion,
		}))
			signals.set(`tenet:${TENET_CATALOG.entries[trait].key}`, share)

	const { treasury, ships } = economy
	const atWar = frame.wars.some(
		(war) =>
			war.attackers.includes(nation.id) || war.defenders.includes(nation.id),
	)
	const size = (value: number) => Math.log(Math.max(1, value))
	const people = nationPeople({ frame })
	let everyone = 0
	for (const count of people.values()) everyone += count
	const relative = land.population / Math.max(1, everyone / REFERENCE_WORLD)
	const between = ({ from, to }: { from: number; to: number }) =>
		MATH.clamp01((size(relative) - size(from)) / (size(to) - size(from)))
	const wealth = wealthDoublings({ realm, people })
	signals.set("realm:large", between(LARGE_POPULATION))
	signals.set("realm:small", between(SMALL_POPULATION))
	signals.set("realm:rich", MATH.clamp01(wealth / WEALTH_DOUBLINGS))
	signals.set("realm:poor", MATH.clamp01(-wealth / WEALTH_DOUBLINGS))
	signals.set("realm:debt", Number(treasury < 0))
	signals.set("realm:war", Number(atWar))
	signals.set("realm:ships", MATH.clamp01(ships / FULL_FLEET))
	signals.set("realm:mixed", 1 - mainCultureShare(realm))

	const horses =
		land.horses *
		MATH.clamp01(
			MOUNTED.base +
				MOUNTED.open * land.open +
				MOUNTED.herders * land.herders +
				MOUNTED.horseGoods * Number(goods.has("horses")) +
				MOUNTED.horseBreeders * (signals.get("tradition:horse_breeder") ?? 0) +
				MOUNTED.jungle * land.jungle +
				MOUNTED.mountains * land.mountains +
				MOUNTED.woods * land.woods,
		)
	signals.set("land:horses", horses)
	return {
		techLevel: frame.provinceTechLevel[nation.capitalProvince],
		tribal: land.tribal,
		mounted: Math.max(horses, land.camels) / MOUNTED.typical,
		signals,
	}
}

export const ARMY_CONDITIONS = { of }
