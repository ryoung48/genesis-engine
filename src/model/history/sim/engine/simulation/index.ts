import { ECONOMY } from "@/model/history/sim/engine/economy"
import { EVENT_HEAP } from "@/model/history/sim/engine/event-heap"
import { BATTLE } from "@/model/history/sim/engine/events/battle"
import { DIPLOMACY } from "@/model/history/sim/engine/events/diplomacy"
import { ROYAL_MARRIAGE } from "@/model/history/sim/engine/events/diplomacy/marriage"
import { DISEASE } from "@/model/history/sim/engine/events/disease"
import { POPULATION } from "@/model/history/sim/engine/events/population"
import { RAID } from "@/model/history/sim/engine/events/raid"
import { SIEGE } from "@/model/history/sim/engine/events/siege"
import { STATEHOOD } from "@/model/history/sim/engine/events/statehood"
import { SUCCESSION } from "@/model/history/sim/engine/events/succession"
import { REGENCY } from "@/model/history/sim/engine/events/succession/regency"
import { TAX } from "@/model/history/sim/engine/events/tax"
import { WAR } from "@/model/history/sim/engine/events/war"
import { FIELDS } from "@/model/history/sim/engine/fields"
import { HISTORY_RNG } from "@/model/history/sim/engine/history-rng"
import { JOURNAL } from "@/model/history/sim/engine/journal"
import { KNOWLEDGE } from "@/model/history/sim/engine/knowledge"
import { LAND_SHARES } from "@/model/history/sim/engine/land-shares"
import { MILITARY } from "@/model/history/sim/engine/military"
import { ROADS } from "@/model/history/sim/engine/roads"
import type {
	ProcessEventsUntilParams,
	SeedColonyRelationsParams,
	SimulateUntilParams,
} from "@/model/history/sim/engine/simulation/types"
import { InitHistoryParams } from "@/model/history/sim/engine/simulation/types"
import { STATE } from "@/model/history/sim/engine/state"
import { HEIR_PLAN } from "@/model/history/sim/engine/state/rulers/heirs"
import type { HistoryState } from "@/model/history/sim/engine/state/types"
import { TIMING } from "@/model/shared/timing"
import { UNITS } from "@/model/shared/units"

function seedColonyRelations({
	state,
	nations,
}: SeedColonyRelationsParams): void {
	if (!nations?.nationColonizer) return
	const { seeds, nationColonizer } = nations
	for (let col = 0; col < nationColonizer.length; col++) {
		const colonizerId = nationColonizer[col]
		if (colonizerId < 0) continue
		const colonyCapital = seeds[col]
		const colonizerCapital = seeds[colonizerId]
		if (colonyCapital < 0 || colonizerCapital < 0) continue
		FIELDS.rel.set({
			state,
			a: colonyCapital,
			b: colonizerCapital,
			rel: STATE.rel.COLONY,
		})
	}
}

