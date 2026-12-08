import type {
	ApplyParams,
	AtomicParams,
	CheckpointParams,
	CreateLogParams,
	EmitParams,
	EndStepParams,
	EventAtParams,
	EventsOfParams,
	LogParams,
	RecordParams,
	ReplayParams,
	StepOfParams,
} from "@/model/history/chronicle/log/types"
import { CHRONICLE_REALMS } from "@/model/history/chronicle/realms"
import type {
	ChronicleEvent,
	ChronicleEventKind,
	ChronicleLog,
	ChronicleState,
	WarOutcome,
} from "@/model/history/chronicle/types"

const CHECKPOINT_YEARS = 250

const KINDS: ChronicleEventKind[] = [
	"owner",
	"birth",
	"death",
	"attitude",
	"alliance-start",
	"alliance-end",
	"vassal-start",
	"vassal-end",
	"colony-start",
	"colony-end",
	"war-start",
	"war-end",
	"government",
]

const OUTCOMES: WarOutcome[] = [
	"annexed",
	"transfer",
	"vassalized",
	"inconclusive",
]

function create({ startYear, stepYears }: CreateLogParams): ChronicleLog {
	return {
		startYear,
		stepYears,
		kinds: [],
		dates: [],
		a: [],
		b: [],
		c: [],
		groups: [],
		stepStart: [],
		group: 0,
		atomicDepth: 0,
	}
}

function stepCount({ log }: LogParams): number {
	return log.stepStart.length
}

function endYear({ log }: LogParams): number {
	return log.startYear + log.stepStart.length * log.stepYears
}

function beginStep({ log }: LogParams): void {
	log.stepStart.push(log.kinds.length)
}

function endStep({ log, step }: EndStepParams): void {
	const first = log.stepStart[step]
	const start = log.startYear + step * log.stepYears
	const groupCount =
		log.groups.length > first
			? 1 + log.groups[log.groups.length - 1] - log.groups[first]
			: 0
	for (let index = first; index < log.kinds.length; index++)
		log.dates[index] =
			start +
			(log.stepYears * (log.groups[index] - log.groups[first] + 0.5)) /
				groupCount
}

function apply({ state, graph, kind, a, b, c }: ApplyParams): void {
	switch (kind) {
		case "owner":
			CHRONICLE_REALMS.setOwner({ state, graph, province: a, realm: c })
			return
		case "birth": {
			const realm = CHRONICLE_REALMS.spawn({ state, seat: b, government: c })
			if (realm !== a) throw new Error("Chronicle birth id out of sequence")
			return
		}
		case "death":
			CHRONICLE_REALMS.kill({ state, realm: a })
			return
		case "attitude":
			CHRONICLE_REALMS.setAttitude({ state, a, b, value: c })
			return
		case "alliance-start":
			CHRONICLE_REALMS.setAlliance({ state, a, b, allied: true })
			return
		case "alliance-end":
			CHRONICLE_REALMS.setAlliance({ state, a, b, allied: false })
			return
		case "vassal-start":
			CHRONICLE_REALMS.setTie({
				state,
				subject: a,
				overlord: b,
				tie: CHRONICLE_REALMS.vassalTie,
			})
			return
		case "colony-start":
			CHRONICLE_REALMS.setTie({
				state,
				subject: a,
				overlord: b,
				tie: CHRONICLE_REALMS.colonyTie,
			})
			return
		case "vassal-end":
		case "colony-end":
			CHRONICLE_REALMS.setTie({ state, subject: a, overlord: -1, tie: 0 })
			return
		case "government":
			CHRONICLE_REALMS.setGovernment({ state, realm: a, government: b })
			return
		case "war-start":
		case "war-end":
			return
	}
}

function emit({ log, state, graph, kind, a, b, c }: EmitParams): void {
	if (log.atomicDepth === 0) log.group++
	log.kinds.push(KINDS.indexOf(kind))
	log.groups.push(log.group)
	log.dates.push(0)
	log.a.push(a)
	log.b.push(b)
	log.c.push(c)
	apply({ state, graph, kind, a, b, c })
}

function record({ chronicle, kind, a, b, c }: RecordParams): void {
	emit({
		log: chronicle.log,
		state: chronicle.state,
		graph: chronicle.graph,
		kind,
		a,
		b,
		c,
	})
}

function atomic({ chronicle, action }: AtomicParams): void {
	const { log } = chronicle
	if (log.atomicDepth === 0) log.group++
	log.atomicDepth++
	try {
		action()
	} finally {
		log.atomicDepth--
	}
}

function stepOf({ log, year }: StepOfParams): number {
	const step = Math.floor((year - log.startYear) / log.stepYears)
	return Math.max(0, Math.min(log.stepStart.length - 1, step))
}

function eventAt({ log, index }: EventAtParams): ChronicleEvent {
	return {
		kind: KINDS[log.kinds[index]],
		date: log.dates[index],
		a: log.a[index],
		b: log.b[index],
		c: log.c[index],
	}
}

function events({ log }: EventsOfParams): ChronicleEvent[] {
	const list: ChronicleEvent[] = []
	for (let index = 0; index < log.kinds.length; index++)
		list.push(eventAt({ log, index }))
	return list
}

function checkpointEvery({ log }: LogParams): number {
	return Math.max(1, Math.round(CHECKPOINT_YEARS / log.stepYears))
}

function checkpoint({ chronicle, step }: CheckpointParams): void {
	if (step % checkpointEvery({ log: chronicle.log }) !== 0) return
	chronicle.checkpoints.push({
		step,
		state: CHRONICLE_REALMS.copy({ state: chronicle.state }),
	})
}

function replay({ chronicle, year }: ReplayParams): ChronicleState {
	const { log, graph } = chronicle
	if (log.stepStart.length === 0)
		return CHRONICLE_REALMS.copy({ state: chronicle.checkpoints[0].state })
	const step = stepOf({ log, year })
	let base = chronicle.checkpoints[0]
	for (const candidate of chronicle.checkpoints)
		if (candidate.step <= step) base = candidate
	const state = CHRONICLE_REALMS.copy({ state: base.state })
	const last =
		step + 1 < log.stepStart.length ? log.stepStart[step + 1] : log.kinds.length
	for (let index = log.stepStart[base.step]; index < last; index++) {
		if (log.dates[index] > year) break
		apply({
			state,
			graph,
			kind: KINDS[log.kinds[index]],
			a: log.a[index],
			b: log.b[index],
			c: log.c[index],
		})
	}
	state.year = year
	return state
}

export const CHRONICLE_LOG = {
	kinds: KINDS,
	outcomes: OUTCOMES,
	create,
	stepCount,
	endYear,
	beginStep,
	endStep,
	emit,
	record,
	atomic,
	stepOf,
	eventAt,
	events,
	checkpoint,
	replay,
}
