import { COLONY } from "@/model/starreach/colonies"
import { FLAGS } from "@/model/starreach/flags"
import { GOVERNMENT } from "@/model/starreach/government"
import { CONVERSION } from "@/model/starreach/pops/conversion"
import type { Entry } from "@/model/starreach/pops/conversion/types"
import type { BuildingRef, EmpireRef, FlagRef, RecordRef, SituationRef, StateRef } from "@/model/starreach/situations/machine-age/conversion/types"
import { SITUATION_NATIVES } from "@/model/starreach/situations/natives"
import { SITUATION_STARTS } from "@/model/starreach/situations/starts"
import { SPECIES } from "@/model/starreach/species"
import { STATE } from "@/model/starreach/state"

const REGULAR = "situation-cyberization"
const HIVE = "situation-cyberization-hive"
const CREED = "situation-cybernetic-creed-cyberization"
const DIGITIZATION = "situation-digitization"
const SYNTHESIZATION = "situation-synthetic-fertility-synthesization"
const FERTILITY = "situation-synthetic-fertility-digitization"
const FERTILITY_ORIGIN = "synthetic-fertility"
const CENTER = "augmentation-center"
const BAZAARS = "augmentation-bazaars"
const IDENTITY_COMPLEX = "identity-complex"
const DIGITIZE_BUILDINGS = ["identity-complex", "robot-assembly-plant", "robot-assembly-complex"]
const ONGOING = "cyberization_ongoing"
const LIMITED = "cyberization_ongoing_limited"
const FORCED = "cyberization_ongoing_forced"
const HIVE_LIMITED = "hive_cyberization_ongoing_limited"
const CREED_ONGOING = "cybernetic_creed_cyberization_ongoing"
const DIGITIZING = "digitization_ongoing"
const PRIORITIZING_CYBERIZATION = "prioritizing_cyberization"
const PRIORITIZING_RESOURCES = "prioritizing_resources"
const REGULAR_FIRE = "cyber_305_fire"
const HIVE_FIRE = "cyber_2005_stage_3_fire"
const SPIRITUALIST = "devout"
const PATHOGENIC = "pathogenic-genes"
const REMAINING = "remaining-synth-fert-pops"
const CREED_FINISHED = "cybernetic_creed_cyberization_finished"
const CENTER_FLAG = "augmentation_center_available"
const CYBER_APPROACH_COUNT: Record<string, number> = { "situation-cyberization-cautious": 1, "situation-cyberization-streamlined": 2, "situation-cyberization-overdrive": 4 } // script_values/04_script_values_machine_age.txt:7-24
const DIGITIZE_APPROACH_COUNT: Record<string, number> = { "situation-digitization-errorcorrecting": 1, "situation-digitization-realtime": 2, "situation-digitization-overclocked": 4 } // script_values/04_script_values_machine_age.txt:173-188
const FERTILITY_APPROACH_COUNT: Record<string, number> = { "situation-synthetic-fertility-synthesization-careful": 1, "situation-synthetic-fertility-synthesization-full-speed": 2 } // script_values/04_script_values_machine_age.txt:243-257
const PRIORITIZING_CYBERIZATION_COUNT = 2 // script_values/04_script_values_machine_age.txt:25-30
const PRIORITIZING_RESOURCES_COUNT = -1 // script_values/04_script_values_machine_age.txt:31-36
const CREED_BASE = 1 // script_values/04_script_values_machine_age.txt:77
const CREED_DIVISOR = 3 // script_values/04_script_values_machine_age.txt:97-98
const TINY_GROUP = 5 // scripted_effects/02_machine_age_effects.txt:343-349 (pop_group_size < 5)
const SMALL_REMAINDER = 100 // events/machine_age_situation_events_1.txt:2118-2128 (count < 100)
const UPLOAD_PER_MONTH = 15 // script_values/04_script_values_machine_age.txt:311-315
const FLESH_BASE = 500 // special_projects/00_projects_utopia.txt:4-14
const FLESH_PER_POP = 1 // special_projects/00_projects_utopia.txt:8-13
const MIN_GROUP = 1e-6

