import { RULER_RELATIONS } from "@/model/history/record/rulers/relations"
import type {
	RulerHouse,
	RulerKin,
	RulerRef,
} from "@/model/history/record/rulers/types"
import type {
	CensusDeployment,
	CensusEconomy,
} from "@/model/history/record/types"
import type {
	FlushJournalParams,
	JournalPlannedChild,
	JournalRelationChange,
	JournalTransaction,
	KinsParams,
	PendingJournal,
	PlannedChildParams,
	RecordCoalitionParams,
	RecordHeirCancelledParams,
	RecordHeirFulfilledParams,
	RecordHeirPlanParams,
	RecordProvinceChangeParams,
	RecordProvinceParams,
	RecordRelationParams,
	RecordRulerParams,
	RulerDeparture,
} from "@/model/history/sim/engine/journal/types"
import { COMMITMENT } from "@/model/history/sim/engine/military/commitment"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import { STATE_RULERS } from "@/model/history/sim/engine/state/rulers"
import type {
	EngineNote,
	HistoryState,
} from "@/model/history/sim/engine/state/types"

function pending(): PendingJournal {
	return {
		roads: null,
		parents: new Map(),
		relations: new Map(),
		occupations: new Map(),
		statuses: new Map(),
		coalitions: [],
		rulers: new Set(),
		heirCreations: [],
		heirFulfillments: [],
		heirCancellations: [],
	}
}

function recordProvince({ changes, change }: RecordProvinceChangeParams): void {
	const current = changes.get(change.province)
	if (current) current.after = change.after
	else
		changes.set(change.province, {
			province: change.province,
			before: change.before,
			after: change.after,
		})
}

function parent(params: RecordProvinceParams): void {
	recordProvince({
		changes: params.state.pendingJournal.parents,
		change: params,
	})
}

function occupation(params: RecordProvinceParams): void {
	recordProvince({
		changes: params.state.pendingJournal.occupations,
		change: params,
	})
}

function status(params: RecordProvinceParams): void {
	recordProvince({
		changes: params.state.pendingJournal.statuses,
		change: params,
	})
}

function ruler({ state, p }: RecordRulerParams): void {
	state.pendingJournal.rulers.add(p)
}

function plannedChild({
	state,
	child,
}: PlannedChildParams): JournalPlannedChild {
	return {
		ref: STATE_RULERS.ref({ state, ruler: child }),
		birthTimeMs: child.birthMs,
	}
}

function heirPlan({
	state,
	root,
	owner,
	relation,
	primary,
	juniors,
}: RecordHeirPlanParams): void {
	state.pendingJournal.heirCreations.push({
		root,
		owner: STATE_RULERS.ref({ state, ruler: owner }),
		birthTimeMs: owner.birthMs,
		relation,
		heir: primary ? plannedChild({ state, child: primary }) : null,
		juniors: juniors.map((child) => plannedChild({ state, child })),
	})
}

function heirFulfilled({
	state,
	root,
	rulerId,
	relation,
	house,
	claim,
	successor,
}: RecordHeirFulfilledParams): void {
	state.pendingJournal.heirFulfillments.push({
		root,
		rulerId,
		relation,
		house,
		claim,
		successor: STATE_RULERS.ref({ state, ruler: successor }),
		birthTimeMs: successor.birthMs,
	})
}

function heirCancelled({
	state,
	root,
	rulerId,
	reason,
}: RecordHeirCancelledParams): void {
	state.pendingJournal.heirCancellations.push({ root, rulerId, reason })
}

function relation({ state, x, y, before, after }: RecordRelationParams): void {
	const key = x * state.P + y
	const current = state.pendingJournal.relations.get(key)
	if (current) current.after = after
	else {
		const change: JournalRelationChange = { x, y, before, after }
		state.pendingJournal.relations.set(key, change)
	}
}

function coalition({
	state,
	warId,
	goal,
	attackers,
	defenders,
}: RecordCoalitionParams): void {
	state.pendingJournal.coalitions.push({ warId, goal, attackers, defenders })
}

