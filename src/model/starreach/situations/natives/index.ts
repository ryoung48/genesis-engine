import { HYPERTHERMIA_VALUES } from "@/model/starreach/crisis-paths/hyperthermia/values" // M43c
import { TABLES } from "@/model/starreach/tables"
import { UNPLUGGED_IDENTITY } from "@/model/starreach/unplugged/identity"
import type { FilledJobsQuery, HiredQuery, NativeQuery } from "@/model/starreach/situations/natives/types"
import type { NativeProgress } from "@/model/starreach/situations/types"

const NONE: NativeProgress = { total: null, checks: {}, values: {} }
const DRONE_PERCENT_TOTAL = 5
const TERRAVORE_MONTHS_PER_SIZE = 6
const TERRAVORE_PROGRESS_SCALE = 1000
const MERC_TYPE = "mercenary-dividends"
const TERRAVORE_TYPE = "situation-terravore-consume-planet"
const CREED_TYPE = "situation-cybernetic-creed-cyberization" // M40
const TECHNOPHANT_PER_POLITICIAN = 0.02 // 04_script_values_machine_age.txt:135-145
const HARUSPEX_PER_BUREAUCRAT = 0.005 // 04_script_values_machine_age.txt:123-133
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const NANOTECH_TYPE = "situation-nanotech-consume-planet" // M40
const GEOMAGNETIC_TYPE = "situation-geomagnetic-storm"
const TOXIC_TYPE = "situation-toxic-knights"
const IDENTITY_TYPE = "situation-unplugged-identity" // M45
const BREACH_TYPE = "situation-breach-shroud" // M46
const SHROUD = TABLES.shroud().constants[0] // M46
const HYPERTHERMIA_TYPES = ["situation-galactic-hyperthermia-timer", "situation-galactic-hyperthermia"] // M43c
const PSI_CORPS = "psi-corps" // M46
const GREAT_AWAKENING = "psionics-shroud-great-awakening" // M46

function hired({ state, situation, patron }: HiredQuery): boolean {
	const holder = state.galaxy.systemOwner[state.galaxy.homes[situation.empire]!]
	return state.actors.enclaves.contracts.some((contract) => contract.enclave === situation.empire && contract.until > state.day && (contract.renter === holder) === patron)
}

function mercenary({ state, situation }: NativeQuery): NativeProgress {
	return {
		total: null,
		checks: {
			"merc-fleet-hired": () => hired({ state, situation, patron: true }),
			"merc-fleet-hired-non-patron": () => hired({ state, situation, patron: false }),
			"merc-lord-of-war": () => false,
		},
		values: {},
	}
}

function terravore({ state, situation }: NativeQuery): NativeProgress {
	const colony = state.colonies[situation.target]
	const districts = colony === undefined ? 1 : Math.max(1, state.worlds.bodies.size[colony.body]!)
	return { total: null, checks: {}, values: { terravore_progress: () => TERRAVORE_PROGRESS_SCALE / (TERRAVORE_MONTHS_PER_SIZE * districts) } }
}

function filledJobs({ state, situation, job }: FilledJobsQuery): number { // M40
	return state.colonies.filter((colony) => colony.empire === situation.empire).reduce((sum, colony) => sum + colony.report.filled[job] / POPS_PER_JOB, 0)
}

function creed({ state, situation }: NativeQuery): NativeProgress { // M40
	return {
		total: null,
		checks: {},
		values: {
			num_active_technophant: () => TECHNOPHANT_PER_POLITICIAN * filledJobs({ state, situation, job: "politician" }),
			num_active_haruspex: () => HARUSPEX_PER_BUREAUCRAT * filledJobs({ state, situation, job: "bureaucrat" }),
		},
	}
}

function geomagnetic(): NativeProgress {
	const half = DRONE_PERCENT_TOTAL / 2
	return { total: null, checks: {}, values: { total_drones_percentage: () => DRONE_PERCENT_TOTAL, simple_drones_percentage: () => half, complex_drones_percentage: () => half } }
}

function toxic(): NativeProgress {
	return { total: null, checks: {}, values: { toxic_knight_job_number: () => 0 } }
}

function breachStage({ situation }: Pick<NativeQuery, "situation">): number { // M46
	if (situation.progress >= SHROUD.breachStage2End) return 3
	return situation.progress >= SHROUD.breachStage1End ? 2 : 1
}

function breach({ state, situation }: NativeQuery): NativeProgress { // M46
	return {
		total: null,
		checks: {
			"breach-psi-corps-missing": () => breachStage({ situation }) === SHROUD.breachPsiCorpsStage && !state.colonies.some((colony) => colony.empire === situation.empire && colony.buildings.some((built) => built.id === PSI_CORPS)),
			"breach-awakening-missing": () => breachStage({ situation }) === SHROUD.breachAwakeningStage && !state.traditions[situation.empire]!.marks.includes(GREAT_AWAKENING),
		},
		values: {},
	}
}

function of({ state, situation }: NativeQuery): NativeProgress {
	if (situation.type === MERC_TYPE) return mercenary({ state, situation })
	if (situation.type === TERRAVORE_TYPE || situation.type === NANOTECH_TYPE) return terravore({ state, situation }) // M40
	if (situation.type === CREED_TYPE) return creed({ state, situation }) // M40
	if (situation.type === GEOMAGNETIC_TYPE) return geomagnetic()
	if (situation.type === TOXIC_TYPE) return toxic()
	if (situation.type === IDENTITY_TYPE) return { total: () => UNPLUGGED_IDENTITY.delta({ state, situation }), checks: {}, values: {} } // M45
	if (situation.type === BREACH_TYPE) return breach({ state, situation }) // M46
	if (HYPERTHERMIA_TYPES.includes(situation.type)) return { total: null, checks: {}, values: HYPERTHERMIA_VALUES.of({ state, situation }) } // M43c
	return NONE
}

export const SITUATION_NATIVES = { of }
