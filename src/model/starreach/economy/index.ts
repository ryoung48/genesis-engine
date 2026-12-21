import { SPECIES } from "@/model/starreach/species"
import { MEGASTRUCTURES } from "@/model/starreach/megastructures"
import { ROSTER } from "@/model/starreach/armies/roster"
import { COLONY } from "@/model/starreach/colonies"
import { QUEUE } from "@/model/starreach/colonies/queue"
import { GROWTH } from "@/model/starreach/colonies/growth"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import type { ColonyReport, JobTable, ZoneSlot } from "@/model/starreach/colonies/types"
import type {
	AddEmpireParams,
	AddFlowParams,
	AddJobFlowParams,
	RecordJobParams,
	AutomatedFlowParams,
	AutomationParams,
	ColonyFlowParams,
	DeficitResource,
	EmpireFlowParams,
	EmpireRefParams,
	EmpireStock,
	FillParams,
	FillResult,
	MaintenanceParams,
	GroupAccessParams,
	HomeBodyParams,
	MultParams,
	OutputKeysParams,
	ProducedTradeParams,
	BalanceTermsParams,
	PopTermsParams,
	PopUpkeepParams,
	ResourceId,
	ResourceStock,
	SettleParams,
	StructureUpkeepParams,
	TotalsParams,
} from "@/model/starreach/economy/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { FLAGS } from "@/model/starreach/flags"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { JobId, ModifierKey, ModifierQuery, ModifierSet, ModifierSource, PopCategory } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { ExplainLine } from "@/model/starreach/modifiers/types"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { POLICIES } from "@/model/starreach/politics/policies"
import { TRADE } from "@/model/starreach/trade"
import { JOB_VARIANTS } from "@/model/starreach/economy/job-variants"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.economy()
const CONSTANTS = TABLE.constants[0]

const DEFICITS: readonly DeficitResource[] = ["food", "energy", "consumer-goods", "minerals", "unity", "trade"]
const STOCK_CAPS = CONSTANTS.stockpileCaps
const SPENT = new WeakMap<ResourceStock, ResourceStock>()
const NOMAD_UNCAPPED: readonly ResourceId[] = ["energy", "minerals"] // resource_converters/00_resource_converters.txt nomadic_operational_reserves should_cap = no
const MAINTENANCE_JOB = "entertainer" // the gestalt row is maintenance_drone, is_capped_by_modifier = no (04_gestalt_jobs.txt:2504): idle drones work it
const WILDERNESS_ORIGIN = "wilderness" // 04_gestalt_jobs.txt:2539 is_wilderness_empire = no
const TRADE_JOBS: ReadonlySet<string> = new Set(["clerk", "trader"])
const POP_CATEGORIES: readonly PopCategory[] = ["ruler", "specialist", "worker", "civilian"]
const JOBS = new Map(TABLE.jobs.map((job) => [job.id, job]))
const ACCESS = new Map(TABLES.rights().citizenship.map((row) => [row.id, row.jobCategories as string[]]))
const EXTRA_KEYS = new Map(TABLE.jobs.map((job) => [job.id, RESOURCE_STOCK.RESOURCES.map((resource) => ({ key: `job-extra:${job.id}:${resource}`, resource }))]))
const POP_OUTPUT_KEYS = RESOURCE_STOCK.RESOURCES.map((resource) => ({ key: `pop-output:${resource}`, resource })) // M43: a trait that produces a resource per pop
const JOB_EFFECTS = TABLE.jobs
	.filter((job) => job.modifiers.length > 0)
	.map((job) => ({ id: job.id as JobId, effects: TABLES.sumModifiers(job.modifiers) }))

function spentOf(flows: ResourceStock): ResourceStock {
	let spent = SPENT.get(flows)
	if (spent === undefined) {
		spent = RESOURCE_STOCK.zero()
		SPENT.set(flows, spent)
	}
	return spent
}

function addFlow({ flows, resource, amount }: AddFlowParams): void {
	if (!(resource in flows)) return
	flows[resource as ResourceId] += amount
	if (amount < 0) spentOf(flows)[resource as ResourceId] -= amount
}

