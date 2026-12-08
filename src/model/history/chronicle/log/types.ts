import type {
	Chronicle,
	ChronicleEventKind,
	ChronicleGraph,
	ChronicleLog,
	ChronicleState,
} from "@/model/history/chronicle/types"

export interface CreateLogParams {
	startYear: number
	stepYears: number
}

export interface LogParams {
	log: ChronicleLog
}

interface EventFields {
	kind: ChronicleEventKind
	a: number
	b: number
	c: number
}

export interface ApplyParams extends EventFields {
	state: ChronicleState
	graph: ChronicleGraph
}

export interface EmitParams extends ApplyParams {
	log: ChronicleLog
}

export interface EndStepParams {
	log: ChronicleLog
	step: number
}

export interface StepOfParams {
	log: ChronicleLog
	year: number
}

export interface EventAtParams {
	log: ChronicleLog
	index: number
}

export interface ReplayParams {
	chronicle: Chronicle
	year: number
}

export interface CheckpointParams {
	chronicle: Chronicle
	step: number
}

export interface EventsOfParams {
	log: ChronicleLog
}

export interface RecordParams extends EventFields {
	chronicle: Chronicle
}

export interface AtomicParams {
	chronicle: Chronicle
	action: () => void
}
