import { CHRONICLE_CONFLICT } from "@/model/history/chronicle/conflict"
import { CHRONICLE_GOVERNMENT } from "@/model/history/chronicle/government"
import { CHRONICLE_LOG } from "@/model/history/chronicle/log"
import { CHRONICLE_REALMS } from "@/model/history/chronicle/realms"
import { STEERING } from "@/model/history/chronicle/steering"
import { CHRONICLE_SUBJECTS } from "@/model/history/chronicle/subjects"
import { CHRONICLE_TERRITORY } from "@/model/history/chronicle/territory"
import type {
	AdvanceParams,
	BaselineLandParams,
	Chronicle,
	ChronicleConfig,
	ChronicleRuntime,
	ExtendChronicleParams,
	LandOrderParams,
	RunChronicleParams,
	RunUntilParams,
	StateAtParams,
	StepContext,
} from "@/model/history/chronicle/types"
import { HASH } from "@/model/shared/random/hash"
import { RNG } from "@/model/shared/random/rng"
import { STATEHOOD_DATES } from "@/model/society/migration/statehood-dates"

const STEP_YEARS = 10
const SECESSION_SHARE = 0.6

const DEFAULT_CONFIG: ChronicleConfig = {
	stepYears: STEP_YEARS,
	secessionShare: SECESSION_SHARE,
}

function landOrder({ statehoodYear }: LandOrderParams) {
	const order: number[] = []
	for (let p = 0; p < statehoodYear.length; p++)
		if (Number.isFinite(statehoodYear[p])) order.push(p)
	return order.sort((x, y) => statehoodYear[x] - statehoodYear[y] || x - y)
}

function baselineLand({
	graph,
	statehoodYear,
	colonialYear,
}: BaselineLandParams) {
	const held = new Uint8Array(
		graph.landmassId.reduce((max, id) => Math.max(max, id), -1) + 1,
	)
	for (let p = 0; p < graph.count; p++)
		if (statehoodYear[p] <= colonialYear && graph.landmassId[p] >= 0)
			held[graph.landmassId[p]] = 1
	return held
}

function advance({ chronicle }: AdvanceParams): void {
	const { log, state, config } = chronicle
	const step = CHRONICLE_LOG.stepCount({ log })
	const start = log.startYear + step * config.stepYears
	CHRONICLE_LOG.checkpoint({ chronicle, step })
	CHRONICLE_LOG.beginStep({ log })
	const ctx: StepContext = {
		chronicle,
		start,
		dt: config.stepYears,
		targets: STEERING.targetsAt({
			anchors: chronicle.anchors,
			year: start + config.stepYears,
		}),
	}
	CHRONICLE_TERRITORY.openLand({ ctx })
	CHRONICLE_TERRITORY.expand({ ctx })
	CHRONICLE_CONFLICT.step({ ctx })
	CHRONICLE_TERRITORY.lifespan({ ctx })
	CHRONICLE_SUBJECTS.independence({ ctx })
	CHRONICLE_GOVERNMENT.step({ ctx })
	CHRONICLE_LOG.endStep({ log, step })
	state.year = start + config.stepYears
}

function runUntil({ chronicle, untilYear }: RunUntilParams): Chronicle {
	while (CHRONICLE_LOG.endYear({ log: chronicle.log }) < untilYear)
		advance({ chronicle })
	return chronicle
}

function run({
	graph,
	statehoodYear,
	anchors,
	colonialYear,
	seed,
	config,
	untilYear,
}: RunChronicleParams): Chronicle {
	const startYear = anchors[0].year - STATEHOOD_DATES.firstLeadYears
	const random = RNG.makeRng(HASH.keyed({ seed, key: "chronicle" }))
	const runtime: ChronicleRuntime = {
		random,
		rng: RNG.fromSource({ random, nonPositiveWeightBehavior: "undefined" }),
		order: landOrder({ statehoodYear }),
		cursor: 0,
		open: [],
		heldAtBaseline: baselineLand({ graph, statehoodYear, colonialYear }),
		government: null,
	}
	const chronicle: Chronicle = {
		graph,
		seed,
		config,
		anchors,
		statehoodYear,
		colonialYear,
		state: CHRONICLE_REALMS.create({ graph, year: startYear }),
		log: CHRONICLE_LOG.create({ startYear, stepYears: config.stepYears }),
		checkpoints: [],
		runtime,
	}
	return runUntil({ chronicle, untilYear })
}

function extend({
	chronicle,
	statehoodYear,
	anchors,
	untilYear,
}: ExtendChronicleParams): Chronicle {
	chronicle.statehoodYear = statehoodYear
	chronicle.anchors = anchors
	chronicle.runtime.order = landOrder({ statehoodYear })
	chronicle.runtime.heldAtBaseline = baselineLand({
		graph: chronicle.graph,
		statehoodYear,
		colonialYear: chronicle.colonialYear,
	})
	return runUntil({ chronicle, untilYear })
}

function stateAt({ chronicle, year }: StateAtParams) {
	return CHRONICLE_LOG.replay({ chronicle, year })
}

export const CHRONICLE = {
	defaultConfig: DEFAULT_CONFIG,
	run,
	extend,
	stateAt,
}