function allowed({ stratum, category }: GroupAccessParams): boolean {
	return ACCESS.get(stratum)?.includes(category) ?? false
}

function fill({ colony, capacity }: FillParams): FillResult {
	const remaining = colony.groups.map((group) => group.count)
	const filled: Record<string, number[]> = {}
	for (const job of CONSTANTS.jobPriority) {
		const row = JOBS.get(job)!
		let slots = capacity[job as keyof JobTable]
		const taken = colony.groups.map(() => 0)
		colony.groups.forEach((group, index) => {
			if (slots <= 0 || !allowed({ stratum: group.stratum, category: row.category })) return
			const take = Math.min(slots, remaining[index]!)
			taken[index] = take
			remaining[index]! -= take
			slots -= take
		})
		filled[job] = taken
	}
	colony.groups.forEach((group, index) => {
		if (group.stratum === "trophy") remaining[index] = 0
	})
	return { filled, unemployed: remaining }
}

function withMaintenance({ state, colony, fill: { filled, unemployed } }: MaintenanceParams): Record<string, number[]> {
	const empireType = state.empireTypes[colony.empire]!
	if (!EMPIRE_TYPES.gestalt({ empireType }) || empireType.origin === WILDERNESS_ORIGIN) return filled
	const { category } = JOBS.get(MAINTENANCE_JOB)!
	return { ...filled, [MAINTENANCE_JOB]: filled[MAINTENANCE_JOB]!.map((pops, index) => pops + (allowed({ stratum: colony.groups[index]!.stratum, category }) ? unemployed[index]! : 0)) }
}

function automation({ capacity, mods }: AutomationParams): JobTable {
	const automated = COLONY.emptyJobs()
	for (const job of CONSTANTS.jobPriority) {
		const share = (mods as Record<string, number | undefined>)[`job-automation:${job}`] ?? 0 // M27 automated workforce
		if (share > 0) automated[job as keyof JobTable] = capacity[job as keyof JobTable] * Math.min(share, CONSTANTS.automatedWorkforceMax)
	}
	return automated
}

function automatedFlows({ automated, mods, flows }: AutomatedFlowParams): void {
	for (const job of CONSTANTS.jobPriority) {
		const amount = automated[job as keyof JobTable]
		if (amount <= 0) continue
		const jobs = amount / CONSTANTS.popsPerJob
		const row = JOBS.get(job)!
		for (const [resource, produced] of Object.entries(row.produces)) {
			addFlow({ flows, resource, amount: jobs * produced * outputMult({ mods, job, resource }) })
		}
		for (const { key, resource } of EXTRA_KEYS.get(job)!) {
			const extra = (mods as Record<string, number | undefined>)[key]
			if (extra !== undefined) addFlow({ flows, resource, amount: jobs * extra * outputMult({ mods, job, resource }) })
		}
		for (const [resource, upkeep] of Object.entries(row.upkeep)) {
			addFlow({ flows, resource, amount: -jobs * upkeep * upkeepMult({ mods, job, resource }) })
		}
		addFlow({ flows, resource: "energy", amount: -jobs * (CONSTANTS.automationUpkeep[row.category] ?? 0) })
	}
}

function influential(job: string): boolean {
	return JOBS.get(job)!.category === "ruler" || job === "entertainer" || job === "culture-worker"
}

function outputKeys({ job, resource }: OutputKeysParams): ModifierKey[] {
	const keys: ModifierKey[] = ["job-output:all", `job-output:${job}` as ModifierKey]
	if (influential(job)) keys.push("influential-workforce")
	const category = JOBS.get(job)!.category
	keys.push(`job-output:${category}` as ModifierKey)
	if (job.startsWith("researcher:")) keys.push("job-output:researcher")
	if (TRADE_JOBS.has(job)) keys.push("job-output:trade")
	if (resource === "trade") keys.push("trade-output")
	if (resource === "unity") keys.push("unity-output")
	return keys
}

