import type {
	ColonyContext,
	ColonyContextInit,
	EmpireContext,
	EmpireContextInit,
	EvaluateParams,
	PlanetContext,
	SituationContext,
	WeightParams,
} from "@/model/starreach/conditions/types"
import { TABLES } from "@/model/starreach/tables"
import type { Comparator, IntelCategory, Predicate } from "@/model/starreach/tables/types"
import type { Relation } from "@/model/starreach/conditions/types"

const DEPOSIT_ROWS = new Map(TABLES.deposits().deposits.map((row) => [row.id, row])) // M45
const STRATEGIC_CATEGORY = "rare" // M45: deposits of category deposit_cat_rare_resource (volatile motes, exotic gases, zro) are the strategic resources

function compare(left: number, cmp: Comparator, right: number): boolean {
	if (cmp === "=") return left === right
	if (cmp === "<") return left < right
	if (cmp === ">") return left > right
	if (cmp === "<=") return left <= right
	if (cmp === ">=") return left >= right
	return left !== right
}

function planetLeaf(predicate: Predicate, planet: PlanetContext): boolean {
	switch (predicate.op) {
		case "planet-class":
			return planet.planetClass === predicate.value
		case "climate":
			return planet.climate === predicate.value
		case "planet-size":
			return compare(planet.size, predicate.cmp, predicate.value)
		case "num-moons":
			return compare(planet.moons, predicate.cmp, predicate.value)
		case "num-features":
			return compare(planet.features.length, predicate.cmp, predicate.value)
		case "free-districts":
			return compare(planet.freeDistricts[predicate.district] ?? 0, predicate.cmp, predicate.value)
		case "has-feature":
			return planet.features.includes(predicate.value)
		case "has-deposit":
			return planet.deposits.includes(predicate.value)
		case "has-station-deposit": // M45
			return planet.deposits.some((id) => DEPOSIT_ROWS.get(id)?.station === predicate.value)
		case "has-strategic-deposit": // M45
			return planet.deposits.some((id) => DEPOSIT_ROWS.get(id)?.category === STRATEGIC_CATEGORY) === predicate.value
		case "deposit-count": // M45
			return compare(planet.deposits.length, predicate.cmp, predicate.value)
		case "system-planets": // M45
			return compare(planet.systemPlanets, predicate.cmp, predicate.value)
		case "home-system":
			return planet.homeSystem === predicate.value
		case "home-cluster":
			return planet.homeCluster === predicate.value
		case "is-star":
			return planet.isStar === predicate.value
		case "asteroid":
			return planet.asteroid === predicate.value
		case "in-nebula":
			return planet.inNebula === predicate.value
		case "is-moon":
			return planet.isMoon === predicate.value
		case "has-moon":
			return planet.hasMoon === predicate.value
		case "colonizable":
			return planet.colonizable === predicate.value
		case "primary-star":
			return planet.primaryStar === predicate.value
		default:
			return false
	}
}

const INTEL_LEVELS = TABLES.espionage().levels

function relationOf(empire: EmpireContext, who: "from" | "prev"): Relation | null {
	return who === "from" ? (empire.from?.toward ?? null) : empire.prev
}

function relationLeaf(predicate: Extract<Predicate, { op: "relation" }>, empire: EmpireContext): boolean {
	const relation = relationOf(empire, predicate.who)
	if (relation === null) return false
	const held = predicate.check === "same" ? relation.same : predicate.check === "rival" ? relation.rival : predicate.check === "contact" ? relation.contact : relation.atWar
	return held === predicate.value
}

