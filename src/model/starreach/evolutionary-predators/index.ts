import { CONDITIONS } from "@/model/starreach/conditions"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { APEX } from "@/model/starreach/evolutionary-predators/apex"
import { EVOPRED_CHOICES } from "@/model/starreach/evolutionary-predators/choices"
import { HIVE_WORLDS } from "@/model/starreach/evolutionary-predators/hive"
import type {
	BiosphereParams,
	ChooseRewardCommand,
	EmpireRef,
	EvopredParams,
	EvopredRecord,
	EvopredResult,
	GiveParams,
	GiveShareParams,
	PayParams,
	ProcureParams,
	RecordRef,
	RewardParams,
	SelectParams,
	ShareParams,
	SetTitheParams,
	SourceParams,
	TitheMonthlyParams,
	TitheParams,
} from "@/model/starreach/evolutionary-predators/types"
import type { SubjectResult } from "@/model/starreach/diplomacy/subjects/types"
import { FLAGS } from "@/model/starreach/flags"
import { GRANTS } from "@/model/starreach/grants"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { MUTATION } from "@/model/starreach/mutation"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { SPECIES } from "@/model/starreach/species"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const C = TABLES.evopred().constants[0]
const SUBJECTS_C = TABLES.subjects().constants[0]
const LEADING = "_leading"
const ORIGIN = "evolutionary-predators"
const SOUP = "origin-genetic-soup"
const FLAG_PREFIX = "evolutionary_predators_"
const ROBOTIC = ["machine", "robot"]
const AGENDA = "agenda-mutation-divergence-evo-pred"
const PURGE = "undesirable"
const MINDWARDENS = "mindwardens"
const MINDWARDEN_DNA = "reptilian"
const HIVE = "hive"
const STAGE_THREE = "mutation-stage-3-swap"
const ADOPT = "mutation-adopt"
const DEMOCRATIC = "elected"
const RESEARCH = "society"
const C3 = TABLES.evopred().tier3Research
const C4 = TABLES.evopred().tier4Research
const NO_REWARD = "no-reward"
const blockerProgress = new Map(TABLES.evopred().blockers.map((row) => [row.id, row.progress]))
const naturalClasses = new Set(TABLES.evopred().naturalClasses)

function marksOf({ state, empire }: EmpireRef): string[] {
	return state.traditions[empire]?.marks ?? []
}

function democraticMutation({ state, empire }: EmpireRef): boolean {
	return state.governments[empire]!.authority === DEMOCRATIC && MUTATION.active({ state, empire })
}

function recordOf({ state, empire }: EmpireRef): EvopredRecord | undefined {
	return state.evopred.records.find((record) => record.empire === empire)
}

function stageLength({ record }: { record: EvopredRecord }): number {
	return C.stageBase * record.ran
}

function raised({ state, empire }: EmpireRef): (name: string) => boolean {
	const ledger = FLAGS.of({ state, empire })
	return (name) => (ledger[name] ?? 0) > 0
}

function ownedSpecies({ state, empire }: EmpireRef): Set<number> {
	const held = new Set<number>()
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		for (const group of colony.groups) if (group.count > 0) held.add(group.speciesId)
	}
	return held
}

function foreign({ state, empire, species }: EmpireRef & { species: number }): boolean {
	if (ROBOTIC.includes(state.species[species]!.archetype)) return false
	if (SPECIES.root({ state, species }) === SPECIES.root({ state, species: empire })) return false
	return !purged({ state, empire, species })
}

function purged({ state, empire, species }: EmpireRef & { species: number }): boolean {
	return state.rights.find((rights) => rights.empire === empire && rights.species === species)?.citizenship === PURGE
}

function dnaOf({ state, species }: { state: EmpireRef["state"]; species: number }): string {
	const root = SPECIES.root({ state, species })
	return state.empireTypes[root]?.origin === MINDWARDENS ? MINDWARDEN_DNA : state.species[species]!.speciesClass
}

function hasSoup({ state, colony }: { state: EmpireRef["state"]; colony: number }): boolean {
	return SECTOR_RECORDS.ofColony({ state, colony })?.modifiers.some((entry) => entry.id === SOUP) ?? false
}