function outputMult({ mods, job, resource }: MultParams): number {
	const values = mods as Record<string, number | undefined>
	let total = 0
	for (const key of outputKeys({ job, resource })) total += values[key] ?? 0
	return Math.max(0, 1 + total)
}

function upkeepMult({ mods, job, resource }: MultParams): number {
	const values = mods as Record<string, number | undefined>
	let total = (values[`job-upkeep:${job}`] ?? 0) + (values["job-upkeep:all"] ?? 0)
	if (resource === "consumer-goods") total += values["consumer-goods-upkeep"] ?? 0
	return Math.max(0, 1 + total)
}

function totalsOf({ filled }: TotalsParams): JobTable {
	const totals = COLONY.emptyJobs()
	for (const job of CONSTANTS.jobPriority) totals[job as keyof JobTable] = filled[job]!.reduce((sum, value) => sum + value, 0)
	return totals
}

function jobModifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	if (colony === undefined) return {}
	const total: Record<string, number> = {}
	for (const { id, effects } of JOB_EFFECTS) {
		const jobs = colony.report.filled[id] / CONSTANTS.popsPerJob
		if (jobs <= 0) continue
		for (const [key, value] of Object.entries(effects)) total[key] = (total[key] ?? 0) + value * jobs
	}
	return total as ModifierSet
}

const FUND_JOBS = TABLE.jobs.filter((job) => job.fund.length > 0)

function jobFundSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire") return {}
	const civics = state.governments[scope.empire]?.civics ?? []
	let fund = 0
	for (const colony of state.colonies) {
		if (colony.empire !== scope.empire) continue
		for (const job of FUND_JOBS) {
			for (const row of job.fund) if (civics.includes(row.civic)) fund += (colony.report.filled[job.id as JobId] / CONSTANTS.popsPerJob) * row.value
		}
	}
	return fund > 0 ? { "edict-capacity": fund } : {}
}

function emptyCensus(): Record<PopCategory, number> {
	return { ruler: 0, specialist: 0, worker: 0, civilian: 0 }
}

function popUpkeepMult({ mods, robotic }: PopUpkeepParams): number {
	return Math.max(0, 1 + (mods["pop-upkeep"] ?? 0) + (robotic ? (mods["robot-upkeep"] ?? 0) : 0))
}

function popTerms({ mods, census, flows, hedonist, upkeep, byJob }: PopTermsParams): void {
	const values = mods as Record<string, number | undefined>
	const tradeMult = Math.max(0, 1 + (values["trade-output"] ?? 0))
	const upkeepMultiplier = Math.max(0, 1 + (values["consumer-goods-upkeep"] ?? 0)) * upkeep
	for (const category of POP_CATEGORIES) {
		const jobs = census[category] / CONSTANTS.popsPerJob
		addJobFlow({ flows, byJob, job: `pop:${category}`, resource: "trade", amount: jobs * (values[`pop-trade:${category}`] ?? 0) * tradeMult })
		addJobFlow({ flows, byJob, job: `pop:${category}`, resource: "consumer-goods", amount: -jobs * (values[`pop-consumer-goods:${category}`] ?? 0) * upkeepMultiplier })
	}
	const civilianOutput = Math.max(0, 1 + (values["job-output:all"] ?? 0) + (values["trade-output"] ?? 0))
	const civilianJobs = census.civilian / CONSTANTS.popsPerJob
	addJobFlow({ flows, byJob, job: "pop:civilian", resource: "trade", amount: civilianJobs * CONSTANTS.civilianJob.trade * civilianOutput })
	if (!hedonist) return
	const unityOutput = Math.max(0, 1 + (values["job-output:all"] ?? 0) + (values["unity-output"] ?? 0))
	const jobUpkeep = Math.max(0, 1 + (values["consumer-goods-upkeep"] ?? 0))
	addJobFlow({ flows, byJob, job: "pop:civilian", resource: "unity", amount: civilianJobs * CONSTANTS.civilianJob.hedonist.unity * unityOutput })
	addJobFlow({ flows, byJob, job: "pop:civilian", resource: "consumer-goods", amount: -civilianJobs * CONSTANTS.civilianJob.hedonist.consumerGoods * jobUpkeep })
}