function empireLeaf(predicate: Predicate, empire: EmpireContext): boolean {
	switch (predicate.op) {
		case "country-type":
			return empire.countryType === predicate.value
		case "from":
			return empire.from !== null && evaluate({ predicate: predicate.arg, context: empire.from.context })
		case "any-peer":
			return empire.peers(predicate.scope).some((peer) => evaluate({ predicate: predicate.arg, context: peer }))
		case "relation":
			return relationLeaf(predicate, empire)
		case "overlord":
			return empire.overlord !== null && evaluate({ predicate: predicate.arg, context: empire.overlord })
		case "is-target":
			return empire.targets.includes(predicate.value)
		case "has-agreement":
			return empire.agreements.includes(predicate.value)
		case "max-crime":
			return compare(empire.maxCrime, predicate.cmp, predicate.value)
		case "syndicate-office":
			return empire.syndicateOffice === predicate.value
		case "income":
			return compare(empire.monthlyIncome[predicate.resource] ?? 0, predicate.cmp, predicate.value)
		case "has-resource":
			return compare(empire.stockpile[predicate.resource] ?? 0, predicate.cmp, predicate.value)
		case "has-edict":
			return empire.edicts.includes(predicate.value)
		case "has-deficit":
			return empire.deficits.includes(predicate.value)
		case "naval-used":
			return compare(empire.navalUsed, predicate.cmp, predicate.value)
		case "owned-species":
			return empire.speciesViews.some((view) => predicate.values.includes(view[predicate.field]))
		case "relative-power":
			return empire.prev !== null && compare(empire.prev.power[predicate.category], predicate.cmp, predicate.level)
		case "intel-level": {
			const relation = empire.from?.toward
			const row = relation === undefined ? undefined : INTEL_LEVELS[relation.intel]
			return row !== undefined && compare(row[predicate.category as IntelCategory], predicate.cmp, predicate.value)
		}
		case "has-ethic":
			return empire.ethics.includes(predicate.value)
		case "has-authority":
			return empire.authority === predicate.value
		case "has-civic":
			return empire.civics.includes(predicate.value)
		case "has-valid-civic":
			return empire.validCivics.includes(predicate.value)
		case "has-origin":
			return empire.origin === predicate.value
		case "has-technology":
			return empire.techs.includes(predicate.value)
		case "has-tradition":
			return empire.traditions.includes(predicate.value)
		case "has-ascension-perk":
			return empire.ascensionPerks.includes(predicate.value)
		case "has-policy-flag":
			return empire.policyFlags.includes(predicate.value)
		case "has-trait":
			return empire.traits.includes(predicate.value)
		case "species-archetype":
			return empire.archetype === predicate.value
		case "species-class":
			return empire.speciesClass === predicate.value
		case "ideal-class":
			return empire.idealClass === predicate.value
		case "num-tradition-trees":
			return compare(empire.traditions.filter((mark) => mark.endsWith("-adopt")).length, predicate.cmp, predicate.value)
		case "num-ascension-perks":
			return compare(empire.ascensionPerks.length, predicate.cmp, predicate.value)
		case "is-subject":
			return empire.isSubject === predicate.value
		case "at-war":
			return empire.atWar === predicate.value
		case "valid-personality":
			return empire.validPersonality === predicate.value
		case "has-expansion-plan":
			return empire.expansionPlan === predicate.value
		case "multi-species":
			return empire.speciesViews.length > 1 === predicate.value
		case "has-pre-sapients":
			return empire.preSapients === predicate.value
		case "num-rivals":
			return compare(empire.numRivals, predicate.cmp, predicate.value)
		case "num-waystation-pacts":
			return compare(empire.waystationPacts, predicate.cmp, predicate.value)
		case "has-federation":
			return empire.hasFederation === predicate.value
		case "gestalt":
			return (empire.authorityKind === "hive" || empire.authorityKind === "machine") === predicate.value
		case "machine-empire":
			return (empire.authorityKind === "machine") === predicate.value
		case "poor-habitability-border": // M50
			return empire.poorHabitabilityBorder === predicate.value
		case "poor-habitability-owned":
			return empire.poorHabitabilityOwned === predicate.value
		case "hive-empire":
			return (empire.authorityKind === "hive") === predicate.value
		case "megacorp":
			return (empire.authorityKind === "megacorp") === predicate.value
		case "regular-empire":
			return (empire.authorityKind === "regular" || empire.authorityKind === "megacorp") === predicate.value
		case "ruler-ethic":
			return empire.rulerEthic === predicate.value
		case "council-ethic":
			return empire.councilEthics.includes(predicate.value)
		case "ruler-in-empire":
			return empire.rulerInEmpire === predicate.value
		case "nomadic": // M37
			return empire.nomadic === predicate.value
		case "built-megastructure":
			return empire.builtMegastructure === predicate.value
		case "resolution-flag":
			return empire.resolutionFlags.includes(predicate.value)
		case "resolution-active":
			return empire.activeResolutions.includes(predicate.value)
		case "has-personality":
			return empire.personality === predicate.value
		case "prefers-weapon":
			return empire.weaponPreference === predicate.value
		case "ship-role":
			return empire.shipRoles.includes(predicate.value)
		case "armor-ratio":
			return compare(empire.armorRatio, predicate.cmp, predicate.value)
		case "shields-ratio":
			return compare(empire.shieldsRatio, predicate.cmp, predicate.value)
		case "has-behaviour":
			return empire.behaviours.includes(predicate.value)
		case "community-member":
			return empire.inCommunity === predicate.value
		case "community-formed":
			return empire.communityFormed === predicate.value
		case "on-council":
			return empire.onCouncil === predicate.value
		case "is-custodian":
			return empire.galactic.custodian === predicate.value
		case "overlord-neutral":
			return empire.galactic.overlordNeutral === predicate.value
		case "overlord-on-council":
			return empire.galactic.overlordOnCouncil === predicate.value
		case "overlord-emperor":
			return empire.galactic.overlordEmperor === predicate.value
		case "overlord-rank":
			return compare(empire.galactic.overlordRank, predicate.cmp, predicate.value)
		case "crusade-running":
			return empire.galactic.crusadeRunning === predicate.value
		case "khan-relic-satrapy":
			return empire.galactic.khanSatrapies > 0 === predicate.value
		case "contact-fallen":
			return empire.galactic.contactFallen === predicate.value
		case "is-emperor":
			return empire.galactic.emperor === predicate.value
		case "has-custodian":
			return empire.galactic.hasCustodian === predicate.value
		case "has-emperor":
			return empire.galactic.hasEmperor === predicate.value
		case "permanent-councillor":
			return empire.galactic.permanent === predicate.value
		case "in-breach":
			return (empire.galactic.breaches.length > 0) === predicate.value
		case "custodian-extended":
			return empire.galactic.extended === predicate.value
		case "denounced":
			return empire.galactic.denounced === predicate.value
		case "global-flag":
			return empire.galactic.globalFlags.includes(predicate.value)
		case "in-breach-of":
			return empire.galactic.breaches.includes(predicate.value)
		case "years-since-community":
			return compare(empire.galactic.yearsSinceCommunity, predicate.cmp, predicate.value)
		case "community-rank":
			return compare(empire.galactic.rank, predicate.cmp, predicate.value)
		case "imperial-authority":
			return compare(empire.galactic.imperialAuthority, predicate.cmp, predicate.value)
		case "council-size":
			return compare(empire.galactic.councilSize, predicate.cmp, predicate.value)
		case "years-passed":
			return compare(empire.yearsPassed, predicate.cmp, predicate.value)
		case "owned-planets": // M50
			return compare(empire.ownedPlanets, predicate.cmp, predicate.value)
		case "galaxy-percentage": // M41
			return compare(empire.galaxyPercentage, predicate.cmp, predicate.value)
		case "focus-metric":
			return compare(empire.focusMetrics[predicate.name] ?? 0, predicate.cmp, predicate.value)
		case "has-relic": // M29b
			return empire.relics.includes(predicate.value)
		case "has-flag":
			return (empire.flags[predicate.value] ?? 0) > 0
		case "flag-compare": // M42b
			return compare(empire.flags[predicate.flag] ?? 0, predicate.cmp, predicate.value)
		case "owns-building": // M40
			return empire.ownedBuildings.includes(predicate.value)
		case "council-trait":
			return empire.councilTraits.includes(predicate.value)
		default:
			return false
	}
}