function planetSource({ state, record, flag }: SourceParams): number {
	const soup = state.colonies.filter((colony) => colony.empire === record.empire && hasSoup({ state, colony: colony.id })).length
	const fresh = state.evopred.biospheres.filter((entry) => entry.owner === record.empire && entry.kind === "fresh").length
	const exhausted = state.evopred.biospheres.filter((entry) => entry.owner === record.empire && entry.kind === "exhausted").length
	const total = (soup + fresh) * C.freshWeight + exhausted * C.exhaustedWeight
	return flag(`${FLAG_PREFIX}incorporate`) ? total * C.incorporateMult : total
}

function speciesSource({ state, record, flag }: SourceParams): number {
	let count = 0
	for (const species of ownedSpecies({ state, empire: record.empire })) if (foreign({ state, empire: record.empire, species })) count += 1
	const total = count * C.speciesWeight * (democraticMutation({ state, empire: record.empire }) ? C.democraticMutationMult : 1)
	return flag(`${FLAG_PREFIX}synthesize`) ? total * C.synthesizeMult : total
}

function megacorpSource({ state, record, flag }: SourceParams): number {
	if (state.empireTypes[record.empire]!.kind !== "megacorp") return 0
	const partners = RELATIONS.partners({ state, empire: record.empire, kind: "commercial" }).filter((partner) => !ROBOTIC.includes(state.species[partner]!.archetype) && SPECIES.root({ state, species: partner }) !== SPECIES.root({ state, species: record.empire }))
	const total = partners.length * C.megacorpWeight * (MUTATION.active({ state, empire: record.empire }) ? C.megacorpMutationMult : 1)
	return flag(`${FLAG_PREFIX}synthesize`) ? total * C.synthesizeMult : total
}

function purgeSource({ state, record, flag }: SourceParams): number {
	let pops = 0
	for (const colony of state.colonies) {
		if (colony.empire !== record.empire) continue
		for (const group of colony.groups) if (purgeable({ state, empire: record.empire, species: group.speciesId })) pops += group.count
	}
	const total = pops * C.purgePerPop * (flag(`${FLAG_PREFIX}consume`) ? C.consumeMult : 1)
	return MUTATION.active({ state, empire: record.empire }) && state.empireTypes[record.empire]!.kind === HIVE ? total * C.hiveMutationMult : total
}

function purgeable({ state, empire, species }: EmpireRef & { species: number }): boolean {
	return purged({ state, empire, species }) && !ROBOTIC.includes(state.species[species]!.archetype)
}

function consumePurged({ state, record }: RecordRef): void {
	for (const species of ownedSpecies({ state, empire: record.empire })) {
		if (purgeable({ state, empire: record.empire, species })) FLAGS.raise({ state, empire: record.empire, flag: `consumed_${state.species[species]!.speciesClass}_dna` })
	}
}

function monthly({ state, record }: RecordRef): number {
	const params = { state, record, flag: raised({ state, empire: record.empire }) }
	const sum = planetSource(params) + speciesSource(params) + purgeSource(params) + megacorpSource(params) + titheSource(params)
	const agenda = state.council[record.empire]?.active.some((entry) => entry.id === AGENDA) ? C.agendaMult : 1
	return sum * agenda * (marksOf({ state, empire: record.empire }).includes(STAGE_THREE) ? C.traditionMult : 1)
}

function share({ share: kind, record }: ShareParams): number {
	const fraction = kind === "small" ? C.smallShare : kind === "medium" ? C.mediumShare : C.largeShare
	return stageLength({ record }) * fraction
}

function give({ state, empire, amount }: GiveParams): void {
	const record = recordOf({ state, empire })
	if (record !== undefined && record.offers.length === 0) record.progress += amount
}

function giveShare({ state, empire, share: kind, dna }: GiveShareParams): void {
	const record = recordOf({ state, empire })
	if (record === undefined) return
	give({ state, empire, amount: share({ share: kind, record }) })
	if (dna !== "") FLAGS.raise({ state, empire, flag: `consumed_${dna}_dna` })
}

function natural({ state, colony }: { state: EmpireRef["state"]; colony: number }): boolean {
	return naturalClasses.has(state.worlds.bodies.classId[state.colonies[colony]!.body]!)
}

