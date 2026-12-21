import { GOVERNMENT } from "@/model/starreach/government"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { COLONY } from "@/model/starreach/colonies"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { SPECIES } from "@/model/starreach/species"
import { SPECIES_IDS } from "@/model/starreach/species/ids"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { GROWTH } from "@/model/starreach/colonies/growth"
import type { Colony, PopGroup } from "@/model/starreach/colonies/types"
import type { ExplainLine, ModifierQuery, ModifierSet, ModifierSource } from "@/model/starreach/modifiers/types"
import type {
	AddGroupParams,
	Destination,
	DestinationParams,
	EmpireColoniesParams,
	InsertFounderParams,
	MoveParams,
	PermittedParams,
	ResettleParams,
	RightsParams,
	RightsRef,
	RightsModifiersParams,
	RightsResult,
	RobotSpeciesParams,
	RobotTermsParams,
	SpeciesRights,
} from "@/model/starreach/pops/types"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { LIVING } from "@/model/starreach/pops/living"

const CONSTANTS = TABLES.rights().constants[0]
const RIGHTS = TABLES.rights()
const CITIZENSHIP = new Map(RIGHTS.citizenship.map((row) => [row.id, row.modifiers]))
const PURGES = new Map(RIGHTS.purges.map((row) => [row.id, row]))
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const ROBOT_TECH = "robotic-workers"
const ROBOT_CITIZENSHIP = "servitude-worker"
const ROBOTS_OUTLAWED_FLAG = "robots-outlawed"
const NO_INTEGRATION = "no-integration"
const INTEGRATION_FORMS = ["modified", "cyborg"]
const MIN_GROUP_POPS = 1
const FOUNDER_RIGHTS = { citizenship: "full", livingStandard: "normal", purge: "normal" } as const

function rightsOf({ state, empire, species }: RightsRef): SpeciesRights | undefined {
	return state.rights.find((row) => row.empire === empire && row.species === species)
}

function ensureRights({ state, empire, species }: RightsRef): SpeciesRights {
	const existing = rightsOf({ state, empire, species })
	if (existing) return existing
	const robot = state.species[species]?.archetype === "robot" && state.empireTypes[empire]?.kind !== "machine"
	const created: SpeciesRights = {
		empire,
		species,
		citizenship: robot ? ROBOT_CITIZENSHIP : "full",
		livingStandard: "normal",
		purge: "normal",
		integration: NO_INTEGRATION,
	}
	created.livingStandard = robot ? "servitude" : (LIVING.best({ state, rights: created }) as SpeciesRights["livingStandard"])
	state.rights.push(created)
	return created
}

function rightsModifiers({ rights }: RightsModifiersParams): ModifierSet {
	const sets = [
		TABLES.sumModifiers(CITIZENSHIP.get(rights.citizenship) ?? []),
		LIVING.modifiers({ rights }),
		rights.citizenship === "undesirable" ? TABLES.sumModifiers(PURGES.get(rights.purge)?.modifiers ?? []) : {},
	]
	return MODIFIERS.merge({ sets })
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "group") return {}
	const rights = rightsOf({ state, empire: scope.empire, species: scope.species })
	const set = rightsModifiers({ rights: rights ?? { ...FOUNDER_RIGHTS, empire: scope.empire, species: scope.species, integration: NO_INTEGRATION } })
	const colony = state.colonies[scope.colony]
	const growth = colony === undefined ? 0 : LIVING.hedonistGrowth({ state, colony, species: scope.species })
	return growth > 0 ? { ...set, "pop-growth": (set["pop-growth"] ?? 0) + growth } : set
}

const unityExempt = new Set(["corvee-system", "machine-ota-updates", "hive-subsumed-will"])

function resettlementCost({ state, command }: ResettleParams) {
	const { empire, count } = command
	const colony = state.colonies[command.source]!
	const group = colony.groups[command.group]!
	const base = COLONY.modifiers({ state, colony: colony.id })
	const mods = COLONY.groupMods({ state, colony, group, base })
	const { archetype, speciesClass } = state.species[empire]!
	const civics = GOVERNMENT.validCivics({ government: state.governments[empire]!, archetype, speciesClass })
	const units = count / TABLES.economy().constants[0].popsPerJob * Math.max(0, 1 + (mods["resettlement-cost"] ?? 0))
	return { energy: 100 * units, unity: civics.some((id) => unityExempt.has(id)) ? 0 : 10 * units }
}

const CITIZENSHIP_FLAGS: Record<string, string> = { slave: "slavery-allowed", undesirable: "purge-allowed" }
const PURIFIERS = "fanatic-purifiers"

function citizenshipPermitted({ state, empire, citizenship }: PermittedParams): boolean {
	const flag = CITIZENSHIP_FLAGS[citizenship]
	if (flag === undefined) return true
	if (GESTALT.rule({ state, empire }) !== undefined) return true
	const civics = state.governments[empire]?.civics ?? []
	return (state.policies[empire]?.flags ?? []).includes(flag) || (citizenship === "undesirable" && civics.includes(PURIFIERS))
}