function censusEconomy(state: HistoryState): CensusEconomy {
	const roots: number[] = []
	for (let p = 0; p < state.P; p++)
		if (!state.desolate[p] && !state.stateless[p] && state.parentCurrent[p] < 0)
			roots.push(p)
	return {
		nations: Int32Array.from(roots),
		treasury: Float32Array.from(roots, (p) => state.treasuryCurrent[p]),
		revenue: Float32Array.from(roots, (p) => state.revenueCurrent[p]),
		army: Float32Array.from(roots, (p) => state.armyCurrent[p]),
		professionalShare: Float32Array.from(
			roots,
			(p) => RECRUITMENT.realmTargets({ state, nation: p }).professionalShare,
		),
		ships: Float32Array.from(roots, (p) => Math.round(state.shipsCurrent[p])),
		deployments: roots.map((p) => {
			const rows: CensusDeployment[] = []
			for (const war of COMMITMENT.warsOf({ state, nation: p })) {
				const troops = COMMITMENT.soldiers({ state, nation: p, war })
				if (troops > 0) rows.push({ warId: war.idx, troops })
			}
			return rows
		}),
		budgets: roots.map((p) => {
			const budget = state.treasuryBudgetCurrent.get(p)
			return budget ? { ...budget } : null
		}),
	}
}

function setKin(kins: Map<number, RulerKin>, heir: RulerRef, kin: RulerKin) {
	if (!kins.has(heir.rulerId)) kins.set(heir.rulerId, kin)
}

function successionKin({ data }: EngineNote): RulerKin | null {
	const late = STATE_RULERS.readNote({ data, prefix: "dying" })
	const heir = STATE_RULERS.readNote({ data, prefix: "heir" })
	if (data.system === "election")
		return data.house === "same" ? { relation: "kinsman", late } : null
	if (data.system !== "single_heir") return null
	const relation = RULER_RELATIONS.ofOutcome({
		house: data.house as RulerHouse,
		claim: data.claim as number,
	})
	if (relation === "none") return null
	if (relation === "daughterLine")
		return heir.dynasty >= 0 && heir.dynasty !== late.dynasty
			? { relation, late }
			: null
	return { relation, late }
}

function kinsOf({ notes }: KinsParams): Map<number, RulerKin> {
	const kins = new Map<number, RulerKin>()
	for (const note of notes) {
		const data = note.data
		if (note.tag === "succession") {
			const kin = successionKin(note)
			if (kin)
				setKin(kins, STATE_RULERS.readNote({ data, prefix: "heir" }), kin)
		} else if (note.tag === "usurpation") {
			if (data.kinsman)
				setKin(kins, STATE_RULERS.readNote({ data, prefix: "usurper" }), {
					relation: "kinsman",
					late: STATE_RULERS.readNote({ data, prefix: "ward" }),
				})
		} else if (note.tag === "partition") {
			const late = STATE_RULERS.readNote({ data, prefix: "late" })
			for (const heir of STATE_RULERS.readNoteColumns({ data, prefix: "heir" }))
				setKin(kins, heir, { relation: "son", late })
		} else if (note.tag === "rebellion" && data.pretender) {
			const succession = notes.findLast(
				(other) =>
					other.tag === "succession" && other.data.nation === data.overlord,
			)
			if (!succession) continue
			const late = STATE_RULERS.readNote({
				data: succession.data,
				prefix: "dying",
			})
			const pretender = STATE_RULERS.readNote({ data, prefix: "pretender" })
			if (late.dynasty >= 0 && pretender.dynasty === late.dynasty)
				setKin(kins, pretender, { relation: "kinsman", late })
		}
	}
	return kins
}