function structureUpkeep({ state, colony, flows, mods }: StructureUpkeepParams): void {
	const sources: Record<string, number>[] = [COLONY.capital({ state, colony: colony.id }).upkeep]
	for (const district of COLONY.DISTRICT_TYPES) {
		const upkeep = COLONY.districtRow({ state, colony: colony.id, district }).upkeep
		const scaled: Record<string, number> = {}
		for (const [resource, amount] of Object.entries(upkeep)) scaled[resource] = amount * colony.districts[district]
		sources.push(scaled)
	}
	sources.push(BUILDINGS.conditionalUpkeep({ state, colony })) // M27 clone vats food upkeep
	const buildingEnergy = Math.max(0, 1 + ((mods as Record<string, number | undefined>)["building-upkeep:energy"] ?? 0))
	for (const built of colony.buildings) {
		const upkeep = BUILDINGS.row(built.id)?.upkeep ?? {}
		sources.push("energy" in upkeep ? { ...upkeep, energy: upkeep.energy! * buildingEnergy } : upkeep)
	}
	for (const source of sources) {
		for (const [resource, amount] of Object.entries(source)) addFlow({ flows, resource, amount: -amount })
	}
	const stock = state.stockpiles[colony.empire]!.resources
	for (const built of colony.buildings) {
		const row = BUILDINGS.row(built.id)
		if (row === undefined || row.gate.some((resource) => stock[resource as ResourceId] <= 0)) continue // M27 flat building output
		for (const [resource, amount] of Object.entries(row.produces)) addFlow({ flows, resource, amount })
	}
}

function recordJob({ byJob, job, resource, amount }: RecordJobParams): void {
	if (byJob === undefined || !RESOURCE_STOCK.RESOURCES.includes(resource as ResourceId)) return
	const table = byJob.get(job) ?? RESOURCE_STOCK.zero()
	table[resource as ResourceId] += amount
	byJob.set(job, table)
}

function addJobFlow({ flows, byJob, job, resource, amount }: AddJobFlowParams): void {
	addFlow({ flows, resource, amount })
	recordJob({ byJob, job, resource, amount })
}