function validate({ state, command }: RightsParams): RightsResult {
	if (command.kind === "resettle") {
		const { empire, count } = command
		const source = state.colonies[command.source]
		const target = state.colonies[command.target]
		const group = source?.groups[command.group]
		if (!source || !target || source === target || source.empire !== empire || target.empire !== empire ||
			COLONY.developing({ colony: source }) || COLONY.developing({ colony: target }) ||
			!group || !Number.isInteger(count) || count <= 0 || group.count < count || group.stratum === "undesirable" ||
			source.groups.reduce((total, row) => total + row.count, 0) <= count) return { accepted: false, reason: "not-permitted" }
		return SHIPYARDS.affordable({ state, empire, cost: resettlementCost({ state, command }) }) ? { accepted: true } : { accepted: false, reason: "unaffordable" }
	}
	if (!rightsOf({ state, empire: command.empire, species: command.species })) {
		return { accepted: false, reason: "unknown-species" }
	}
	if (command.kind === "set-citizenship" && !CITIZENSHIP.has(command.citizenship)) {
		return { accepted: false, reason: "unknown-row" }
	}
	if (command.kind === "set-citizenship" && !citizenshipPermitted({ state, empire: command.empire, citizenship: command.citizenship })) {
		return { accepted: false, reason: "not-permitted" }
	}
	if (command.kind === "set-living-standard") {
		const rights = rightsOf({ state, empire: command.empire, species: command.species })!
		if (!LIVING.has({ id: command.livingStandard })) return { accepted: false, reason: "unknown-row" }
		if (!LIVING.permits({ state, rights, id: command.livingStandard })) return { accepted: false, reason: "not-permitted" }
	}
	if (command.kind === "set-purge" && !PURGES.has(command.purge)) return { accepted: false, reason: "unknown-row" }
	if (command.kind === "set-integration") {
		const species = state.species[command.species]!
		if (species.parents.length === 0 || !INTEGRATION_FORMS.includes(species.form)) return { accepted: false, reason: "not-subspecies" }
	}
	return { accepted: true }
}

function apply({ state, command }: RightsParams): void {
	if (command.kind === "resettle") {
		const group = state.colonies[command.source]!.groups[command.group]!
		SHIPYARDS.charge({ state, empire: command.empire, cost: resettlementCost({ state, command }) })
		group.count -= command.count
		addGroup({ state, colony: command.target, speciesId: group.speciesId, ethic: group.ethic, count: command.count })
		return
	}
	const rights = rightsOf({ state, empire: command.empire, species: command.species })
	if (!rights) return
	if (command.kind === "set-living-standard") rights.livingStandard = command.livingStandard
	else if (command.kind === "set-purge") rights.purge = command.purge
	else if (command.kind === "set-integration") rights.integration = command.integration
	else {
		rights.citizenship = command.citizenship
		for (const colony of empireColonies({ state, empire: command.empire })) {
			for (const group of colony.groups) {
				if (group.speciesId === command.species) group.stratum = command.citizenship
			}
		}
	}
}

function empireColonies({ state, empire }: EmpireColoniesParams): Colony[] {
	return state.colonies.filter((colony) => colony.empire === empire)
}

function addGroup({ state, colony, speciesId, ethic, count }: AddGroupParams): PopGroup {
	const entry = state.colonies[colony]!
	const rights = ensureRights({ state, empire: entry.empire, species: speciesId })
	const existing = entry.groups.find((group) => group.speciesId === speciesId && group.stratum === rights.citizenship && group.ethic === ethic)
	if (existing) {
		existing.count += count
		return existing
	}
	const created: PopGroup = {
		speciesId,
		stratum: rights.citizenship,
		ethic,
		count,
	}
	entry.groups.push(created)
	return created
}

function destination({ state, source, speciesId }: DestinationParams): Destination | undefined {
	let best: Destination | undefined
	for (const candidate of empireColonies({ state, empire: source.empire })) {
		if (candidate.id === source.id || COLONY.developing({ colony: candidate })) continue
		const free = candidate.report.housing - candidate.report.pops
		if (candidate.report.openJobs <= 0 || free <= 0) continue
		const fake: PopGroup = { speciesId, stratum: "full", ethic: "", count: 0 }
		const habitability = GROWTH.habitability({ state, colony: candidate, group: fake })
		const pull = (COLONY.modifiers({ state, colony: candidate.id }) as Record<string, number | undefined>)["migration-pull"] ?? 0
		const score = habitability * (1 + pull)
		if (habitability >= CONSTANTS.autoMigrationMinHabitability && score > 0 && (!best || score > best.score)) best = { colony: candidate, score }
	}
	return best
}

function move({ state, source, group, amount }: MoveParams): number {
	const from = source.groups[group]!
	const target = destination({ state, source, speciesId: from.speciesId })
	if (!target) return 0
	const room = Math.min(amount, target.colony.report.openJobs, target.colony.report.housing - target.colony.report.pops)
	if (room <= 0) return 0
	from.count -= room
	source.report.unemployed[group]! -= room
	source.report.pops -= room
	addGroup({ state, colony: target.colony.id, speciesId: from.speciesId, ethic: from.ethic, count: room })
	target.colony.report.openJobs -= room
	target.colony.report.pops += room
	return room
}