function built({ state, empire, building }: BuildingRef): number {
	let total = 0
	for (const colony of state.colonies) if (colony.empire === empire) total += colony.buildings.filter((entry) => entry.id === building).length
	return total
}

function housed({ state, empire }: EmpireRef): boolean {
	return built({ state, empire, building: CENTER }) + built({ state, empire, building: BAZAARS }) > 0
}

function flagged({ situation, flag }: FlagRef): boolean {
	return situation.flags.includes(flag)
}

function drop({ situation, flag }: FlagRef): void {
	situation.flags = situation.flags.filter((entry) => entry !== flag)
}

function raise({ situation, flag }: FlagRef): void {
	if (!situation.flags.includes(flag)) situation.flags.push(flag)
}

function spiritualist({ entry }: { entry: Entry }): boolean {
	return GOVERNMENT.baseEthic({ id: entry.group.ethic }) === SPIRITUALIST
}

function hive({ state, empire }: EmpireRef): boolean {
	return state.empireTypes[empire]!.kind === "hive"
}

function hiveMind({ state, empire }: EmpireRef): (entry: Entry) => boolean { // events/utopia_on_action_events.txt:399-465 (trait_hive_mind)
	const own = hive({ state, empire })
	return (entry) => (state.empireTypes[SPECIES.root({ state, species: entry.group.speciesId })]?.kind === "hive") === own
}

function lineage({ state, empire }: EmpireRef): (entry: Entry) => boolean {
	return (entry) => CONVERSION.lineage({ state, empire, entry })
}

function cyberCount({ state, situation }: SituationRef): number {
	const { empire } = situation
	if (![ONGOING, LIMITED, FORCED, HIVE_LIMITED].some((flag) => flagged({ situation, flag })) || !housed({ state, empire })) return 0
	let count = CYBER_APPROACH_COUNT[situation.approach] ?? 0
	if (flagged({ situation, flag: PRIORITIZING_CYBERIZATION })) count += PRIORITIZING_CYBERIZATION_COUNT
	if (flagged({ situation, flag: PRIORITIZING_RESOURCES })) count += PRIORITIZING_RESOURCES_COUNT
	return Math.max(0, count + built({ state, empire, building: CENTER }) + built({ state, empire, building: BAZAARS }))
}

function creedCount({ state, situation }: SituationRef): number {
	const { empire } = situation
	if (!flagged({ situation, flag: CREED_ONGOING }) || !housed({ state, empire })) return 0
	const values = SITUATION_NATIVES.of({ state, situation }).values
	const total = CREED_BASE + values.num_active_technophant!() + values.num_active_haruspex!() + built({ state, empire, building: CENTER }) + built({ state, empire, building: BAZAARS })
	return Math.floor(total / CREED_DIVISOR)
}

function digitizeCount({ state, situation }: SituationRef): number {
	const { empire } = situation
	if (state.empireTypes[empire]!.origin === FERTILITY_ORIGIN) return FERTILITY_APPROACH_COUNT[situation.approach] ?? 0
	if (!flagged({ situation, flag: DIGITIZING }) || built({ state, empire, building: IDENTITY_COMPLEX }) === 0) return 0
	return (DIGITIZE_APPROACH_COUNT[situation.approach] ?? 0) + DIGITIZE_BUILDINGS.reduce((sum, building) => sum + built({ state, empire, building }), 0)
}

function cyberBatch({ state, situation }: SituationRef): void {
	const { empire } = situation
	const within = lineage({ state, empire })
	const species = CONVERSION.draw({ state, empire, form: "cyborg", within })
	if (species === undefined) return
	CONVERSION.batch({ state, empire, form: "cyborg", count: cyberCount({ state, situation }), within: (entry) => within(entry) && entry.group.speciesId === species })
}

function cyberDone({ state, empire }: EmpireRef): boolean {
	return CONVERSION.remaining({ state, empire, form: "cyborg", within: lineage({ state, empire }) }) === 0
}