function colonyFlows({ state, colony, flows, kind, byJob }: ColonyFlowParams): ColonyReport {
	const gestalt = GESTALT.gestaltKind({ kind }) !== undefined
	const capacity = COLONY.capacity({ state, colony: colony.id })
	const base = COLONY.modifiers({ state, colony: colony.id })
	const automated = automation({ capacity, mods: base })
	const open = COLONY.emptyJobs()
	for (const job of CONSTANTS.jobPriority) open[job as keyof JobTable] = capacity[job as keyof JobTable] - automated[job as keyof JobTable]
	const { filled, unemployed } = fill({ colony, capacity: open })
	const totals = totalsOf({ filled })
	const working = withMaintenance({ state, colony, fill: { filled, unemployed } })
	const variants = JOB_VARIANTS.amounts({ state, colony })
	const hedonist = EMPIRE_TYPES.holds({ state, empire: colony.empire, predicate: CONSTANTS.civilianJob.hedonist.when })
	colony.groups.forEach((group, index) => {
		const mods = COLONY.groupMods({ state, colony, group, base })
		const census = emptyCensus()
		census.civilian = unemployed[index]!
		for (const job of CONSTANTS.jobPriority) {
			const pops = working[job]![index]!
			if (pops <= 0) continue
			census[JOBS.get(job)!.category as PopCategory] += pops
			const jobs = pops / CONSTANTS.popsPerJob
			const row = JOBS.get(job)!
			const terms = GESTALT.jobTerms({ kind, row })
			for (const [resource, amount] of Object.entries(terms.produces)) {
				addJobFlow({ flows, byJob, job, resource, amount: jobs * amount * outputMult({ mods, job, resource }) })
			}
			const variant = variants.get(job)
			if (variant !== undefined) {
				for (const [resource, amount] of Object.entries(variant.produces)) {
					addJobFlow({ flows, byJob, job, resource, amount: jobs * amount * outputMult({ mods, job, resource }) })
				}
				for (const [resource, amount] of Object.entries(variant.upkeep)) {
					addJobFlow({ flows, byJob, job, resource, amount: -jobs * amount * upkeepMult({ mods, job, resource }) })
				}
			}
			for (const { key, resource } of EXTRA_KEYS.get(job)!) {
				const extra = (mods as Record<string, number | undefined>)[key]
				if (extra !== undefined) addJobFlow({ flows, byJob, job, resource, amount: jobs * extra * outputMult({ mods, job, resource }) })
			}
			for (const [resource, amount] of Object.entries(terms.upkeep)) {
				addJobFlow({ flows, byJob, job, resource, amount: -jobs * amount * upkeepMult({ mods, job, resource }) })
			}
			addJobFlow({ flows, byJob, job, resource: "trade", amount: -jobs * ((mods as Record<string, number | undefined>)[`job-trade-upkeep:${job}`] ?? 0) })
		}
		const popType = state.species[group.speciesId]!.archetype
		const upkeep = popUpkeepMult({ mods, robotic: popType === "machine" || popType === "robot" })
		if (!gestalt) popTerms({ mods, census, flows, hedonist, upkeep, byJob })
		else {
			const extra = GESTALT.groupOutput({ state, colony, group })
			if (extra !== undefined) addFlow({ flows, resource: extra.resource, amount: extra.amount * (group.stratum === "trophy" ? Math.max(0, 1 + (mods["influential-workforce"] ?? 0)) : 1) })
		}
		for (const row of SPECIES.primary(state.species[group.speciesId]!).upkeep) {
			const amount = -(group.count / CONSTANTS.popsPerJob) * row.amount * upkeep
			addFlow({ flows, resource: row.resource, amount })
			for (const [category, pops] of Object.entries(census)) recordJob({ byJob, job: `pop:${category}`, resource: row.resource, amount: (amount * pops) / Math.max(1, group.count) })
		}
		for (const { key, resource } of POP_OUTPUT_KEYS) {
			const output = (mods as Record<string, number | undefined>)[key]
			if (output !== undefined && group.stratum !== "undesirable") addFlow({ flows, resource, amount: (group.count / CONSTANTS.popsPerJob) * output })
		}
	})
	automatedFlows({ automated, mods: base, flows })
	structureUpkeep({ state, colony, flows, mods: base })
	const pops = COLONY.totalPops({ groups: colony.groups })
	let capacityTotal = 0
	let filledTotal = 0
	for (const job of CONSTANTS.jobPriority) {
		capacityTotal += capacity[job as keyof JobTable]
		filledTotal += totals[job as keyof JobTable] + automated[job as keyof JobTable]
	}
	return {
		housing: COLONY.housing({ state, colony: colony.id }),
		pops,
		capacity,
		filled: totals,
		unemployed,
		openJobs: capacityTotal - filledTotal,
	}
}

function countryBase({ state, empire }: EmpireRefParams): Record<string, number> {
	const context = EMPIRE_TYPES.context({
		species: state.species[empire]!,
		government: state.governments[empire]!,
		origin: state.empireTypes[empire]!.origin,
	})
	const total: Record<string, number> = {}
	for (const row of CONSTANTS.countryBase) {
		if (!CONDITIONS.evaluate({ predicate: row.when, context })) continue
		for (const [resource, amount] of Object.entries(row.amounts)) total[resource] = (total[resource] ?? 0) + amount
	}
	return total
}

function producedTrade({ stock, colonyTrade }: ProducedTradeParams): number {
	return colonyTrade + stock.stationIncome.trade + stock.starbaseIncome.trade + stock.factionIncome.trade + stock.pactTradeIncome - stock.unrestTradeUpkeep
}

