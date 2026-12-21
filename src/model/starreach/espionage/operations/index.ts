import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { TRUST } from "@/model/starreach/diplomacy/relations/trust"
import { REBELLION } from "@/model/starreach/diplomacy/community/emperor/rebellion"
import { SEDITION } from "@/model/starreach/diplomacy/community/emperor/sedition"
import { EVOPRED } from "@/model/starreach/evolutionary-predators" // M36
import { INTEL } from "@/model/starreach/espionage/intel"
import { SPY_NETWORKS } from "@/model/starreach/espionage/networks"
import type { StartParams, FinishParams, OperationKindRef, OperationRef, OpinionSpreadParams, RollParams, RollResult } from "@/model/starreach/espionage/operations/types"
import type { EspionageResult, Operation } from "@/model/starreach/espionage/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { COST } from "@/model/starreach/research/cost"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { OperationRow } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { TREE } from "@/model/starreach/research/tree"

const TABLE = TABLES.espionage()
const C = TABLE.constants[0]
const COMMUNITY = TABLES.community().constants[0]
const SPARK = "spark-rebellion"
const PROCURE = "procure-dna" // M36
const ROWS = new Map<string, OperationRow>(TABLE.operations.map((row) => [row.id, row]))

function rowOf({ kind }: Pick<Operation, "kind">): OperationRow {
	return ROWS.get(kind)!
}

function runningFor({ state, empire, target }: Pick<OperationKindRef, "state" | "empire" | "target">): Operation | undefined {
	return state.espionage.operations.find((operation) => operation.empire === empire && operation.target === target)
}

function price({ state, command }: StartParams) {
	const row = ROWS.get(command.operation)!
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: command.empire } })
	const factor = Math.max(0, 1 + (mods["operation-cost"] ?? 0))
	return { influence: row.influence * factor, energy: row.energy * factor }
}

function validate({ state, command }: StartParams): EspionageResult {
	const { empire, target } = command
	const row = ROWS.get(command.operation)
	if (row === undefined) return { accepted: false, reason: "unknown-operation" }
	if (SPY_NETWORKS.networkOf({ state, empire, target }) === undefined) return { accepted: false, reason: "no-network" }
	if (runningFor({ state, empire, target }) !== undefined) return { accepted: false, reason: "operation-running" }
	const network = SPY_NETWORKS.networkOf({ state, empire, target })!
	if (network.level - network.reserved < row.spyPower) return { accepted: false, reason: "network-too-weak" }
	const stock = state.stockpiles[empire]!.resources
	const cost = price({ state, command })
	if (stock.influence < cost.influence || stock.energy < cost.energy) return { accepted: false, reason: "unaffordable-operation" }
	if (row.id === SPARK && !REBELLION.sparkAllowed({ state, empire, target })) return { accepted: false, reason: "operation-unavailable" }
	if (!SEDITION.allowed({ state, empire, target, kind: row.id })) return { accepted: false, reason: "operation-unavailable" }
	if (row.id === PROCURE && !EVOPRED.procureAllowed({ state, empire, target })) return { accepted: false, reason: "operation-unavailable" } // M36
	return { accepted: true }
}

function start({ state, command }: StartParams): void {
	const { empire, target } = command
	const row = ROWS.get(command.operation)!
	const stock = state.stockpiles[empire]!.resources
	const cost = price({ state, command })
	stock.influence -= cost.influence
	stock.energy -= cost.energy
	SPY_NETWORKS.spend({ state, empire, target, amount: row.spyPower })
	state.espionage.operations.push({ empire, target, kind: command.operation, successes: 0, rolls: 0, revealed: false, start: state.day, fired: SEDITION.NOT_FIRED })
}

function finish({ state, operation, outcome }: FinishParams): void {
	state.espionage.operations = state.espionage.operations.filter((entry) => entry !== operation)
	SPY_NETWORKS.refund({ state, empire: operation.empire, target: operation.target, amount: rowOf(operation).spyPower })
	state.espionage.records.push({ empire: operation.empire, target: operation.target, kind: operation.kind, start: operation.start, end: state.day, rolls: operation.rolls, revealed: operation.revealed, outcome })
}

function roll({ state, operation }: RollParams): RollResult {
	const rng = STATE.rng({ state })
	const die = rng.randint(C.espionageOperationDiceRollMin, C.espionageOperationDiceRollMax)
	return { die, score: die + SPY_NETWORKS.rollBonus({ state, ...operation }) }
}

function reveal({ state, operation }: OperationRef): void {
	if (operation.revealed) return
	operation.revealed = true
	OPINION.add({ state, holder: operation.target, target: operation.empire, modifier: "caught-spying" })
	TRUST.add({ state, holder: operation.target, target: operation.empire, amount: -C.opDetectionTrustLoss })
}