function migrate({ state }: StepParams): void {
	for (const source of state.colonies) {
		if (COLONY.developing({ colony: source })) continue
		const mods = COLONY.modifiers({ state, colony: source.id }) as Record<string, number | undefined>
		let budget = CONSTANTS.resettleUnemployedBaseRate * Math.max(0, 1 + (mods.migration ?? 0))
		source.groups.forEach((group, index) => {
			const idle = source.report.unemployed[index] ?? 0
			if (budget <= 0 || idle <= 0 || group.stratum === "undesirable") return
			budget -= move({ state, source, group: index, amount: Math.min(idle, budget) })
		})
	}
}

function purge({ state }: StepParams): void {
	for (const rights of state.rights) {
		if (rights.citizenship !== "undesirable") continue
		const born = state.species[rights.species]?.archetype !== "robot" && state.species[rights.species]?.archetype !== "machine"
		const row = PURGES.get(rights.purge)!
		for (const colony of empireColonies({ state, empire: rights.empire })) {
			const total = colony.groups.reduce((sum, group) => sum + (group.speciesId === rights.species ? group.count : 0), 0)
			if (total === 0) continue
			const speed = (COLONY.modifiers({ state, colony: colony.id }) as Record<string, number | undefined>)["purge-speed"] ?? 0
			const share = Math.min(1, (row.declineRate * Math.max(0, 1 + speed)) / total)
			for (const group of colony.groups) {
				if (group.speciesId !== rights.species) continue
				const removed = group.count * share
				group.count -= removed
				if (born && removed > 0 && row.escapeChance > 0 && GESTALT.refugeesAllowed({ state, empire: rights.empire })) state.refugees.pending.push({ empire: rights.empire, system: colony.system, species: group.speciesId, ethic: group.ethic, count: removed * row.escapeChance })
			}
			colony.groups = colony.groups.filter((group) => group.speciesId !== rights.species || group.count >= MIN_GROUP_POPS)
		}
	}
}

function insertFounder({ state, empire, species }: InsertFounderParams): void {
	state.species.splice(empire, 0, species)
	SPECIES_IDS.shift({ state, at: empire })
}

function robotSpecies({ state, empire }: RobotSpeciesParams): number {
	const existing = state.rights.find(
		(row) => row.empire === empire && state.species[row.species]?.archetype === "robot",
	)
	if (existing) return existing.species
	const founder = state.species[empire]!
	state.species.push({
		name: `Servitors of ${founder.name}`,
		appearance: founder.appearance,
		archetype: "robot",
		speciesClass: SPECIES.defaultClass({ archetype: "robot" }),
		idealClass: founder.idealClass,
		traits: [],
		parents: [],
		form: "natural",
	})
	const species = state.species.length - 1
	ensureRights({ state, empire, species })
	return species
}

function robotTerms({ state, colony }: RobotTermsParams): ExplainLine[] {
	const count = colony.report.filled.roboticist / POPS_PER_JOB // M27 assembly points come from filled roboticist jobs
	if (count <= 0 || colony.occupier !== COLONY.NO_OCCUPIER || state.empireTypes[colony.empire]!.kind === "machine" || state.policies[colony.empire]?.flags.includes(ROBOTS_OUTLAWED_FLAG) || !PREREQUISITES.met({ state, empire: colony.empire, techs: [ROBOT_TECH] })) return []
	return [
		{ source: "Base", kind: "base", value: GESTALT.CONSTANTS.assemblyBase },
		{ source: "Roboticist jobs", kind: "term", value: GESTALT.CONSTANTS.roboticistPoints * count },
	]
}

function explainAssembly({ state, colony }: RobotTermsParams): ExplainLine[] {
	const terms = robotTerms({ state, colony })
	return terms.length === 0 ? [] : GROWTH.explainAssembly({ state, colony, terms })
}

function assemble({ state }: StepParams): void {
	for (const colony of state.colonies) {
		const terms = robotTerms({ state, colony })
		if (terms.length === 0 || COLONY.developing({ colony })) continue
		const amount = GROWTH.assemblyAmount({ state, colony, points: GROWTH.assemblyPoints({ state, colony, terms }) })
		if (amount <= 0) continue
		addGroup({ state, colony: colony.id, speciesId: robotSpecies({ state, empire: colony.empire }), ethic: "", count: amount })
	}
}

function month(params: StepParams): void {
	migrate(params)
	purge(params)
	assemble(params)
}

function seed({ state }: StepParams): void {
	for (let empire = 0; empire < state.species.length; empire++) ensureRights({ state, empire, species: empire })
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Pops", source: modifierSource satisfies ModifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const POPS = {
	explainAssembly,
	citizenshipPermitted,
	resettlementCost,
	insertFounder,
	registration,
	validate,
	apply,
	month,
	seed,
	ensureRights,
	rightsOf,
	addGroup,
	robotSpecies,
}