function smallRemainder({ state, empire }: EmpireRef): void {
	const within = (entry: Entry) => lineage({ state, empire })(entry) && !spiritualist({ entry })
	const left = CONVERSION.eligible({ state, empire, form: "cyborg" }).filter(within).reduce((sum, entry) => sum + entry.group.count, 0)
	if (left < SMALL_REMAINDER) CONVERSION.sweep({ state, empire, form: "cyborg", within })
}

function fullStep({ state, situation }: SituationRef): void {
	const { empire } = situation
	if (!flagged({ situation, flag: ONGOING }) || flagged({ situation, flag: HIVE_LIMITED }) || !housed({ state, empire })) return
	if (!cyberDone({ state, empire })) {
		smallRemainder({ state, empire })
		cyberBatch({ state, situation })
	}
	if (!cyberDone({ state, empire })) return
	drop({ situation, flag: ONGOING })
	raise({ situation, flag: hive({ state, empire }) ? HIVE_FIRE : REGULAR_FIRE })
}

function limitedStep({ state, situation }: SituationRef): void {
	const { empire } = situation
	if (!flagged({ situation, flag: LIMITED }) || !housed({ state, empire })) return
	if (!hive({ state, empire })) cyberBatch({ state, situation })
	if (cyberDone({ state, empire })) drop({ situation, flag: LIMITED })
}

function forcedStep({ state, situation }: SituationRef): void {
	const { empire } = situation
	if (!flagged({ situation, flag: FORCED }) || !housed({ state, empire })) return
	cyberBatch({ state, situation })
	if (cyberDone({ state, empire })) drop({ situation, flag: FORCED })
}

function hiveLimitedStep({ state, situation }: SituationRef): void {
	const { empire } = situation
	if (!flagged({ situation, flag: HIVE_LIMITED }) || built({ state, empire, building: CENTER }) === 0) return
	cyberBatch({ state, situation })
	drop({ situation, flag: HIVE_LIMITED })
	raise({ situation, flag: ONGOING })
}

function cyberMonth({ state, situation }: SituationRef): void {
	fullStep({ state, situation })
	if (situation.type === REGULAR) {
		limitedStep({ state, situation })
		forcedStep({ state, situation })
	} else hiveLimitedStep({ state, situation })
}

function creedMonth({ state, situation }: SituationRef): void {
	const { empire } = situation
	if (!flagged({ situation, flag: CREED_ONGOING }) || !housed({ state, empire })) return
	const within = lineage({ state, empire })
	CONVERSION.sweep({ state, empire, form: "cyborg", within: (entry) => within(entry) && entry.group.count < TINY_GROUP })
	CONVERSION.batch({ state, empire, form: "cyborg", count: creedCount({ state, situation }), within })
	if (!cyberDone({ state, empire })) return
	drop({ situation, flag: CREED_ONGOING })
	FLAGS.raise({ state, empire, flag: CREED_FINISHED })
}

function digitizeMonth({ state, situation }: SituationRef): void {
	const { empire } = situation
	const fertile = state.empireTypes[empire]!.origin === FERTILITY_ORIGIN
	if (!flagged({ situation, flag: DIGITIZING }) || (!fertile && built({ state, empire, building: IDENTITY_COMPLEX }) === 0)) return
	const within = lineage({ state, empire })
	CONVERSION.batch({ state, empire, form: "synthetic", count: digitizeCount({ state, situation }), within })
	if (CONVERSION.remaining({ state, empire, form: "synthetic", within }) === 0) drop({ situation, flag: DIGITIZING })
}

function pathogenic({ state, empire }: EmpireRef): Entry[] {
	const found: Entry[] = []
	for (const colony of state.colonies) {
		if (colony.empire !== empire) continue
		for (const group of colony.groups) if (group.count > MIN_GROUP && state.species[group.speciesId]!.traits.includes(PATHOGENIC)) found.push({ colony, group })
	}
	return found
}

