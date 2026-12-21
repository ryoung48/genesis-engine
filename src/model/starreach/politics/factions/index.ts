import { RNG } from "@/model/shared/random/rng"
import { CONDITIONS } from "@/model/starreach/conditions"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import type { Leader } from "@/model/starreach/leaders/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { FACTION_DEMANDS } from "@/model/starreach/politics/factions/demands"
import { POP_ETHICS } from "@/model/starreach/politics/factions/ethics"
import type {
	AttractionWeightParams,
	EmpireFactions,
	EligibleParams,
	EmpireRef,
	FactionParams,
	FactionRecord,
	FactionRef,
	FactionResult,
	FormedFactions,
	KeepLeaderParams,
	MeetsParams,
	OutputParams,
	PickLeaderParams,
	ReconcileParams,
	SharedRow,
	SharesParams,
} from "@/model/starreach/politics/factions/types"
import { POLICIES } from "@/model/starreach/politics/policies"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration, StepParams } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.factions()
const CONSTANTS = TABLE.constants[0]
const ROWS = new Map(TABLE.factions.map((row) => [row.id, row]))
const MEDIA_CIVIC = "media-conglomerate"
const NO_LEADER = -1

function empty(): EmpireFactions {
	return { list: [], promoted: [], suppressed: [], grace: {}, created: -CONSTANTS.popFactionCreationCooldown }
}

function fanatic({ state, empire, row }: AttractionWeightParams): boolean {
	return state.governments[empire]!.ethics.includes(`fanatic-${row.ethic}`)
}

function attractionWeight({ state, empire, row }: AttractionWeightParams): number {
	const ledger = state.factions[empire]!
	let weight = row.attraction
	if (ledger.promoted.includes(row.id)) weight *= CONSTANTS.factionPromotedAttractionMult
	if (ledger.suppressed.includes(row.id)) {
		weight *= fanatic({ state, empire, row }) ? CONSTANTS.fanaticFactionSuppressedAttractionMult : CONSTANTS.factionSuppressedAttractionMult
	}
	return weight
}

function shares({ state, empire, rows }: SharesParams): SharedRow[] {
	const weights = rows.map((row) => attractionWeight({ state, empire, row }))
	const sum = weights.reduce((a, b) => a + b, 0)
	return rows.map((row, index) => ({ row, share: sum > 0 ? weights[index]! / sum : 0 }))
}

function meets({ held, total }: MeetsParams): boolean {
	return held >= CONSTANTS.popFactionMinPotentialMembers && held / total >= CONSTANTS.popFactionMinPotentialMembersFraction
}

function formed({ state, empire }: EmpireRef): FormedFactions {
	const { byEthic, total } = POP_ETHICS.totals({ state, empire })
	const found: FormedFactions = { viable: [], marginal: [] }
	if (total <= 0) return found
	const context = POLICIES.context({ state, empire })
	const potential = TABLE.factions.filter((row) => CONDITIONS.evaluate({ predicate: row.potential, context }))
	for (const ethic of POP_ETHICS.ETHICS) {
		const pops = byEthic[ethic] ?? 0
		let rows = potential.filter((row) => row.ethic === ethic)
		while (rows.length > 0) {
			const shared = shares({ state, empire, rows })
			const weakest = shared.reduce((low, entry) => (entry.share < low.share ? entry : low))
			if (meets({ held: pops * weakest.share, total })) {
				for (const entry of shared) {
					const held = pops * entry.share
					found.viable.push({ id: entry.row.id, ethic, pops: held, support: held / total, share: entry.share, approval: 0, leader: NO_LEADER })
				}
				break
			}
			const held = pops * weakest.share
			found.marginal.push({ id: weakest.row.id, ethic, pops: held, support: held / total, share: weakest.share, approval: 0, leader: NO_LEADER })
			rows = rows.filter((row) => row !== weakest.row)
		}
	}
	return found
}

