import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { AI_BUDGET } from "@/model/starreach/ai/budget"
import { AI_AUTOMATION } from "@/model/starreach/ai/economy/automation"
import { AI_DESIGNATION } from "@/model/starreach/ai/economy/designation"
import { AI_ECONOMY_PLAN } from "@/model/starreach/ai/economy/plan"
import type {
	ColoniesParams,
	ColonyParams,
	DeficitRank,
	EmpireParams,
	MetricParams,
	Offer,
	OfferParams,
	OffersParams,
	Outcome,
	PrioritizeParams,
	QueueFirstParams,
	RankedColony,
	RuralParams,
	RuralResource,
	ServingParams,
	TryParams,
} from "@/model/starreach/ai/economy/types"
import { COLONY } from "@/model/starreach/colonies"
import { BLOCKERS } from "@/model/starreach/colonies/blockers"
import { QUEUE } from "@/model/starreach/colonies/queue"
import type { QueueCommand } from "@/model/starreach/colonies/queue/types"
import type { Colony } from "@/model/starreach/colonies/types"
import { COMMANDS } from "@/model/starreach/commands"
import type {
	DeficitResource,
	ResourceId,
} from "@/model/starreach/economy/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { TABLES } from "@/model/starreach/tables"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const CONSTANTS = TABLES.economy().constants[0]
const AI_PLANET_AMENITY_TARGET = CONSTANTS.aiPlanetAmenityTarget
const AI_DEFICIT_HORIZON_MONTHS = 12
const AI_DEFICIT_LEAD_MONTHS = 24
const DEFICIT_RESOURCES: readonly DeficitResource[] = [
	"food",
	"energy",
	"consumer-goods",
	"minerals",
	"unity",
	"trade",
]
const RURAL_RESOURCES: readonly RuralResource[] = ["food", "energy", "minerals"]
const RURAL_DISTRICT: Record<RuralResource, string> = {
	food: "farming",
	energy: "generator",
	minerals: "mining",
}
const GROWTH_RESOURCES: readonly ResourceId[] = [
	"minerals",
	"energy",
	"food",
	"alloys",
	"consumer-goods",
	"unity",
	"physics",
	"society",
	"engineering",
]

function idle({ state, empire }: EmpireParams): Colony[] {
	return state.colonies.filter(
		(colony) => colony.empire === empire && colony.queue.length === 0,
	)
}

function deficits({ state, empire }: EmpireParams): DeficitResource[] {
	const stock = state.stockpiles[empire]!
	const ranked: DeficitRank[] = []
	for (const resource of DEFICIT_RESOURCES) {
		const net = stock.net[resource]
		const flagged = stock.deficits[resource]
		const draining =
			resource !== "trade" &&
			net < 0 &&
			stock.resources[resource] + AI_DEFICIT_LEAD_MONTHS * net < 0
		if (flagged || draining) ranked.push({ resource, flagged, net })
	}
	ranked.sort((a, b) => Number(b.flagged) - Number(a.flagged) || a.net - b.net)
	return ranked.map((entry) => entry.resource)
}

function planned({ state, empire }: EmpireParams): readonly ResourceId[] {
	const usesConsumerGoods = !EMPIRE_TYPES.gestalt({
		empireType: state.empireTypes[empire]!,
	})
	return AI_ECONOMY_PLAN.unmet({
		net: state.stockpiles[empire]!.net,
		usesConsumerGoods,
	})
}

function growthOrder({ state, empire }: EmpireParams): ResourceId[] {
	const { net } = state.stockpiles[empire]!
	const unmet = planned({ state, empire })
	const rest = GROWTH_RESOURCES.filter(
		(resource) => !unmet.includes(resource),
	).sort((a, b) => net[a] - net[b])
	return [...unmet, ...rest]
}