function colonyLeaf(predicate: Predicate, colony: ColonyContext): boolean {
	switch (predicate.op) {
		case "is-capital":
			return colony.isCapital === predicate.value
		case "is-homeworld":
			return colony.homeworld === predicate.value
		case "capital-tier":
			return compare(colony.capitalTier, predicate.cmp, predicate.value)
		case "planet-class":
			return colony.planetClass === predicate.value
		case "climate":
			return colony.climate === predicate.value
		case "district-set":
			return colony.districtSets.includes(predicate.value)
		case "num-districts":
			return compare(predicate.district === "any" ? Object.values(colony.districts).reduce((sum, count) => sum + count, 0) : (colony.districts[predicate.district] ?? 0), predicate.cmp, predicate.value)
		case "uncleared-blockers":
			return compare(colony.unclearedBlockers, predicate.cmp, predicate.value)
		case "has-zone":
			return colony.zones.includes(predicate.value)
		case "has-building":
			return colony.buildings.includes(predicate.value)
		case "has-feature":
			return colony.features.includes(predicate.value)
		case "has-deposit":
			return colony.deposits.includes(predicate.value)
		case "system-resource":
			return colony.systemResources.includes(predicate.value)
		case "has-holding":
			return colony.holdings.includes(predicate.value)
		case "has-designation":
			return colony.designation === predicate.value
		case "has-colony-modifier":
			return colony.modifiers.includes(predicate.value)
		case "owner-colony-modifier":
			return colony.ownerModifiers.includes(predicate.value)
		case "has-slaves":
			return colony.hasSlaves === predicate.value
		case "constructing":
			return colony.constructing === predicate.value
		case "planet-size":
			return compare(colony.size, predicate.cmp, predicate.value)
		case "pop-amount":
			return compare(colony.popAmount, predicate.cmp, predicate.value)
		case "free-housing":
			return compare(colony.freeHousing, predicate.cmp, predicate.value)
		case "free-amenities":
			return compare(colony.freeAmenities, predicate.cmp, predicate.value)
		case "planet-crime":
			return compare(colony.crime, predicate.cmp, predicate.value)
		case "planet-devastation":
			return compare(colony.devastation, predicate.cmp, predicate.value)
		case "free-jobs":
			return compare(colony.freeJobs, predicate.cmp, predicate.value)
		case "free-district-slots":
			return compare(colony.freeDistrictSlots, predicate.cmp, predicate.value)
		case "free-building-slots":
			return compare(colony.freeBuildingSlots, predicate.cmp, predicate.value)
		case "has-open-job":
			return colony.openJobs.includes(predicate.value)
		case "building-count":
			return compare(predicate.building === "any" ? colony.buildings.length : colony.buildings.filter((id) => id === predicate.building).length, predicate.cmp, predicate.value)
		default:
			return empireLeaf(predicate, colony.empire)
	}
}