function reconcile({ state, empire, formed: found }: ReconcileParams): FactionRecord[] {
	const ledger = state.factions[empire]!
	const held = new Set(ledger.list.map((record) => record.id))
	const kept = found.viable.filter((record) => held.has(record.id))
	const fresh = found.viable.filter((record) => !held.has(record.id)).sort((a, b) => b.support - a.support)
	if (fresh.length > 0 && state.day - ledger.created >= CONSTANTS.popFactionCreationCooldown) {
		kept.push(fresh[0]!)
		ledger.created = state.day
	}
	const grace: Record<string, number> = {}
	for (const record of found.marginal) {
		if (!held.has(record.id)) continue
		const since = ledger.grace[record.id] ?? state.day
		if (state.day - since < CONSTANTS.popFactionDestructionDelay) {
			grace[record.id] = since
			kept.push(record)
		}
	}
	ledger.grace = grace
	const order = (record: FactionRecord): number => POP_ETHICS.ETHICS.indexOf(record.ethic) * TABLE.factions.length + TABLE.factions.findIndex((row) => row.id === record.id)
	return kept.sort((a, b) => order(a) - order(b))
}

function eligibleLeader({ leader, ethic, taken }: EligibleParams): boolean {
	return !leader.isHeir && leader.ethic === ethic && !taken.includes(leader.id)
}

function pickLeader({ state, empire, row, taken }: PickLeaderParams): number {
	const options = state.leaders[empire]!.roster
		.filter((leader) => eligibleLeader({ leader, ethic: row.ethic, taken }))
		.map((leader) => ({ v: leader.id, w: row.leader.base * (row.leader.classFactors[leader.class] ?? 1) }))
	const rng = RNG.createStringRng({ seed: `${state.seed}:faction-leader:${empire}:${row.id}:${state.day}` })
	return rng.weightedChoice(options) ?? NO_LEADER
}

function keepOrPick({ state, empire, row, previous, taken }: KeepLeaderParams): number {
	const current = state.leaders[empire]!.roster.find((leader) => leader.id === previous)
	if (current !== undefined && eligibleLeader({ leader: current, ethic: row.ethic, taken })) return previous
	return pickLeader({ state, empire, row, taken })
}

function income({ state, empire, list }: OutputParams): void {
	const stock = state.stockpiles[empire]!
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } }) as Record<string, number | undefined>
	const mult = Math.max(0, 1 + (mods["faction-output"] ?? 0) + (state.day < CONSTANTS.gameStartDays ? CONSTANTS.gameStartOutput : 0))
	const media = state.governments[empire]!.civics.includes(MEDIA_CIVIC)
	const flows = RESOURCE_STOCK.zero()
	for (const faction of list) {
		const scale = (faction.pops / CONSTANTS.outputPopsUnit) * faction.approval * mult
		if (media) flows.trade += scale * CONSTANTS.factionBaseOutput * CONSTANTS.mediaConglomerateMultiplier
		else flows.unity += scale * CONSTANTS.factionBaseOutput
	}
	stock.factionIncome = flows
}

function refresh({ state, empire }: EmpireRef): void {
	const ledger = state.factions[empire]!
	const previous = new Map(ledger.list.map((record) => [record.id, record.leader]))
	const list = reconcile({ state, empire, formed: formed({ state, empire }) })
	ledger.promoted = ledger.promoted.filter((id) => list.some((record) => record.id === id))
	ledger.suppressed = ledger.suppressed.filter((id) => list.some((record) => record.id === id))
	const context = POLICIES.context({ state, empire })
	const taken: number[] = []
	MODIFIERS.frozen(() => {
		for (const record of list) {
			const row = ROWS.get(record.id)!
			record.approval = FACTION_DEMANDS.approval({ state, empire, row, context, suppressed: ledger.suppressed.includes(record.id) })
			record.leader = keepOrPick({ state, empire, row, taken, previous: previous.get(record.id) ?? NO_LEADER })
			if (record.leader !== NO_LEADER) taken.push(record.leader)
		}
	})
	ledger.list = list
	income({ state, empire, list })
}

function clear({ state, empire }: EmpireRef): void {
	state.factions[empire] = empty()
	state.stockpiles[empire]!.factionIncome = RESOURCE_STOCK.zero()
}