function offerOf({ state, colony, command }: OfferParams): Offer | undefined {
	if (command === undefined) return undefined
	const cost = QUEUE.quote({ state, command })
	if (cost === undefined) return undefined
	const result = COMMANDS.validate({ state, command })
	if (
		result.accepted === false &&
		(result.reason !== "unaffordable" ||
			!AI_AUTOMATION.obtainable({ state, command }))
	)
		return undefined
	const minerals = cost.minerals ?? 0
	const price = Object.values(cost).reduce((sum, amount) => sum + amount, 0)
	return {
		colony,
		command,
		price,
		minerals,
		affordable:
			result.accepted &&
			AI_BUDGET.affords({
				state,
				empire: colony.empire,
				category: "planets",
				cost,
			}),
	}
}

function offersOf({ state, colonies, goal }: OffersParams): Offer[] {
	return MODIFIERS.frozen(() => {
		const found: Offer[] = []
		for (const colony of colonies) {
			const command =
				goal === undefined
					? AI_AUTOMATION.propose({ state, colony })
					: AI_AUTOMATION.proposeFor({ state, colony, goal })
			const offer = offerOf({ state, colony, command })
			if (offer !== undefined) found.push(offer)
		}
		return found
	})
}

function cheapestFirst(params: OffersParams): Offer[] {
	return offersOf(params).sort(
		(a, b) =>
			Number(b.affordable) - Number(a.affordable) ||
			a.price - b.price ||
			a.colony.id - b.colony.id,
	)
}

function serving({ state, colonies, metric }: ServingParams): Colony[] {
	return MODIFIERS.frozen(() =>
		colonies.filter((colony) =>
			AI_AUTOMATION.focus({ state, colony }).has(metric),
		),
	)
}

function prioritize({
	state,
	colonies,
	goals,
}: PrioritizeParams): RankedColony[] {
	return MODIFIERS.frozen(() =>
		colonies
			.map((colony) => {
				const focus = AI_AUTOMATION.focus({ state, colony })
				const index = goals.findIndex((metric) => focus.has(metric))
				return { colony, rank: index < 0 ? goals.length : index }
			})
			.sort((a, b) => a.rank - b.rank || a.colony.id - b.colony.id),
	)
}

function tryCommand({ state, command, category }: TryParams): boolean {
	return (
		COMMANDS.validate({ state, command }).accepted &&
		AI_BUDGET.apply({ state, command, category }).accepted
	)
}

function queueFirst({ state, offers }: QueueFirstParams): Outcome {
	const first = offers[0]
	if (first === undefined) return "none"
	if (!first.affordable) return "waiting"
	return AI_BUDGET.apply({ state, command: first.command, category: "planets" })
		.accepted
		? "queued"
		: "none"
}

function bestBlocker({ state, colony }: ColonyParams): number {
	let pick = -1
	let best = Number.NEGATIVE_INFINITY
	const free = COLONY.freeSlots({ state, colony: colony.id })
	const ids = state.worlds.deposits.blockers[colony.body] ?? []
	for (let index = 0; index < ids.length; index++) {
		const row = BLOCKERS.row(ids[index]!)
		if (!row) continue
		const price = Object.values(row.clearCost).reduce(
			(sum, amount) => sum + amount,
			0,
		)
		const reward = row.createsPops ? TABLES.blockers().constants[0].popBlockerWeight : 0
		const slots = Math.max(0, -row.districtCapAdd)
		const resource = Number(row.swapAll || row.swapTypes.length > 0)
		const score =
			(reward + slots * (free <= 1 ? 2 : 1) + resource) /
			Math.max(1, price * row.clearDays)
		const command = {
			kind: "clear-blocker",
			empire: colony.empire,
			colony: colony.id,
			blockerIndex: index,
		} as const
		if (score > best && COMMANDS.validate({ state, command }).accepted) {
			pick = index
			best = score
		}
	}
	return pick
}