function balanceTerms({ stock, resource, megastructures, armyCost }: BalanceTermsParams): ExplainLine[] {
	const terms: ExplainLine[] = []
	if (resource !== "trade") {
		terms.push({ source: "Stations", kind: "term", value: stock.stationIncome[resource] })
		terms.push({ source: "Starbases", kind: "term", value: stock.starbaseIncome[resource] })
		terms.push({ source: "Factions", kind: "term", value: stock.factionIncome[resource] })
		terms.push({ source: "Megastructures", kind: "term", value: megastructures[resource] })
	}
	terms.push({ source: "Ship upkeep", kind: "term", value: -(stock.shipUpkeep[resource] * stock.navalUpkeepMult) })
	terms.push({ source: "Leader upkeep", kind: "term", value: -stock.leaderUpkeep[resource] })
	terms.push({ source: "Logistic upkeep", kind: "term", value: -stock.logisticUpkeep[resource] })
	terms.push({ source: "Edict upkeep", kind: "term", value: -stock.edictUpkeep[resource] })
	terms.push({ source: "Army upkeep", kind: "term", value: -(stock.armyUpkeep[resource] * armyCost) })
	return terms
}

function empireFlows({ state, empire, flows }: EmpireFlowParams): void {
	const stock = state.stockpiles[empire]!
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	const armyCost = ROSTER.costMult({ state, empire })
	const megastructures = MEGASTRUCTURES.income({ state, empire })
	for (const [resource, amount] of Object.entries(countryBase({ state, empire }))) addFlow({ flows, resource, amount })
	addFlow({ flows, resource: "influence", amount: mods["influence-income"] ?? 0 })
	addFlow({ flows, resource: "energy", amount: mods["energy-income"] ?? 0 })
	addFlow({ flows, resource: "influence", amount: Math.max(0, flows.influence) * (mods["influence-mult"] ?? 0) })
	const produced = producedTrade({ stock, colonyTrade: flows.trade })
	stock.tradeProduced = produced
	flows.trade = 0
	for (const [resource, amount] of Object.entries(TRADE.split({ conversions: POLICIES.conversions({ state, empire }), produced }))) {
		addFlow({ flows, resource, amount })
	}
	for (const resource of RESOURCE_STOCK.RESOURCES) {
		for (const term of balanceTerms({ stock, resource, megastructures, armyCost })) addFlow({ flows, resource, amount: term.value })
	}
	addFlow({ flows, resource: "energy", amount: -stock.outposts * CONSTANTS.outpostUpkeepEnergy })
}

function settle({ stock, flows, capAdd, energyCapAdd, goodsCapAdd, uncapped }: SettleParams): void {
	stock.spent = SPENT.get(flows) ?? RESOURCE_STOCK.zero()
	for (const resource of RESOURCE_STOCK.RESOURCES) {
		const next = stock.resources[resource] + flows[resource]
		stock.net[resource] = flows[resource]
		stock.resources[resource] = Math.min((uncapped.includes(resource) ? Number.POSITIVE_INFINITY : 0) + (STOCK_CAPS[resource] ?? Number.POSITIVE_INFINITY) + (resource in STOCK_CAPS && resource !== "influence" ? capAdd : 0) + (resource === "energy" ? energyCapAdd : resource === "consumer-goods" ? goodsCapAdd : 0), Math.max(0, next)) // M21 silo cap, M47 dyson gun energy cap
		if ((DEFICITS as readonly string[]).includes(resource)) stock.deficits[resource as DeficitResource] = next < 0
	}
}

function month(params: StepParams): void {
	const { state } = params
	MODIFIERS.frozen(() => {
		QUEUE.advance(params)
		const flows = state.stockpiles.map(() => RESOURCE_STOCK.zero())
		for (const colony of state.colonies) {
			if (colony.occupier !== COLONY.NO_OCCUPIER) continue
			colony.report = colonyFlows({ state, colony, flows: flows[colony.empire]!, kind: state.empireTypes[colony.empire]!.kind })
		}
		state.stockpiles.forEach((stock, empire) => {
			empireFlows({ state, empire, flows: flows[empire]! })
			const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) // M47
			settle({ stock, flows: flows[empire]!, capAdd: mods["stockpile-cap"] ?? 0, energyCapAdd: mods["stockpile-cap:energy"] ?? 0, goodsCapAdd: mods["stockpile-cap:consumer-goods"] ?? 0, uncapped: state.governments[empire]!.nomadic ? NOMAD_UNCAPPED : [] })
		})
		GROWTH.month(params)
	})
}

