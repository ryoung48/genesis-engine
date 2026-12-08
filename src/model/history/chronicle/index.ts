import { CHRONICLE_CONFLICT } from "@/model/history/chronicle/conflict"
import { CHRONICLE_GOVERNMENT } from "@/model/history/chronicle/government"
import { CHRONICLE_LOG } from "@/model/history/chronicle/log"
import { CHRONICLE_REALMS } from "@/model/history/chronicle/realms"
import { STEERING } from "@/model/history/chronicle/steering"
import { CHRONICLE_SUBJECTS } from "@/model/history/chronicle/subjects"
import { CHRONICLE_TERRITORY } from "@/model/history/chronicle/territory"
import type {
	AdvanceParams,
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

function advance({ chronicle }: AdvanceParams): void {
	const { log, state, config } = chronicle
	const step = CHRONICLE_LOG.stepCount({ log })
	const start = log.startYear + step * config.stepYears
	CHRONICLE_LOG.checkpoint({ chronicle, step })
	CHRONICLE_LOG.beginStep({ log })
	const targets = STEERING.targetsAt({
		anchors: chronicle.anchors,
		year: start + config.stepYears,
	})
	const end = start + config.stepYears
	const anchorIndex = chronicle.anchors.findIndex(
		(anchor) => anchor.year >= end,
	)
	const ctx: StepContext = {
		chronicle,
		start,
		dt: config.stepYears,
		targets,
		capacity:
			chronicle.graph.capacity[
				Math.min(
					chronicle.graph.capacity.length - 1,
					anchorIndex < 0 ? chronicle.anchors.length - 1 : anchorIndex,
				)
			],
		realmCapacity: new Map(),
		colony: CHRONICLE_SUBJECTS.colonyBudget({
			chronicle,
			level: targets.level,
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
	const runtime = Object.defineProperties(
		{
			order: landOrder({ statehoodYear }),
			cursor: 0,
			open: [],
			government: null,
		},
		{
			random: { value: random },
			rng: {
				value: RNG.fromSource({
					random,
					nonPositiveWeightBehavior: "undefined",
				}),
			},
		},
	) as ChronicleRuntime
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