function unblock({ state, colonies }: ColoniesParams): boolean {
	const ordered = [...colonies].sort(
		(a, b) =>
			COLONY.totalPops({ groups: b.groups }) -
				COLONY.totalPops({ groups: a.groups }) || a.id - b.id,
	)
	for (const colony of ordered) {
		const blocker = bestBlocker({ state, colony })
		if (blocker >= 0) {
			const command = {
				kind: "clear-blocker",
				empire: colony.empire,
				colony: colony.id,
				blockerIndex: blocker,
			} as const
			if (tryCommand({ state, command, category: "deposit_blockers" }))
				return true
		} else if (
			tryCommand({
				state,
				command: {
					kind: "upgrade-capital",
					empire: colony.empire,
					colony: colony.id,
				},
				category: "planets",
			})
		)
			return true
	}
	return false
}

function clearAhead({ state, empire }: EmpireParams): void {
	for (const colony of idle({ state, empire })) {
		const ids = state.worlds.deposits.blockers[colony.body] ?? []
		if (!ids.length) continue
		const blockerIndex = bestBlocker({ state, colony })
		if (blockerIndex < 0) continue
		const row = BLOCKERS.row(ids[blockerIndex]!)!
		const free = COLONY.freeSlots({ state, colony: colony.id })
		const stock = state.stockpiles[empire]!
		if (
			stock.net.energy < 0 &&
			stock.resources.energy + AI_DEFICIT_HORIZON_MONTHS * stock.net.energy <
				(row.clearCost.energy ?? 0)
		)
			continue
		if (!row.createsPops && row.id !== "failing-infrastructure") {
			if (
				free > 1 ||
				row.districtCapAdd >= 0 ||
				!AI_BUDGET.affords({
					state,
					empire,
					category: "deposit_blockers",
					cost: row.clearCost,
				})
			)
				continue
		}
		if (
			row.id === "failing-infrastructure" &&
			free > 0 &&
			(colony.districts.city <= CONSTANTS.startingCapital.districts.city! ||
				AI_AUTOMATION.housingShort({ state, colony }))
		)
			continue
		tryCommand({
			state,
			command: {
				kind: "clear-blocker",
				empire,
				colony: colony.id,
				blockerIndex,
			},
			category: "deposit_blockers",
		})
	}
}

function fixDeficit({ state, empire, metric }: MetricParams): Outcome {
	const colonies = idle({ state, empire })
	const outcome = queueFirst({
		state,
		offers: cheapestFirst({
			state,
			colonies: serving({ state, colonies, metric }),
			goal: metric,
		}),
	})
	if (outcome !== "none") return outcome
	return unblock({ state, colonies }) ? "queued" : "none"
}

function crime({ state, empire }: EmpireParams): Outcome {
	let outcome: Outcome = "none"
	for (const colony of state.colonies)
		if (colony.empire === empire) AI_AUTOMATION.enforcerMicro({ state, colony })
	for (const colony of idle({ state, empire })) {
		const offer = MODIFIERS.frozen(() =>
			offerOf({
				state,
				colony,
				command: AI_AUTOMATION.crimeProposal({ state, colony }),
			}),
		)
		const result = queueFirst({
			state,
			offers: offer === undefined ? [] : [offer],
		})
		if (result === "waiting" || outcome === "none") outcome = result
	}
	return outcome
}

function amenities({ state, empire }: EmpireParams): Outcome {
	let outcome: Outcome = "none"
	for (const colony of idle({ state, empire })) {
		if (
			colony.stability.amenities - colony.stability.use >=
			AI_PLANET_AMENITY_TARGET
		)
			continue
		const offer = MODIFIERS.frozen(() =>
			offerOf({
				state,
				colony,
				command: AI_AUTOMATION.amenityProposal({ state, colony }),
			}),
		)
		const result = queueFirst({
			state,
			offers: offer === undefined ? [] : [offer],
		})
		if (result === "waiting" || outcome === "none") outcome = result
	}
	return outcome
}