function month({ state }: StepParams): void {
	POP_ETHICS.drift({ state })
	for (let empire = 0; empire < state.factions.length; empire++) {
		if (POP_ETHICS.regular({ state, empire })) refresh({ state, empire })
		else clear({ state, empire })
	}
}

function record({ state, empire, faction }: FactionRef): FactionRecord | undefined {
	return state.factions[empire]?.list.find((entry) => entry.id === faction)
}

function validate({ state, command }: FactionParams): FactionResult {
	const ledger = state.factions[command.empire]
	if (ledger === undefined) return { accepted: false, reason: "invalid-empire" }
	const row = ROWS.get(command.faction)
	if (row === undefined) return { accepted: false, reason: "unknown-faction" }
	const { empire, faction } = command
	if (command.kind === "cancel-promote") {
		return ledger.promoted.includes(faction) ? { accepted: true } : { accepted: false, reason: "not-promoted" }
	}
	if (command.kind === "cancel-suppress") {
		return ledger.suppressed.includes(faction) ? { accepted: true } : { accepted: false, reason: "not-suppressed" }
	}
	if (record({ state, empire, faction }) === undefined) return { accepted: false, reason: "faction-absent" }
	if (ledger.promoted.includes(faction)) return { accepted: false, reason: "already-promoted" }
	if (ledger.suppressed.includes(faction)) return { accepted: false, reason: "already-suppressed" }
	if (command.kind === "promote-faction" && ledger.promoted.some((id) => ROWS.get(id)?.ethic === row.ethic)) {
		return { accepted: false, reason: "ethic-promoted" }
	}
	if (state.stockpiles[empire]!.resources.unity < CONSTANTS.promoteSuppressFactionUnityCost) return { accepted: false, reason: "no-unity" }
	return { accepted: true }
}

function apply({ state, command }: FactionParams): void {
	const ledger = state.factions[command.empire]!
	const { faction } = command
	if (command.kind === "cancel-promote") ledger.promoted = ledger.promoted.filter((id) => id !== faction)
	else if (command.kind === "cancel-suppress") ledger.suppressed = ledger.suppressed.filter((id) => id !== faction)
	else {
		state.stockpiles[command.empire]!.resources.unity -= CONSTANTS.promoteSuppressFactionUnityCost
		if (command.kind === "promote-faction") ledger.promoted.push(faction)
		else ledger.suppressed.push(faction)
	}
}

function ethicSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" && scope.kind !== "area") return {}
	const ledger = state.factions[scope.empire]
	if (ledger === undefined) return {}
	const total: Record<string, number> = {}
	for (const id of ledger.promoted) {
		const key = `ethic-attraction:${ROWS.get(id)!.ethic}`
		total[key] = (total[key] ?? 0) + CONSTANTS.promotedAttraction
	}
	for (const id of ledger.suppressed) {
		const key = `ethic-attraction:${ROWS.get(id)!.ethic}`
		total[key] = (total[key] ?? 0) + CONSTANTS.suppressedAttraction
	}
	return total as ModifierSet
}

function happinessSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "group") return {}
	const list = state.factions[scope.empire]?.list
	if (list === undefined) return {}
	let happiness = 0
	for (const faction of list) {
		if (faction.ethic === scope.ethic) happiness += faction.share * FACTION_DEMANDS.happiness({ approval: faction.approval })
	}
	return happiness === 0 ? {} : { happiness }
}

function seedLedgers({ state }: StepParams): void {
	state.factions = state.species.map(() => empty())
	POP_ETHICS.seed({ state })
}

function leaderOf({ state, empire, faction }: FactionRef): Leader | undefined {
	const entry = record({ state, empire, faction })
	return entry === undefined ? undefined : state.leaders[empire]!.roster.find((leader) => leader.id === entry.leader)
}

function addEmpire({ state }: StepParams): void {
	state.factions.push(empty())
}

const registration: DomainRegistration = {
	modifierSources: [
		{ label: "Faction ethics", source: ethicSource },
		{ label: "Faction happiness", source: happinessSource },
	],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seedLedgers],
}

export const FACTIONS = {
	addEmpire,
	ROWS,
	registration,
	validate,
	apply,
	record,
	leaderOf,
	refresh,
	income,
	shares,
	fanatic,
}