function emptyStock(): EmpireStock {
	return {
		resources: RESOURCE_STOCK.zero(),
		net: RESOURCE_STOCK.zero(),
		spent: RESOURCE_STOCK.zero(),
		deficits: { food: false, energy: false, "consumer-goods": false, minerals: false, unity: false, trade: false },
		outposts: 0,
		stationIncome: RESOURCE_STOCK.zero(),
		shipUpkeep: RESOURCE_STOCK.zero(),
		leaderUpkeep: RESOURCE_STOCK.zero(),
		logisticUpkeep: RESOURCE_STOCK.zero(),
		edictUpkeep: RESOURCE_STOCK.zero(),
		armyUpkeep: RESOURCE_STOCK.zero(),
		tradeProduced: 0,
		pactTradeIncome: 0,
		unrestTradeUpkeep: 0,
		starbaseIncome: RESOURCE_STOCK.zero(),
		factionIncome: RESOURCE_STOCK.zero(),
		navalUpkeepMult: 1,
		budget: {},
		budgetStarted: false,
	}
}

function homeBody({ state, empire }: HomeBodyParams): number {
	const { systems, bodies } = state.worlds
	const system = state.galaxy.homes[empire]!
	const first = systems.firstBody[system]!
	for (let body = first; body < first + systems.bodyCount[system]!; body++) {
		if (bodies.homeEmpire[body]! >= 0) return body
	}
	return first
}

function addEmpire({ state, share }: AddEmpireParams): void {
	const stock = emptyStock()
	for (const resource of RESOURCE_STOCK.RESOURCES) stock.resources[resource] = share[resource]
	state.stockpiles.push(stock)
}

function seed({ state }: StepParams): void {
	const start = CONSTANTS.startingCapital
	for (let empire = 0; empire < state.species.length; empire++) {
		const stock = emptyStock()
		const context = EMPIRE_TYPES.context({ species: state.species[empire]!, government: state.governments[empire]!, origin: state.empireTypes[empire]!.origin })
		const granted = { ...context, flags: FLAGS.of({ state, empire }) }
		for (const grant of start.grants) {
			if (CONDITIONS.evaluate({ predicate: grant.when, context: granted })) stock.resources[grant.resource as ResourceId] += grant.amount
		}
		stock.outposts = 1
		state.stockpiles.push(stock)
		const colony = COLONY.found({ state, empire, body: homeBody({ state, empire }), pops: start.pops })
		colony.capitalTier = start.capitalTier
		for (const district of COLONY.DISTRICT_TYPES) colony.districts[district] = start.districts[district] ?? 0
		for (const slot of COLONY.ZONE_SLOTS) colony.zones[slot] = start.zones[slot] ?? ""
		colony.buildings = start.buildings.map((building) => ({ slot: building.slot as ZoneSlot, id: building.id }))
		for (const building of start.conditionalBuildings) {
			if (!CONDITIONS.evaluate({ predicate: building.condition, context })) continue
			if (building.onlyIfAbsent && colony.buildings.some((built) => built.id === building.id)) continue
			colony.buildings.push({ slot: building.slot as ZoneSlot, id: building.id })
		}
	}
}

const registration: DomainRegistration = {
	modifierSources: [
		{ label: "Habitability", source: GROWTH.modifierSource },
		{ label: "Jobs", source: jobModifierSource satisfies ModifierSource },
		{ label: "Job edict fund", source: jobFundSource satisfies ModifierSource },
		{ label: "Buildings", source: BUILDINGS.modifierSource },
	],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const ECONOMY = {
	homeBody, // M20c
	registration,
	month,
	seed,
	fill, withMaintenance,
	totalsOf,
	addEmpire,
	colonyFlows,
	countryBase,
	balanceTerms,
	producedTrade,
	influential,
	outputKeys,
	outputMult,
	JOBS,
	CONSTANTS,
}