function thirdParties({ state, operation }: OperationRef): number[] {
	const found: number[] = []
	for (let other = 0; other < state.galaxy.homes.length; other++) {
		if (other === operation.empire || other === operation.target || state.wars.eliminated.includes(other)) continue
		if (RELATIONS.hasContact({ state, a: other, b: operation.target })) found.push(other)
	}
	return found
}

function spreadOpinion({ state, operation, modifier }: OpinionSpreadParams): void {
	for (const holder of thirdParties({ state, operation })) OPINION.add({ state, holder, target: operation.target, modifier })
}

function extort({ state, operation }: OperationRef): void {
	const taken = Math.min(C.opExtortInfluence, state.stockpiles[operation.target]!.resources.influence)
	state.stockpiles[operation.target]!.resources.influence -= taken
	const gainer = state.stockpiles[operation.empire]!.resources
	gainer.influence = Math.min(RESOURCE_STOCK.INFLUENCE_CAP, gainer.influence + taken)
}

function steal({ state, operation }: OperationRef): void {
	const mine = new Set(state.techs[operation.empire])
	const stealable = state.techs[operation.target]!.filter((id) => !mine.has(id) && TREE.tech({ id }) !== undefined)
	if (stealable.length === 0) return
	const id = STATE.rng({ state }).choice(stealable)
	const tech = TREE.tech({ id })!
	state.research[operation.empire]!.areas[tech.area].progress += C.opStealTechShare * COST.of({ state, empire: operation.empire, id })
}

function sabotage({ state, operation }: OperationRef): void {
	const bases = STARBASE_RECORDS.ofEmpire({ state, empire: operation.target }).filter((base) => base.modules.length > 0)
	if (bases.length === 0) return
	const rng = STATE.rng({ state })
	const base = rng.choice(bases)
	base.modules.splice(rng.randint(0, base.modules.length - 1), 1)
	MODIFIERS.invalidate()
}

function spark({ state, operation }: OperationRef): void {
	const network = SPY_NETWORKS.networkOf({ state, empire: operation.empire, target: operation.target })
	if (network !== undefined) network.level = Math.max(0, network.level - COMMUNITY.sparkNetworkLoss)
	REBELLION.spark({ state, rebel: operation.empire })
}

function applyEffect({ state, operation }: OperationRef): void {
	switch (operation.kind) {
		case "gather-information":
			INTEL.add({ state, holder: operation.empire, target: operation.target, amount: C.opIntelGain })
			return
		case "diplomatic-incident":
			spreadOpinion({ state, operation, modifier: "diplomatic-incident" })
			return
		case "smear-campaign":
			spreadOpinion({ state, operation, modifier: "smear-campaign" })
			return
		case "extort-favors":
			extort({ state, operation })
			return
		case "steal-technology":
			steal({ state, operation })
			return
		case "sabotage-starbase":
			sabotage({ state, operation })
			return
		case "spark-rebellion":
			spark({ state, operation })
			return
		case "weaken-galactic-empire":
		case "target-seditionists":
			SEDITION.succeeded({ state, operation })
			return
		case "procure-dna": // M36
			EVOPRED.procure({ state, empire: operation.empire, target: operation.target })
	}
}

function advance({ state, operation }: OperationRef): void {
	if (SPY_NETWORKS.networkOf({ state, ...operation }) === undefined || state.wars.eliminated.includes(operation.target)) {
		finish({ state, operation, outcome: "cancelled" })
		return
	}
	if ((operation.kind === SPARK && REBELLION.sparkAborted({ state, target: operation.target })) || SEDITION.aborted({ state, operation })) {
		finish({ state, operation, outcome: "cancelled" })
		return
	}
	const { die, score } = roll({ state, operation })
	operation.rolls += 1
	if (die <= C.opDetectionRoll) reveal({ state, operation })
	if (score >= C.espionageOperationSuccessScore) operation.successes += 1
	else if (SEDITION.rollFailed({ state, operation })) {
		finish({ state, operation, outcome: "cancelled" })
		return
	}
	if (operation.kind === SPARK && score >= C.espionageOperationSuccessScore && REBELLION.sparkInvalid({ state })) {
		finish({ state, operation, outcome: "cancelled" })
		return
	}
	if (operation.successes < rowOf(operation).difficulty) return
	applyEffect({ state, operation })
	finish({ state, operation, outcome: "success" })
}

function month({ state }: StepParams): void {
	for (const operation of [...state.espionage.operations]) advance({ state, operation })
}

export const OPERATIONS = { rowOf, runningFor, validate, start, month }