function housing({ state, empire }: EmpireParams): Outcome {
	let outcome: Outcome = "none"
	for (const colony of idle({ state, empire })) {
		if (!AI_AUTOMATION.housingShort({ state, colony })) continue
		const upgrade = {
			kind: "upgrade-capital",
			empire,
			colony: colony.id,
		} as const
		if (tryCommand({ state, command: upgrade, category: "planets" })) {
			if (outcome === "none") outcome = "queued"
			continue
		}
		const offer = MODIFIERS.frozen(() =>
			offerOf({
				state,
				colony,
				command: AI_AUTOMATION.housingProposal({ state, colony }),
			}),
		)
		const result = queueFirst({
			state,
			offers: offer === undefined ? [] : [offer],
		})
		if (result === "waiting" || outcome === "none") outcome = result
	}
	return outcome
}

function ruralNeeds({ state, empire }: EmpireParams): RuralResource[] {
	const queued = new Set<string>()
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		for (const item of colony.queue)
			if (item.kind === "district") queued.add(item.target)
	}
	const short = new Set<ResourceId>([
		...deficits({ state, empire }),
		...planned({ state, empire }).filter((resource) => resource === "food"),
	])
	return RURAL_RESOURCES.filter(
		(resource) => short.has(resource) && !queued.has(RURAL_DISTRICT[resource]),
	)
}

function ruralProposal({
	state,
	colony,
	needs,
}: RuralParams): QueueCommand | undefined {
	const focus = AI_AUTOMATION.focus({ state, colony })
	for (const goal of needs) {
		if (!focus.has(goal))
			return AI_AUTOMATION.proposeRural({ state, colony, goal })
	}
	return undefined
}

function grow({ state, empire }: EmpireParams): void {
	const goals = growthOrder({ state, empire })
	const needs = ruralNeeds({ state, empire })
	const pending = idle({ state, empire })
	while (pending.length > 0) {
		const { colony, rank } = prioritize({ state, colonies: pending, goals })[0]!
		pending.splice(pending.indexOf(colony), 1)
		const rural =
			needs.length > 0
				? MODIFIERS.frozen(() => ruralProposal({ state, colony, needs }))
				: undefined
		const offer = MODIFIERS.frozen(() =>
			offerOf({
				state,
				colony,
				command:
					rural ??
					AI_AUTOMATION.propose({ state, colony }) ??
					AI_AUTOMATION.proposeJobs({ state, colony, goals }),
			}),
		)
		if (
			offer === undefined ||
			queueFirst({ state, offers: [offer] }) !== "queued"
		)
			continue
		if (rural?.kind === "queue-district")
			needs.splice(
				0,
				needs.length,
				...needs.filter(
					(resource) => RURAL_DISTRICT[resource] !== rural.district,
				),
			)
		else if (rural === undefined && rank < goals.length)
			goals.push(...goals.splice(rank, 1))
	}
}

function empireStep({ state, empire }: EmpireParams): void {
	AI_DESIGNATION.assign({
		state,
		empire,
		goals: [...deficits({ state, empire }), ...planned({ state, empire })],
	})
	const worst = deficits({ state, empire })[0]
	if (
		worst !== undefined &&
		fixDeficit({ state, empire, metric: worst }) === "waiting"
	)
		return
	if (crime({ state, empire }) === "waiting") return
	if (amenities({ state, empire }) === "waiting") return
	clearAhead({ state, empire })
	if (housing({ state, empire }) === "waiting") return
	grow({ state, empire })
}

function mineralShortfall({ state, empire }: EmpireParams): number {
	const colonies = idle({ state, empire })
	if (colonies.length === 0) return 0
	const worst = deficits({ state, empire })[0]
	const order = growthOrder({ state, empire })
	const goals = worst === undefined ? order : [worst, ...order]
	const first = offersOf({
		state,
		colonies: prioritize({ state, colonies, goals }).map(
			(entry) => entry.colony,
		),
		goal: undefined,
	})[0]
	if (first === undefined || first.affordable) return 0
	return Math.max(
		0,
		first.minerals - state.stockpiles[empire]!.resources.minerals,
	)
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		empireStep({ state, empire })
	}
}

export const AI_ECONOMY = {
	AI_PLANET_AMENITY_TARGET,
	AI_DEFICIT_HORIZON_MONTHS,
	AI_DEFICIT_LEAD_MONTHS,
	mineralShortfall,
	step,
}