function harvest({ state, colony, owner }: BiosphereParams): void {
	const first = !state.evopred.harvested.some((entry) => entry.colony === colony && entry.empire === owner)
	if (first) state.evopred.harvested.push({ colony, empire: owner })
	const days = state.worlds.bodies.size[state.colonies[colony]!.body]! * C.fruitDaysPerSize
	state.evopred.biospheres.push({ colony, owner, kind: first ? "fresh" : "exhausted", until: first ? state.day + days : -1 })
}

function reconcile({ state, record }: RecordRef): void {
	const { biospheres } = state.evopred
	for (const entry of [...biospheres]) {
		const colony = state.colonies[entry.colony]
		if (colony === undefined || colony.empire !== entry.owner) {
			biospheres.splice(biospheres.indexOf(entry), 1)
			continue
		}
		if (entry.kind === "fresh" && entry.until >= 0 && state.day >= entry.until) {
			entry.kind = "exhausted"
			entry.until = -1
		}
	}
	for (const colony of state.colonies) {
		if (colony.empire !== record.empire || biospheres.some((entry) => entry.colony === colony.id)) continue
		if (hasSoup({ state, colony: colony.id }) || !natural({ state, colony: colony.id })) continue
		harvest({ state, colony: colony.id, owner: record.empire })
	}
}

function cleared({ state, record }: RecordRef): void {
	for (const colony of state.colonies) {
		if (colony.empire !== record.empire) continue
		const now = state.worlds.deposits.blockers[colony.body] ?? []
		const before = state.evopred.blockers.find((entry) => entry.colony === colony.id)
		if (before === undefined) {
			state.evopred.blockers.push({ colony: colony.id, blockers: [...now] })
			continue
		}
		for (const id of before.blockers) if (!now.includes(id)) give({ state, empire: record.empire, amount: blockerProgress.get(id) ?? 0 })
		before.blockers = [...now]
	}
}

function restart({ state, record }: RecordRef): void {
	const ledger = FLAGS.of({ state, empire: record.empire })
	for (const key of Object.keys(ledger)) if (key.endsWith("_evopred") || key.endsWith("_evo_pred")) delete ledger[key]
	record.ran += 1
	record.progress = 0
	record.offers = []
}

function step({ state, record }: RecordRef): void {
	reconcile({ state, record })
	cleared({ state, record })
	consumePurged({ state, record })
	if (record.offers.length > 0) return
	record.progress += monthly({ state, record })
	if (record.progress < stageLength({ record })) return
	record.offers = EVOPRED_CHOICES.generate({ state, empire: record.empire })
	record.progress = stageLength({ record })
}

function track({ state, record }: RecordRef): void {
	if (!democraticMutation({ state, empire: record.empire })) return
	const list = state.factions[record.empire]?.list ?? []
	const leader = list.reduce<string | undefined>((best, faction) => (best === undefined || faction.pops > list.find((entry) => entry.id === best)!.pops ? faction.id : best), undefined)
	for (const faction of TABLES.factions().factions) {
		const flag = `${faction.id}${LEADING}`
		const now = faction.id === leader
		if ((FLAGS.value({ state, empire: record.empire, flag }) > 0) === now) continue
		if (now) FLAGS.raise({ state, empire: record.empire, flag })
		else FLAGS.clear({ state, empire: record.empire, flag })
		MODIFIERS.invalidate()
	}
}

function month({ state }: StepParams): void {
	for (const record of state.evopred.records) {
		step({ state, record })
		track({ state, record })
	}
}

function generate({ state }: StepParams): void {
	state.galaxy.homes.forEach((_, empire) => {
		if (state.empireTypes[empire]?.origin !== ORIGIN) return
		state.evopred.records.push({ empire, ran: 1, progress: 0, approach: "incorporate", offers: [] })
	})
}

function consumeAllowed({ state, empire }: EmpireRef): boolean {
	const context = EMPIRE_TYPES.context({ species: state.species[empire]!, government: state.governments[empire]!, origin: state.empireTypes[empire]!.origin })
	return CONDITIONS.evaluate({ predicate: TABLES.evopred().consumeAllowed, context })
}

function procureAllowed({ state, empire, target }: ProcureParams): boolean {
	if (recordOf({ state, empire }) === undefined) return false
	const theirs = state.species[target]
	if (theirs === undefined || ROBOTIC.includes(theirs.archetype)) return false
	return SPECIES.root({ state, species: target }) !== SPECIES.root({ state, species: empire })
}