function initHistory(params: InitHistoryParams): HistoryState {
	const rng = HISTORY_RNG.createHistoryRng(params.seed + 99999)
	const state = TIMING.measure({
		stage: "initHistory:createHistoryState",
		timings: params.timings,
		fn: () =>
			STATE.createHistoryState({
				nations: params.nations,
				provinces: params.provinces,
				population: params.population,
				coastal: params.coastal,
				riverVisible: params.riverVisible,
				r_xyz: params.r_xyz,
				cultures: params.cultures,
				heritages: params.heritages,
				religions: params.religions,
				religionGender: params.religionGender,
				seed: params.seed,
				waterAccess: params.waterAccess,
				provinceWaterBody: params.settlementWaterLandmarks,
				landmarks: params.landmarks,
				regionProvince: params.regionProvince,
				regionAdjOffset: params.regionAdjOffset,
				regionAdjList: params.regionAdjList,
				regionIsLand: params.regionIsLand,
				era: params.era,
				planetRadiusKm: params.planetRadiusKm ?? UNITS.defaultPlanetRadiusKm,
				topography: params.topography,
				vegetation: params.vegetation,
				reachKm: params.reachKm ?? 400,
				cohesionStep: params.cohesionStep ?? 0.1,
			}),
	})

	LAND_SHARES.refresh({ state })
	state.knowledgeBaseline = KNOWLEDGE.startBaseline(state.era)

	// Seed colony dependencies before init passes so subordinate colonies are
	// excluded from independent diplomacy and subject formation.
	seedColonyRelations({ state, nations: params.nations })

	// Population runs first: diplomacy and war seeding compare revenue and
	// armies, which read development, knowledge and the seeded economy.
	TIMING.measure({
		stage: "initHistory:initPopulation",
		timings: params.timings,
		fn: () =>
			POPULATION.initPopulation({
				state,
				urbanization: {
					urbanPopulation: params.urbanPopulation,
					ruralPopulation: Float32Array.from(
						params.population.population,
						(people, p) => Math.max(0, people - params.urbanPopulation[p]),
					),
					development: params.development,
				},
			}),
	})
	if (
		params.settlementRegions &&
		params.landmarks &&
		params.regionAdjOffset &&
		params.regionAdjList &&
		params.regionProvince &&
		params.regionIsLand
	)
		TIMING.measure({
			stage: "initHistory:initRoads",
			timings: params.timings,
			fn: () =>
				ROADS.init({
					state,
					world: {
						mesh: {
							r_xyz: state.r_xyz,
							adjOffset: state.regionAdjOffset,
							adjList: state.regionAdjList,
						},
						params: { planetRadiusKm: state.planetRadiusKm },
						era: state.era,
						provinces: {
							count: state.P,
							desolate: state.desolate,
							regionProvince: state.regionProvince,
							adjOffset: state.provinceAdjOffset,
							adjList: state.provinceAdjList,
						},
						nations: params.nations,
						landmarks: state.landmarks,
						isLand: state.regionIsLand,
					},
					inputs: {
						urbanPopulation: state.popUrbanCurrent,
						settlementRegions: params.settlementRegions?.slice(),
						settlementWaterLandmarks: params.settlementWaterLandmarks?.slice(),
						settlementPortRegions: params.settlementPortRegions?.slice(),
					},
				}),
		})
	TIMING.measure({
		stage: "initHistory:initEconomy",
		timings: params.timings,
		fn: () => ECONOMY.initEconomy({ state }),
	})
	TIMING.measure({
		stage: "initHistory:initMilitary",
		timings: params.timings,
		fn: () => MILITARY.initialize({ state }),
	})
	TIMING.measure({
		stage: "initHistory:initDiplomacy",
		timings: params.timings,
		fn: () => DIPLOMACY.initDiplomacy({ state, rng }),
	})
	state.heap.enqueue(state.time + STATE.deltaYear(1), EVENT_HEAP.evt.YEAR, 0, 0)
	TIMING.measure({
		stage: "initHistory:initWar",
		timings: params.timings,
		fn: () => WAR.initWar({ state, rng }),
	})
	TIMING.measure({
		stage: "initHistory:initTax",
		timings: params.timings,
		fn: () => TAX.initTax({ state }),
	})
	TIMING.measure({
		stage: "initHistory:initRaid",
		timings: params.timings,
		fn: () => RAID.initRaid({ state, rng }),
	})
	// Re-seed COLONY relations so init passes cannot leave them downgraded.
	seedColonyRelations({ state, nations: params.nations })

	STATE.seedUnions({ state, rng })
	ROYAL_MARRIAGE.seed({ state, rng })
	ROYAL_MARRIAGE.review({ state })
	MILITARY.reconcile({ state })
	MILITARY.recordArmies({ state })
	HEIR_PLAN.reconcile(state)
	JOURNAL.flush({ state, noteCursor: 0, census: true, initial: true })
	return state
}

const EVENT_NAME: Record<number, string> = Object.fromEntries(
	Object.entries(EVENT_HEAP.evt).map(([name, id]) => [id, name]),
)