function pathogenicPops({ state, empire }: EmpireRef): number {
	return pathogenic({ state, empire }).reduce((sum, entry) => sum + entry.group.count, 0)
}

function kill({ state, empire }: EmpireRef): boolean {
	const entries = pathogenic({ state, empire })
	if (entries.length === 0) return false
	let roll = STATE.rng({ state }).random() * entries.reduce((sum, entry) => sum + entry.group.count, 0)
	for (const entry of entries) {
		roll -= entry.group.count
		if (roll >= 0) continue
		entry.group.count = Math.max(0, entry.group.count - 1)
		entry.colony.groups = entry.colony.groups.filter((group) => group.count > MIN_GROUP)
		return true
	}
	return false
}

function killAll({ state, empire }: EmpireRef): void {
	for (const entry of pathogenic({ state, empire })) {
		entry.group.count = 0
		entry.colony.groups = entry.colony.groups.filter((group) => group.count > MIN_GROUP)
	}
}

function fertilityMonth({ state, situation }: SituationRef): void {
	const { empire } = situation
	const check = pathogenicPops({ state, empire })
	const held = FLAGS.value({ state, empire, flag: REMAINING }) - 1
	if (held >= 0 && held !== check) situation.progress += Math.floor(held - check)
	const upload = Math.min(UPLOAD_PER_MONTH, check)
	for (let done = 0; done < upload; done++) kill({ state, empire })
	FLAGS.clear({ state, empire, flag: REMAINING })
	FLAGS.atLeast({ state, empire, flag: REMAINING, amount: check - upload + 1 })
}

function fleshCost({ state, empire }: EmpireRef): number {
	const capital = state.colonies.filter((colony) => colony.empire === empire).sort((a, b) => b.capitalTier - a.capitalTier || a.id - b.id)[0]
	return FLESH_BASE + FLESH_PER_POP * (capital === undefined ? 0 : COLONY.totalPops({ groups: capital.groups }))
}

function startFlesh({ state, empire }: EmpireRef): void {
	if (!SITUATION_STARTS.once({ state, key: `machine-age:flesh:${empire}` })) return
	state.research[empire]!.areas.engineering.progress -= fleshCost({ state, empire })
	state.robots.flesh.push({ empire, start: state.day })
	FLAGS.raise({ state, empire, flag: CENTER_FLAG })
}

function fleshMonth({ state }: StateRef): void {
	const due = state.robots.flesh.filter((project) => state.research[project.empire]!.areas.engineering.progress >= 0)
	if (due.length === 0) return
	state.robots.flesh = state.robots.flesh.filter((project) => !due.includes(project))
	for (const project of due) CONVERSION.sweep({ state, empire: project.empire, form: "cyborg", within: hiveMind({ state, empire: project.empire }) })
}

function month({ state }: StateRef): void {
	for (const situation of [...state.situations.active]) {
		if (!SITUATION_STARTS.playing({ state, empire: situation.empire })) continue
		if (situation.type === REGULAR || situation.type === HIVE) cyberMonth({ state, situation })
		else if (situation.type === CREED) creedMonth({ state, situation })
		else if (situation.type === DIGITIZATION || situation.type === SYNTHESIZATION) digitizeMonth({ state, situation })
		else if (situation.type === FERTILITY) fertilityMonth({ state, situation })
	}
	fleshMonth({ state })
}

function complete({ state, record }: RecordRef): void {
	const { empire } = record
	if ((record.type === REGULAR || record.type === HIVE) && housed({ state, empire })) CONVERSION.sweep({ state, empire, form: "cyborg", within: lineage({ state, empire }) })
	else if (record.type === DIGITIZATION && built({ state, empire, building: IDENTITY_COMPLEX }) > 0) CONVERSION.sweep({ state, empire, form: "synthetic", within: lineage({ state, empire }) })
	else if (record.type === FERTILITY) killAll({ state, empire })
}

export const MACHINE_AGE_CONVERSION = { month, complete, startFlesh }