function procure({ state, empire, target }: ProcureParams): void {
	giveShare({ state, empire, share: "small", dna: dnaOf({ state, species: target }) })
}

function validateTithe({ state, overlord, subject, gives }: TitheParams): SubjectResult {
	const record = state.subjects.find((entry) => entry.overlord === overlord && entry.subject === subject)
	if (record === undefined) return { accepted: false, reason: "not-subject" }
	if (record.tithe === gives) return { accepted: false, reason: "same-preset" }
	if (!procureAllowed({ state, empire: overlord, target: subject })) return { accepted: false, reason: "not-eligible" }
	return { accepted: true }
}

function setTithe({ state, subject, gives }: SetTitheParams): void {
	const record = state.subjects.find((entry) => entry.subject === subject)!
	record.tithe = gives
	if (gives) record.loyalty = Math.min(SUBJECTS_C.subjectLoyaltyMax, Math.max(SUBJECTS_C.subjectLoyaltyMin, record.loyalty + C.titheLoyalty))
}

function titheMonthly({ record }: TitheMonthlyParams): number {
	return record.tithe ? C.titheMonthlyLoyalty : 0
}

function titheSource({ state, record, flag }: SourceParams): number {
	const count = state.subjects.filter((entry) => entry.overlord === record.empire && entry.tithe).length
	const total = count * C.subjectWeight
	return flag(`${FLAG_PREFIX}synthesize`) ? total * C.synthesizeMult : total
}

function validate({ state, command }: EvopredParams): EvopredResult {
	if (state.stockpiles[command.empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const record = recordOf({ state, empire: command.empire })
	if (record === undefined) return { accepted: false, reason: "not-evopred" }
	if (command.kind === "set-evopred-approach") {
		if (raised({ state, empire: command.empire })(`${FLAG_PREFIX}${command.approach}`)) return { accepted: false, reason: "already-approach" }
		if (command.approach === "consume" && !consumeAllowed({ state, empire: command.empire })) return { accepted: false, reason: "unavailable-approach" }
		return { accepted: true }
	}
	if (record.offers.length === 0) return { accepted: false, reason: "no-offer" }
	const offered = command.option === NO_REWARD || record.offers.includes(command.option) || EVOPRED_CHOICES.extra({ state, empire: command.empire }).includes(command.option)
	return offered ? { accepted: true } : { accepted: false, reason: "unknown-option" }
}

function select({ state, empire, approach }: SelectParams): void {
	const ledger = FLAGS.of({ state, empire })
	for (const other of TABLES.evopred().approaches) delete ledger[`${FLAG_PREFIX}${other}`]
	FLAGS.raise({ state, empire, flag: `${FLAG_PREFIX}${approach}` })
	recordOf({ state, empire })!.approach = approach
}

function pay({ state, empire, tier }: PayParams): void {
	GRANTS.apply({ state, empire, income: [{ resource: RESEARCH, mult: tier.mult, min: tier.min, max: tier.max }], flat: [] })
}

function reward({ state, command }: RewardParams): void {
	const record = recordOf({ state, empire: command.empire })!
	if (command.option === NO_REWARD) pay({ state, empire: command.empire, tier: C4 })
	else {
		EVOPRED_CHOICES.apply({ state, empire: command.empire, option: command.option })
		if (marksOf({ state, empire: command.empire }).includes(ADOPT)) pay({ state, empire: command.empire, tier: C3 })
	}
	restart({ state, record })
}

function apply({ state, command }: EvopredParams): void {
	if (command.kind === "set-evopred-approach") select({ state, empire: command.empire, approach: command.approach })
	else reward({ state, command })
}

function ai({ state }: StepParams): void {
	for (const record of state.evopred.records) {
		if (record.offers.length === 0) continue
		const command: ChooseRewardCommand = { kind: "choose-evopred-reward", empire: record.empire, option: STATE.rng({ state }).choice([...record.offers, ...EVOPRED_CHOICES.extra({ state, empire: record.empire })]) }
		reward({ state, command })
	}
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Apex predator", source: APEX.modifierSource }],
	aiSteps: [ai],
	monthlySteps: [month, APEX.month, HIVE_WORLDS.month],
	generationSteps: [generate],
}

export const EVOPRED = { registration, validateTithe, setTithe, titheMonthly, validate, apply, give, giveShare, procure, procureAllowed, recordOf, stageLength, monthly }