function processEventsUntil({
	state,
	targetTime,
	rng,
	validate,
	profile,
}: ProcessEventsUntilParams): void {
	const dataBuf = new Int32Array(4)
	while (!state.heap.isEmpty() && state.heap.peekTime() <= targetTime) {
		const started = profile ? performance.now() : 0
		const noteCursor = state.events.length
		state.time = state.heap.peekTime()
		const type = state.heap.peekType()
		state.heap.peekData(dataBuf)
		const time2 = state.heap.peekTime2()
		state.heap.dequeue()

		if (type === EVENT_HEAP.evt.BATTLE || type === EVENT_HEAP.evt.SIEGE)
			MILITARY.touch({ state, nation: state.wars[dataBuf[0]].attacker })
		else if (
			type === EVENT_HEAP.evt.CENSUS ||
			type === EVENT_HEAP.evt.YEAR ||
			type === EVENT_HEAP.evt.DISEASE
		)
			MILITARY.touchAll({ state })
		else MILITARY.touch({ state, nation: dataBuf[0] })
		MILITARY.reconcile({ state })
		state.militaryDepth++
		switch (type) {
			case EVENT_HEAP.evt.WAR:
				WAR.runWar({ state, nation: dataBuf[0], rng })
				break
			case EVENT_HEAP.evt.SIEGE:
				SIEGE.tick({ state, warIdx: dataBuf[0], rng })
				break
			case EVENT_HEAP.evt.BATTLE:
				BATTLE.runBattle({
					state,
					warIdx: dataBuf[0],
					eventAttacker: dataBuf[1],
					rng,
				})
				break
			case EVENT_HEAP.evt.SUCCESSION:
				SUCCESSION.runSuccession({
					state,
					realm: dataBuf[0],
					leaderIdx: dataBuf[1],
					rng,
				})
				break
			case EVENT_HEAP.evt.TAX:
				TAX.runTax({
					state,
					nation: dataBuf[0],
					previousTime: time2,
				})
				break
			case EVENT_HEAP.evt.CENSUS:
				POPULATION.runPopulation({ state, previousTime: time2 })
				STATEHOOD.run({ state, rng })
				ROADS.advance({ state })
				TAX.previewBudget({ state })
				MILITARY.recordArmies({ state })
				break
			case EVENT_HEAP.evt.RAID:
				RAID.runRaid({ state, nation: dataBuf[0], rng })
				break
			case EVENT_HEAP.evt.YEAR:
				state.heap.enqueue(
					state.time + STATE.deltaYear(1),
					EVENT_HEAP.evt.YEAR,
					0,
					0,
				)
				ROYAL_MARRIAGE.runYear({ state, rng })
				SUCCESSION.runYear({ state, rng })
				DISEASE.runYear({ state })
				break
			case EVENT_HEAP.evt.DISEASE:
				DISEASE.runTick({ state, previousTime: time2 })
				break
			case EVENT_HEAP.evt.DIPLOMACY:
				DIPLOMACY.runDiplomacy({ state, nation: dataBuf[0], rng })
				break
			case EVENT_HEAP.evt.REGENCY:
				REGENCY.comeOfAge({
					state,
					realm: dataBuf[0],
					leader: dataBuf[1],
					rng,
				})
				break
		}
		state.militaryDepth--
		MILITARY.reconcile({ state })
		HEIR_PLAN.reconcile(state)
		JOURNAL.flush({
			state,
			noteCursor,
			census: type === EVENT_HEAP.evt.CENSUS,
			initial: false,
		})
		if (profile) {
			const name = EVENT_NAME[type] ?? `type ${type}`
			const entry = (profile[name] ??= { count: 0, ms: 0 })
			entry.count++
			entry.ms += performance.now() - started
		}
		if (validate) {
			STATE.validateLiveHierarchy({
				state,
				context: `after event type=${type} data=[${dataBuf[0]},${dataBuf[1]},${dataBuf[2]},${dataBuf[3]}] time=${state.time}`,
			})
		}
	}
}

function simulateUntil({
	state,
	targetTimeMs,
	rng,
	validate,
	profile,
}: SimulateUntilParams): void {
	processEventsUntil({
		state,
		targetTime: targetTimeMs,
		rng,
		validate,
		profile,
	})
	state.time = targetTimeMs
}

export const SIM_ENGINE = {
	initHistory,
	simulateUntil,
}
