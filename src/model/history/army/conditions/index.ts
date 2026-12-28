import { VEGETATION } from "@/model/climate/classification/vegetation"
import type {
	ArmyConditions,
	ArmyRealmParams,
	GoodsParams,
	LandParams,
	LandShares,
	ProvinceParams,
	Signal,
	TraitShare,
	TraitSharesParams,
} from "@/model/history/army/conditions/types"
import { CULTURE_TRADITIONS } from "@/model/history/sim/culture/traditions"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import { TERRAIN } from "@/model/history/sim/engine/terrain"
import { GOVERNMENT } from "@/model/history/sim/nations/government"
import { RELIGION_TENETS } from "@/model/history/sim/religion/tenets"
import { TENET_CATALOG } from "@/model/history/sim/religion/tenets/catalog"
import { MATH } from "@/model/shared/math/core"
import { GOODS } from "@/model/society/economy/goods"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import type { GovernmentFamily, GovernmentType } from "@/model/society/types"

const ELEPHANTS = "elephants"
const OCEAN_ACCESS = 2
const TRIBAL_LAND = 0.5
const OPEN_VEGETATION = new Set(["grasslands", "sparse"])
const WOODED_VEGETATION = new Set(["woods", "forest"])
const WARM_CLIMATES = new Set(["subtropical", "tropical"])
const SNOW_CLIMATES = new Set(["arctic", "subarctic", "boreal"])
const LARGE_POPULATION = { from: 2e6, to: 40e6 }
const SMALL_POPULATION = { from: 1e6, to: 1e5 }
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

const FAMILY_REASONS: Record<GovernmentFamily, string> = {
	tribal: "Chiefs lead their own people to war",
	monarchy: "The crown keeps soldiers of its own",
	republic: "Citizens of a republic arm themselves",
	theocracy: "The clergy rule and pay the soldiers",
	colonial: "A colony has few soldiers from home",
}