function situationLeaf(predicate: Predicate, situation: SituationContext): boolean {
	switch (predicate.op) {
		case "situation-flag":
			return situation.flags.includes(predicate.value)
		case "situation-approach":
			return situation.approach === predicate.value
		case "situation-stage":
			return situation.stage === predicate.value
		case "has-situation":
			return situation.types.includes(predicate.value)
		case "situation-progress":
			return compare(situation.progress, predicate.cmp, predicate.value)
		default:
			return situation.scope.kind === "colony" ? colonyLeaf(predicate, situation.scope) : empireLeaf(predicate, situation.scope)
	}
}

function evaluate({ predicate, context }: EvaluateParams): boolean {
	switch (predicate.op) {
		case "const":
			return predicate.value
		case "and":
			return predicate.args.every((arg) => evaluate({ predicate: arg, context }))
		case "or":
			return predicate.args.some((arg) => evaluate({ predicate: arg, context }))
		case "not":
			return !evaluate({ predicate: predicate.arg, context })
		default:
			if (context.kind === "situation") return situationLeaf(predicate, context)
			if (context.kind === "planet") return planetLeaf(predicate, context)
			if (context.kind === "colony") return colonyLeaf(predicate, context)
			return empireLeaf(predicate, context)
	}
}

function weight({ weight: spec, context }: WeightParams): number {
	let total = spec.base
	for (const modifier of spec.modifiers) {
		if (!evaluate({ predicate: modifier.when, context })) continue
		if (modifier.moons && context.kind === "planet") total *= context.moons
		if (modifier.factor !== undefined) total *= modifier.factor
		if (modifier.factorVar !== undefined && context.kind === "empire") total *= context.galactic.khanSatrapies
		if (modifier.add !== undefined) total += modifier.add
		if (modifier.addFlag !== undefined && context.kind === "empire") total += (context.flags[modifier.addFlag.flag] ?? 0) * modifier.addFlag.per
	}
	return total
}

