import { BYPASSES } from "@/model/starreach/actors/bypasses"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import type { ActivateParams, EmpireRef, LclusterEmpire, StateRef } from "@/model/starreach/lcluster/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { TABLES } from "@/model/starreach/tables"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"

const TABLE = TABLES.distantStars()
const CONSTANTS = TABLE.constants[0]
const GATE_TEMPLATES: readonly string[] = ["lgate-node", "lgate-guaranteed"]
const NEXUS_TEMPLATE = "lcluster-1"
const NO_EMPIRE = -1
const NO_DAY = -1
const ACTIVATION_PROJECT = "lgate-activation"
const CLUE_PROJECT = "lcluster-clue"
const OPENING_PROJECT = "lcluster"
const OUTCOME_HOOKS: Record<string, string> = { "gray-tempest": "gray-tempest", "gray-goo-empire": "gray-goo-empire", dragons: "lcluster-dragons" }
const LIQUIDATION = new Map(TABLE.liquidation.map((row) => [row.clues, row]))

function blankEmpire(): LclusterEmpire {
	return { encountered: false, clues: 0, stage: "idle", researched: false, clueWorking: false }
}

function generate({ state }: StateRef): void {
	const { systems } = state.worlds
	const gates: number[] = []
	let nexus = -1
	for (let system = 0; system < systems.count; system++) {
		if (GATE_TEMPLATES.includes(systems.template[system]!)) gates.push(system)
		else if (systems.template[system] === NEXUS_TEMPLATE) nexus = system
	}
	const rng = EVENT_ROLLS.rng({ state, key: "lcluster:outcome" })
	const outcome = rng.weightedChoice(TABLE.outcomes.map((row) => ({ v: row.id, w: row.weight })))!
	state.lcluster = { outcome, opened: false, opener: NO_EMPIRE, gates, nexus, activated: [], activations: [], nextGateDay: NO_DAY, hooks: [], empires: Array.from(state.galaxy.homes, blankEmpire) }
}

function activate({ state, system }: ActivateParams): void {
	const cluster = state.lcluster
	if (cluster.activated.includes(system)) return
	cluster.activated.push(system)
	cluster.activations.push({ day: state.day, system })
	if (system !== cluster.nexus) BYPASSES.connect({ state, kind: "lgate", a: system, b: cluster.nexus })
}

function activateAll({ state }: StateRef): void {
	for (const gate of state.lcluster.gates) activate({ state, system: gate })
}

function owned({ state, empire }: EmpireRef): number[] {
	return state.lcluster.gates.filter((gate) => state.galaxy.systemOwner[gate] === empire)
}

function addClue({ state, empire }: EmpireRef): void {
	const entry = state.lcluster.empires[empire]
	if (entry === undefined || state.lcluster.opened || entry.stage === "complete" || !entry.encountered) return
	entry.clues = Math.min(CONSTANTS.counterMax, entry.clues + 1)
	if (entry.clues >= CONSTANTS.counterMax) entry.stage = "complete"
}

function liquidate({ state, empire }: EmpireRef): void {
	const entry = state.lcluster.empires[empire]!
	const row = LIQUIDATION.get(entry.clues)
	if (row === undefined || entry.stage !== "running") return
	const stock = state.stockpiles[empire]!.resources
	stock.engineering += row.engineering
	stock.energy += row.energy
}

function open({ state, empire }: EmpireRef): void {
	const cluster = state.lcluster
	if (cluster.opened) return
	cluster.opened = true
	cluster.opener = empire
	for (let other = 0; other < cluster.empires.length; other++) if (other !== empire) liquidate({ state, empire: other })
	for (const gate of owned({ state, empire })) activate({ state, system: gate })
	activate({ state, system: cluster.nexus })
	const hook = OUTCOME_HOOKS[cluster.outcome]
	if (hook !== undefined) {
		cluster.hooks.push(hook)
		activateAll({ state })
		return
	}
	const rng = EVENT_ROLLS.rng({ state, key: "lcluster:gate" })
	cluster.nextGateDay = state.day + CONSTANTS.gateDelayDays + Math.floor(rng.random() * CONSTANTS.gateDelayRandomDays)
}

function trickle({ state }: StateRef): void {
	const cluster = state.lcluster
	if (!cluster.opened || cluster.nextGateDay === NO_DAY || state.day < cluster.nextGateDay) return
	const rest = cluster.gates.filter((gate) => !cluster.activated.includes(gate))
	if (rest.length === 0) {
		cluster.nextGateDay = NO_DAY
		return
	}
	const rng = EVENT_ROLLS.rng({ state, key: `lcluster:trickle:${cluster.activated.length}` })
	activate({ state, system: rng.choice(rest) })
	cluster.nextGateDay = state.day + CONSTANTS.gateDelayDays + Math.floor(rng.random() * CONSTANTS.gateDelayRandomDays)
}

function waiting({ state }: StateRef): boolean {
	return state.day / PROGRESSION.DAYS_PER_YEAR < state.actors.midGameStart
}

function started({ state, empire, id }: EmpireRef & { id: string }): boolean {
	return state.events.chains.some((chain) => chain.empire === empire && chain.template === id)
}

function begin({ state, empire, id }: EmpireRef & { id: string }): void {
	if (started({ state, empire, id })) return
	EVENT_PROJECTS.startStory({ state, empire, id, clues: state.lcluster.empires[empire]!.clues, system: state.galaxy.homes[empire]!, body: -1 })
}

function step({ state, empire }: EmpireRef): void {
	const cluster = state.lcluster
	const entry = cluster.empires[empire]!
	if (cluster.opened || cluster.gates.length === 0) return
	if (!entry.encountered) {
		entry.encountered = cluster.gates.some((gate) => KNOWLEDGE.isSurveyed({ state, empire, system: gate }))
		if (!entry.encountered) return
		entry.stage = "running"
	}
	if (entry.stage === "running") begin({ state, empire, id: CLUE_PROJECT })
	if (entry.stage === "complete" && !entry.researched) begin({ state, empire, id: ACTIVATION_PROJECT })
	if (entry.researched && owned({ state, empire }).length > 0 && !waiting({ state })) begin({ state, empire, id: OPENING_PROJECT })
}

function month({ state }: StateRef): void {
	trickle({ state })
	for (let empire = 0; empire < state.lcluster.empires.length; empire++) step({ state, empire })
}

function researched({ state, empire }: EmpireRef): void {
	state.lcluster.empires[empire]!.researched = true
}

const registration: DomainRegistration = {
	modifierSources: [],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [generate],
}

export const LCLUSTER = { registration, addClue, open, researched, activate }