function flush({
	state,
	noteCursor,
	census,
	initial,
}: FlushJournalParams): void {
	const pendingJournal = state.pendingJournal
	if (
		!initial &&
		!census &&
		state.events.length === noteCursor &&
		pendingJournal.parents.size === 0 &&
		pendingJournal.relations.size === 0 &&
		pendingJournal.occupations.size === 0 &&
		pendingJournal.statuses.size === 0 &&
		pendingJournal.coalitions.length === 0 &&
		pendingJournal.rulers.size === 0 &&
		pendingJournal.heirCreations.length === 0 &&
		pendingJournal.heirFulfillments.length === 0 &&
		pendingJournal.heirCancellations.length === 0 &&
		!pendingJournal.roads
	)
		return
	const parents = [...pendingJournal.parents.values()].filter(
		(change) => change.before !== change.after,
	)
	const relations = [...pendingJournal.relations.values()].filter(
		(change) => change.before !== change.after,
	)
	const occupations = [...pendingJournal.occupations.values()].filter(
		(change) => change.before !== change.after,
	)
	const statuses = [...pendingJournal.statuses.values()].filter(
		(change) => change.before !== change.after,
	)
	const notes = state.events.slice(noteCursor)
	const rulerRoots = new Set<number>(pendingJournal.rulers)
	if (initial) {
		for (let root = 0; root < state.P; root++)
			if (
				!state.desolate[root] &&
				!state.stateless[root] &&
				state.parentCurrent[root] < 0
			)
				rulerRoots.add(root)
	}
	const departures = new Map<number, RulerDeparture>()
	if (rulerRoots.size > 0)
		for (const note of notes) {
			if (note.tag === "succession")
				departures.set(note.data.nation as number, "natural")
			else if (note.tag === "usurpation" || note.tag === "regime change")
				departures.set(note.data.nation as number, "deposed")
		}
	const kins = rulerRoots.size > 0 ? kinsOf({ notes }) : null
	const rulers = [...rulerRoots]
		.filter(
			(root) =>
				root >= 0 &&
				root < state.P &&
				state.parentCurrent[root] < 0 &&
				STATE_RULERS.has({ state, p: root }),
		)
		.map((root) => {
			const ref = STATE_RULERS.ref({
				state,
				ruler: STATE_RULERS.read({ state, p: root }),
			})
			return {
				root,
				...ref,
				birthTimeMs: state.leaderRuntime.birth[root],
				regency: state.regency[root] === 1,
				deathCause: departures.get(root) ?? null,
				kin: kins?.get(ref.rulerId) ?? null,
			}
		})
	const keyframe = census
		? {
				timeMs: state.time,
				urban: state.popUrbanCurrent.slice(),
				rural: state.popRuralCurrent.slice(),
				development: state.developmentCurrent.slice(),
				techLevel: state.techLevelCurrent.slice(),
				economy: censusEconomy(state),
			}
		: null
	if (census)
		for (const budget of state.treasuryBudgetCurrent.values()) {
			budget.plunder = 0
			budget.tributeReceived = 0
			budget.indemnityReceived = 0
			budget.boughtPeace = 0
			budget.succession = 0
			budget.coronationExpenses = 0
			budget.otherChangesTotal = 0
		}
	if (
		parents.length > 0 ||
		relations.length > 0 ||
		occupations.length > 0 ||
		statuses.length > 0 ||
		pendingJournal.coalitions.length > 0 ||
		pendingJournal.heirCreations.length > 0 ||
		pendingJournal.heirFulfillments.length > 0 ||
		pendingJournal.heirCancellations.length > 0 ||
		rulers.length > 0 ||
		notes.length > 0 ||
		keyframe ||
		pendingJournal.roads
	) {
		state.journal.push({
			transactionId: state.journalSequence++,
			timeMs: state.time,
			parents,
			relations,
			occupations,
			statuses,
			coalitions: pendingJournal.coalitions,
			rulers,
			heirCreations: pendingJournal.heirCreations,
			heirFulfillments: pendingJournal.heirFulfillments,
			heirCancellations: pendingJournal.heirCancellations,
			notes,
			census: keyframe,
			roads: pendingJournal.roads,
		})
	}
	pendingJournal.roads = null
	pendingJournal.parents.clear()
	pendingJournal.relations.clear()
	pendingJournal.occupations.clear()
	pendingJournal.statuses.clear()
	pendingJournal.coalitions = []
	pendingJournal.rulers.clear()
	pendingJournal.heirCreations = []
	pendingJournal.heirFulfillments = []
	pendingJournal.heirCancellations = []
}

function transferList(journal: JournalTransaction[]): Transferable[] {
	return journal.flatMap((transaction) => [
		...(transaction.census
			? [
					transaction.census.urban.buffer,
					transaction.census.rural.buffer,
					transaction.census.development.buffer,
					transaction.census.techLevel.buffer,
				]
			: []),
		...(transaction.roads
			? [
					...Object.values(transaction.roads.added).map(
						(array) => array.buffer,
					),
					...Object.values(transaction.roads.released).map(
						(array) => array.buffer,
					),
				]
			: []),
	])
}

function releaseSent(state: HistoryState): void {
	state.journal.length = 0
	state.events.length = 0
}

export const JOURNAL = {
	pending,
	parent,
	occupation,
	status,
	ruler,
	heirPlan,
	heirFulfilled,
	heirCancelled,
	relation,
	coalition,
	flush,
	releaseSent,
	transferList,
}