function empire(init: EmpireContextInit): EmpireContext {
	return {
		kind: "empire",
		countryType: "default",
		from: null,
		prev: null,
		peers: () => [],
		overlord: null,
		targets: [],
		agreements: [],
		monthlyIncome: {},
		stockpile: {},
		deficits: [],
		edicts: [],
		navalUsed: 0,
		maxCrime: 0,
		syndicateOffice: false,
		speciesViews: [],
		ethics: [],
		authority: "",
		authorityKind: "regular",
		civics: init.civics ?? [],
		validCivics: init.civics ?? [],
		origin: "default",
		techs: [],
		traditions: [],
		ascensionPerks: [],
		policyFlags: [],
		traits: [],
		archetype: "biological",
		speciesClass: "",
		idealClass: "",
		councilTraits: [],
		isSubject: false,
		atWar: false,
		validPersonality: false,
		expansionPlan: false,
		numRivals: 0,
		waystationPacts: 0,
		preSapients: false,
		hasFederation: false,
		rulerEthic: "",
		councilEthics: [],
		rulerInEmpire: true,
		builtMegastructure: false,
		nomadic: false, // M37
		poorHabitabilityBorder: false, // M50
		poorHabitabilityOwned: false,
		resolutionFlags: [],
		galactic: {
			globalFlags: [],
			breaches: [],
			denounced: false,
			custodian: false,
			emperor: false,
			hasCustodian: false,
			hasEmperor: false,
			contactFallen: false,
			khanSatrapies: 0,
			crusadeRunning: false,
			imperialAuthority: 0,
			overlordNeutral: false,
			overlordOnCouncil: false,
			overlordEmperor: false,
			overlordRank: 0,
			extended: false,
			permanent: false,
			rank: 0,
			yearsSinceCommunity: 0,
			councilSize: 0,
		},
		inCommunity: false,
		communityFormed: false,
		onCouncil: false,
		activeResolutions: [],
		personality: "",
		weaponPreference: "",
		shipRoles: [],
		armorRatio: 0,
		shieldsRatio: 0,
		behaviours: [],
		yearsPassed: 0,
		ownedPlanets: 0,
		galaxyPercentage: 0, // M41
		focusMetrics: {},
		relics: [],
		flags: {},
		ownedBuildings: [], // M40
		...init,
	}
}

function colony(init: ColonyContextInit): ColonyContext {
	return {
		kind: "colony",
		isCapital: false,
		homeworld: false,
		capitalTier: 0,
		planetClass: "",
		climate: null,
		districtSets: [],
		districts: {},
		unclearedBlockers: 0,
		zones: [],
		buildings: [],
		features: [],
		deposits: [],
		systemResources: [],
		size: 0,
		designation: "",
		holdings: [],
		modifiers: [],
		ownerModifiers: [],
		hasSlaves: false,
		constructing: false,
		popAmount: 0,
		freeHousing: 0,
		freeAmenities: 0,
		crime: 0,
		devastation: 0,
		freeJobs: 0,
		freeDistrictSlots: 0,
		freeBuildingSlots: 0,
		openJobs: [],
		...init,
	}
}

export const CONDITIONS = { evaluate, weight, empire, colony }