const GOVERNMENT_REASONS: Partial<Record<GovernmentType, string>> = {
	feudal_monarchy: "Lords hold their land in return for armed service",
	elective_monarchy: "Great lords bring their own followers",
	absolute_monarchy: "The crown pays its army and answers to no one",
	oligarchic_republic: "Ruling houses would rather hire than arm their rivals",
	dynastic_signoria: "The ruling house trusts hired captains over citizens",
	presidential_republic: "Voters prefer an army of volunteers",
	parliamentary_republic: "Parliament prefers an army of volunteers",
	military_junta: "Officers rule, and the army comes first",
	one_party_state: "The party drafts whom it needs",
	theocracy: "The clergy rule and bless its fighters",
	imperial_cult: "Its ruler is sacred",
	monastic_state: "A religious order rules, and its members bear arms",
	chartered_company: "The company buys soldiers as it buys ships",
}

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
}: TraitSharesParams): Map<number, TraitShare> {
	const people = new Map<number, number>()
	let total = 0
	for (const province of provinces) {
		const group = assignment[province]
		const population = frame.provincePopulation[province]
		if (group < 0 || !(population > 0)) continue
		people.set(group, (people.get(group) ?? 0) + population)
		total += population
	}
	const shares = new Map<number, TraitShare>()
	const byPeople = [...people].sort((a, b) => b[1] - a[1] || a[0] - b[0])
	for (const [group, population] of byPeople)
		for (let slot = 0; slot < slots; slot++) {
			const trait = traits[group * slots + slot]
			if (trait === undefined || trait === CULTURE_TRADITIONS.none) continue
			const entry = shares.get(trait) ?? { share: 0, leader: group }
			entry.share += population / total
			shares.set(trait, entry)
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

function percent(value: number): string {
	return `${Math.max(1, Math.round(value * 100))}%`
}

function of(realm: ArmyRealmParams): ArmyConditions {
	const { world, frame, nation, economy, provinces } = realm
	const land = landShares({ realm, provinces })
	const abroad = landShares({ realm, provinces: neighbors(realm) })
	const goods = goodsMade({ realm })
	const signals = new Map<string, Signal>()
	const live = (place: string) => (value: number) =>
		`${percent(value)} of its people live ${place}`
	const landReasons: Array<[keyof LandShares, (value: number) => string]> = [
		["open", live("on open grassland")],
		["woods", live("in woodland")],
		["jungle", live("in jungle")],
		["desert", live("in desert")],
		["hills", live("in hills or on plateaus")],
		["mountains", live("in mountains")],
		["marsh", live("in marshland")],
		["snow", live("where winters are long and snowy")],
		["coast", live("by the sea")],
		["farmers", live("by farming")],
		["herders", live("by herding")],
		["foragers", live("by hunting and gathering")],
		["camels", live("in desert and keep herds")],
	]
	for (const [key, reason] of landReasons)
		signals.set(`land:${key}`, { value: land[key], reason: reason(land[key]) })
	signals.set("land:urban", {
		value: MATH.clamp01(land.urban / FULLY_URBAN),
		reason: `${percent(land.urban)} of its people live in towns`,
	})
	for (const [good, reason] of [
		["iron", "It mines its own iron"],
		["petroleum", "It has its own oil"],
	])
		signals.set(`land:${good}`, { value: Number(goods.has(good)), reason })
	signals.set("land:elephants", {
		value: Number(goods.has(ELEPHANTS)),
		reason: "Elephants live in its lands",
	})
	signals.set("abroad:herders", {
		value: abroad.herders,
		reason: "Herders beyond its borders ride for pay",
	})
	signals.set("abroad:horses", {
		value: abroad.horses,
		reason: "Horses are raised beyond its borders",
	})
	signals.set("abroad:mountains", {
		value: abroad.mountains,
		reason: "Mountain people live beyond its borders",
	})

	const family =
		GOVERNMENT_CATALOG.entries[nation.government as GovernmentType]?.family ??
		"monarchy"
	signals.set(`family:${family}`, { value: 1, reason: FAMILY_REASONS[family] })
	signals.set(`government:${nation.government}`, {
		value: 1,
		reason:
			GOVERNMENT_REASONS[nation.government as GovernmentType] ??
			FAMILY_REASONS[family],
	})

	const { cultureTraditions, religionTenets } = world
	if (cultureTraditions) {
		const nameOf = (id: number) =>
			frame.cultures.find((row) => row.id === id)?.name ?? "local"
		for (const [trait, { share, leader }] of traitShares({
			realm,
			assignment: frame.provinceCulture,
			traits: cultureTraditions.traditions,
			slots: CULTURE_TRADITIONS.slots,
		})) {
			const { key, label } = TRADITION_CATALOG.entries[trait]
			signals.set(`tradition:${key}`, {
				value: share,
				reason: `${nameOf(leader)} tradition: ${label}`,
			})
		}
		for (const [trait, { share, leader }] of traitShares({
			realm,
			assignment: frame.provinceCulture,
			traits: cultureTraditions.ethos,
			slots: 1,
		})) {
			const { key, label } = TRADITION_CATALOG.ethoses[trait]
			signals.set(`ethos:${key}`, {
				value: share,
				reason: `${nameOf(leader)} ethos: ${label}`,
			})
		}
	}
	if (religionTenets)
		for (const [trait, { share, leader }] of traitShares({
			realm,
			assignment: frame.provinceReligion,
			traits: religionTenets.tenets,
			slots: RELIGION_TENETS.perReligion,
		})) {
			const { key, label } = TENET_CATALOG.entries[trait]
			const faith = frame.religions.find((row) => row.id === leader)?.name
			signals.set(`tenet:${key}`, {
				value: share,
				reason: `${faith ?? "Local"} tenet: ${label}`,
			})
		}

	const { treasury, treasurySafe, ships } = economy
	const mainPeople = mainCultureShare(realm)
	const size = (value: number) => Math.log(Math.max(1, value))
	const between = ({ from, to }: { from: number; to: number }) =>
		MATH.clamp01((size(land.population) - size(from)) / (size(to) - size(from)))
	signals.set("realm:large", {
		value: between(LARGE_POPULATION),
		reason: "A large realm can keep and pay specialists",
	})
	signals.set("realm:small", {
		value: between(SMALL_POPULATION),
		reason: "A small realm cannot keep many soldiers idle",
	})
	signals.set("realm:rich", {
		value: treasurySafe > 0 ? MATH.clamp01(treasury / treasurySafe) : 0,
		reason: "Its treasury is full",
	})
	signals.set("realm:debt", {
		value: Number(treasury < 0),
		reason: "Its treasury is empty",
	})
	signals.set("realm:war", {
		value: Number(
			frame.wars.some(
				(war) =>
					war.attackers.includes(nation.id) ||
					war.defenders.includes(nation.id),
			),
		),
		reason: "It is at war",
	})
	signals.set("realm:ships", {
		value: MATH.clamp01(ships / FULL_FLEET),
		reason: "It has a fleet",
	})
	signals.set("realm:mixed", {
		value: 1 - mainPeople,
		reason: `${percent(1 - mainPeople)} of its people belong to other cultures`,
	})

	const horses =
		land.horses *
		MATH.clamp01(
			MOUNTED.base +
				MOUNTED.open * land.open +
				MOUNTED.herders * land.herders +
				MOUNTED.horseGoods * Number(goods.has("horses")) +
				MOUNTED.horseBreeders *
					(signals.get("tradition:horse_breeder")?.value ?? 0) +
				MOUNTED.jungle * land.jungle +
				MOUNTED.mountains * land.mountains +
				MOUNTED.woods * land.woods,
		)
	signals.set("land:horses", {
		value: horses,
		reason: "Its land feeds horses",
	})
	return {
		techLevel: frame.provinceTechLevel[nation.capitalProvince],
		tribal: land.tribal,
		mounted: Math.max(horses, land.camels) / MOUNTED.typical,
		signals,
	}
}

export const ARMY_CONDITIONS = { of }
