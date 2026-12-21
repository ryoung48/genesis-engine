import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint" // M31
import { SHROUD_OBJECTIVES } from "@/model/starreach/shroud/objectives"
import { RING_JOBS } from "@/model/starreach/starbases/rings/jobs" // M33
import { CRIME_JOBS } from "@/model/starreach/crime/jobs"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import { ZONES } from "@/model/starreach/colonies/zones"
import { GOVERNMENT } from "@/model/starreach/government"
import { SPECIES } from "@/model/starreach/species"
import type {
	AddJobsParams,
	Colony,
	CapParams,
	ColonyRef,
	DistrictRef,
	DistrictType,
	ExplainColonyParams,
	ExplainGroupParams,
	DamageDevelopmentParams,
	DevelopingParams,
	FoundParams,
	Stratum,
	GroupModsParams,
	HolderParams,
	HousingUseParams,
	JobTable,
	PopsParams,
	SlotParams,
	ZoneSlot,
} from "@/model/starreach/colonies/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TREE } from "@/model/starreach/research/tree"
import type { ExplainLine, JobId, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { CapitalTier, EconomyDistrict } from "@/model/starreach/tables/types"
import { WORLD_DISTRICTS } from "@/model/starreach/worlds/districts"

const ECONOMY = TABLES.economy()
const NEUTRAL_STABILITY = 50
const COLONY_POPS_REQUIRED = ECONOMY.constants[0].colonyPopsRequired
const MIN_HOUSING_USE = 0.1
const HABITAT_CLASS = "habitat"
const NO_OCCUPIER = -1
const DISTRICT_TYPES: readonly DistrictType[] = ["city", "generator", "mining", "farming"]
const ZONE_SLOTS: readonly ZoneSlot[] = ["government", "city-1", "city-2", "minerals", "energy", "food"]
const RURAL_CAP_KEYS = { generator: "generatorCap", mining: "miningCap", farming: "farmingCap" } as const
const SLOT_DISTRICT = new Map<string, string>(ECONOMY.zoneSlots.map((slot) => [slot.id, slot.district]))
const DISTRICT_ROWS = new Map(ECONOMY.districts.map((district) => [district.id, district]))
const CAPITAL_TIERS: readonly CapitalTier[] = ECONOMY.capitalTiers
const CAPITAL_VARIANTS = ECONOMY.capitalVariants
const ENFORCER_SLOT_KEY = "job-slots:enforcer"
const DESIGNATION_ENFORCER_SLOTS = new Map(
	TABLES.designations().designations.flatMap((row) => row.modifiers.filter((entry) => entry.key === ENFORCER_SLOT_KEY).map((entry): [string, number] => [row.id, entry.value])),
)

function emptyJobs(): JobTable {
	const table = {} as JobTable
	for (const job of ECONOMY.jobs) table[job.id as JobId] = 0
	return table
}

function of({ state, colony }: ColonyRef): Colony {
	return state.colonies[colony]!
}

function totalPops({ groups }: PopsParams): number {
	let total = 0
	for (const group of groups) total += group.count
	return total
}

function modifiers({ state, colony }: ColonyRef): ModifierSet {
	return MODIFIERS.remember({
		key: `t${colony}`,
		compute: () =>
			MODIFIERS.merge({
				sets: [
					MODIFIERS.of({ state, scope: { kind: "empire", empire: of({ state, colony }).empire } }),
					MODIFIERS.of({ state, scope: { kind: "colony", colony } }),
				],
			}),
	})
}

function happinessKey(stratum: Stratum) {
	return stratum === "full" ? "citizen-happiness" : stratum === "slave" ? "slave-happiness" : null
}

function groupMods({ state, colony, group, base }: GroupModsParams): ModifierSet {
	const own = MODIFIERS.of({
		state,
		scope: { kind: "group", empire: colony.empire, colony: colony.id, species: group.speciesId, ethic: group.ethic },
	})
	const mods = MODIFIERS.merge({ sets: [base, own] })
	const key = happinessKey(group.stratum)
	if (key && mods[key]) mods.happiness = (mods.happiness ?? 0) + mods[key]
	return mods
}

function explainColony({ state, colony, key }: ExplainColonyParams): ExplainLine[] {
	const techs = state.techs[colony.empire] ?? []
	return [
		...TREE.itemize({ lines: MODIFIERS.explain({ state, scope: { kind: "empire", empire: colony.empire }, key }), techs, key }),
		...TREE.itemize({ lines: MODIFIERS.explain({ state, scope: { kind: "colony", colony: colony.id }, key }), techs, key }),
	]
}

function explainGroup({ state, colony, group, key }: ExplainGroupParams): ExplainLine[] {
	const scope = { kind: "group", empire: colony.empire, colony: colony.id, species: group.speciesId, ethic: group.ethic } as const
	const extra = key === "happiness" && happinessKey(group.stratum)
	return [...explainColony({ state, colony, key }), ...MODIFIERS.explain({ state, scope, key }), ...(extra ? explainGroup({ state, colony, group, key: extra }) : [])]
}

function holder({ colony }: HolderParams): number {
	return colony.occupier === NO_OCCUPIER ? colony.empire : colony.occupier
}

function housingUse({ mods }: HousingUseParams): number {
	return Math.max(MIN_HOUSING_USE, 1 + (mods["housing-use"] ?? 0))
}

function tierRow(tier: number): CapitalTier {
	return CAPITAL_TIERS[tier]!
}

function capital({ state, colony }: ColonyRef): CapitalTier {
	const row = tierRow(of({ state, colony }).capitalTier)
	const active = SECTOR_RECORDS.ofColony({ state, colony })?.modifiers ?? []
	const variant = CAPITAL_VARIANTS.find((entry) => entry.tier === row.tier && active.some((modifier) => modifier.id === entry.modifier))
	if (variant === undefined) return row
	return { ...row, id: variant.id, housing: variant.housing, amenities: variant.amenities, upkeep: variant.upkeep, jobs: variant.jobs }
}

function builtDistricts({ districts }: Pick<Colony, "districts">): number {
	let total = 0
	for (const district of DISTRICT_TYPES) total += districts[district]
	return total
}

function slotsOf({ state, colony, mods }: SlotParams): number {
	const id = classOf({ state, colony })
	const artificial = id === HABITAT_CLASS || id.startsWith("ring-")
	const habitat = (id === HABITAT_CLASS ? (mods["habitat-district-cap"] ?? 0) : artificial ? 0 : (mods["natural-district-cap"] ?? 0)) + (artificial ? (mods["artificial-district-cap"] ?? 0) : 0)
	const total = state.worlds.deposits.districtSlots[of({ state, colony }).body]! + (mods["district-cap"] ?? 0) + (mods[`district-cap-class:${classOf({ state, colony })}`] ?? 0) + habitat
	return Math.max(0, Math.floor(total * (1 + (mods["district-cap-mult"] ?? 0))))
}

function classOf({ state, colony }: ColonyRef): string {
	return state.worlds.bodies.classId[of({ state, colony }).body]!
}

function districtRow({ state, colony, district }: DistrictRef): EconomyDistrict {
	const id = district === "city" ? WORLD_DISTRICTS.cityRow({ classId: classOf({ state, colony }) }) : district
	return DISTRICT_ROWS.get(id)!
}

function limitOf({ state, colony, district, mods }: CapParams): number {
	const entry = of({ state, colony })
	if (!WORLD_DISTRICTS.allowed({ classId: classOf({ state, colony }) }).includes(district)) return 0
	if (district === "city") return slotsOf({ state, colony, mods })
	const base = state.worlds.deposits[RURAL_CAP_KEYS[district]][entry.body]!
	const added = BUILDINGS.capBonus({ colony: entry, district }) + (mods[`district-cap:${district}`] ?? 0)
	return Math.max(0, base + added)
}

function capOf({ state, colony, district, mods }: CapParams): number {
	const entry = of({ state, colony })
	const room = slotsOf({ state, colony, mods }) - (builtDistricts(entry) - entry.districts[district])
	return Math.min(Math.max(0, room), limitOf({ state, colony, district, mods }))
}

function districtLimit({ state, colony, district }: DistrictRef): number {
	return limitOf({ state, colony, district, mods: modifiers({ state, colony }) as Record<string, number | undefined> })
}

function districtUsage({ state, colony }: ColonyRef) {
	const entry = of({ state, colony })
	const slots = slotsOf({ state, colony, mods: modifiers({ state, colony }) as Record<string, number | undefined> })
	const queued = entry.queue.filter((item) => item.kind === "district").length
	const built = builtDistricts(entry)
	return { built, slots, queued, free: slots - built - queued }
}

function freeSlots(ref: ColonyRef): number {
	return districtUsage(ref).free
}

function districtCap({ state, colony, district }: DistrictRef): number {
	return capOf({ state, colony, district, mods: modifiers({ state, colony }) as Record<string, number | undefined> })
}

function districtCaps({ state, colony }: ColonyRef): Record<DistrictType, number> {
	const mods = modifiers({ state, colony }) as Record<string, number | undefined>
	const caps = {} as Record<DistrictType, number>
	for (const district of DISTRICT_TYPES) caps[district] = capOf({ state, colony, district, mods })
	return caps
}

function housing({ state, colony }: ColonyRef): number {
	const entry = of({ state, colony })
	const mods = modifiers({ state, colony }) as Record<string, number | undefined>
	const cityRow = districtRow({ state, colony, district: "city" })
	let total = entry.districts.mining * (mods["district-housing:mining"] ?? 0) + capital({ state, colony }).housing + (mods.housing ?? 0) + entry.districts.city * (mods[`district-housing:${cityRow.id}`] ?? 0)
	for (const district of DISTRICT_TYPES) total += entry.districts[district] * districtRow({ state, colony, district }).housing
	for (const built of entry.buildings) total += BUILDINGS.row(built.id)?.housing ?? 0
	for (const slot of ZONE_SLOTS) {
		const zone = ZONES.row(entry.zones[slot])
		if (zone) total += zone.housing * entry.districts[SLOT_DISTRICT.get(slot) as DistrictType]
	}
	return total * Math.max(0, 1 + (mods["housing-mult"] ?? 0))
}

function addJobs({ table, jobs, times }: AddJobsParams): void {
	for (const [job, amount] of Object.entries(jobs)) table[job as JobId] += amount * times
}

function psionicPops({ state, colony }: ColonyRef): number {
	let total = 0
	for (const group of of({ state, colony }).groups) if (SPECIES.psionic({ species: state.species[group.speciesId]! })) total += group.count
	return total
}

function capacity({ state, colony }: ColonyRef): JobTable {
	const entry = of({ state, colony })
	const table = emptyJobs()
	for (const district of DISTRICT_TYPES) {
		addJobs({ table, jobs: DISTRICT_ROWS.get(district)!.jobs, times: entry.districts[district] })
	}
	for (const slot of ZONE_SLOTS) {
		const zone = ZONES.row(entry.zones[slot])
		if (zone) addJobs({ table, jobs: zone.jobs, times: entry.districts[SLOT_DISTRICT.get(slot) as DistrictType] })
	}
	for (const built of entry.buildings) addJobs({ table, jobs: BUILDINGS.row(built.id)?.jobs ?? {}, times: 1 })
	addJobs({ table, jobs: capital({ state, colony }).jobs, times: 1 })
	table.enforcer += DESIGNATION_ENFORCER_SLOTS.get(SECTOR_RECORDS.ofColony({ state, colony })?.designation ?? "") ?? 0
	addJobs({ table, jobs: CRIME_JOBS.slots({ state, colony }), times: 1 })
	addJobs({ table, jobs: BRANCH_OFFICE_FOOTPRINT.jobs({ state, colony }), times: 1 }) // M31
	addJobs({ table, jobs: RING_JOBS.of({ state, colony }), times: 1 }) // M33
	table.enforcer = Math.max(0, table.enforcer - entry.stability.enforcerCut)
	table.telepath = Math.min(table.telepath, psionicPops({ state, colony }))
	return table
}

function developing({ colony }: DevelopingParams): boolean {
	return colony.development < COLONY_POPS_REQUIRED
}

function damageDevelopment({ colony, stance }: DamageDevelopmentParams): void {
	colony.development = Math.max(0, colony.development - ECONOMY.constants[0].colonyBombardmentDamage * stance)
	for (const group of colony.groups) group.count = colony.development
}

function create({ state, empire, body, pops }: FoundParams): Colony {
	const first = state.governments[empire]?.ethics[0]
	const ethic = first === undefined ? "" : GOVERNMENT.baseEthic({ id: first })
	const colony: Colony = {
		id: state.colonies.length,
		empire,
		body,
		system: state.worlds.bodies.system[body]!,
		groups: [{ speciesId: empire, stratum: "full", ethic, count: pops }],
		districts: { city: 0, generator: 0, mining: 0, farming: 0 },
		zones: { government: "default", "city-1": "", "city-2": "", minerals: "", energy: "", food: "" },
		buildings: [],
		capitalTier: 0,
		ascensionTier: 0,
		occupier: NO_OCCUPIER,
		development: COLONY_POPS_REQUIRED,
		queue: [],
		report: { housing: 0, pops, capacity: emptyJobs(), filled: emptyJobs(), unemployed: [0], openJobs: 0 },
		stability: { amenities: 0, use: 0, ratio: 0, happiness: 0, value: NEUTRAL_STABILITY, groupHappiness: [0], crime: 0, enforcerCut: 0 },
	}
	state.colonies.push(colony)
	SECTOR_RECORDS.sync({ state })
	return colony
}

function found(params: FoundParams): Colony {
	const colony = create(params)
	SHROUD_OBJECTIVES.count({ state: params.state, empire: colony.empire, objective: "establish-colony", amount: 1 })
	return colony
}

export const COLONY = {
	HABITAT_CLASS,
	NO_OCCUPIER,
	DISTRICT_TYPES,
	ZONE_SLOTS,
	of,
	totalPops,
	modifiers,
	groupMods,
	explainColony,
	explainGroup,
	districtCap,
	districtLimit,
	districtRow,
	districtCaps,
	districtUsage,
	freeSlots,
	housing,
	holder,
	housingUse,
	capacity,
	COLONY_POPS_REQUIRED,
	developing,
	damageDevelopment,
	create,
	found,
	tierRow,
	capital,
	emptyJobs,
}
