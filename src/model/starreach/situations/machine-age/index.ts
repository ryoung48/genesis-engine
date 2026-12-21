import { COLONY } from "@/model/starreach/colonies"
import type { Colony } from "@/model/starreach/colonies/types"
import { COMMANDS } from "@/model/starreach/commands"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { POPS } from "@/model/starreach/pops"
import { CONVERSION } from "@/model/starreach/pops/conversion"
import { SITUATION } from "@/model/starreach/situations"
import { MACHINE_AGE_CONVERSION } from "@/model/starreach/situations/machine-age/conversion"
import type { BuildingRef, EmpireRef, RecordRef, StateRef, TypeRef } from "@/model/starreach/situations/machine-age/types"
import { SITUATION_STARTS } from "@/model/starreach/situations/starts"
import type { DomainRegistration } from "@/model/starreach/tick/registry/types"
import { WORLDS } from "@/model/starreach/worlds"

const REGULAR = "situation-cyberization"
const HIVE = "situation-cyberization-hive"
const CREED = "situation-cybernetic-creed-cyberization"
const DIGITIZATION = "situation-digitization"
const TRANSFORMATION = "situation-transformation"
const FERTILITY = "situation-synthetic-fertility-digitization"
const SYNTHESIZATION = "situation-synthetic-fertility-synthesization"
const NANOTECH_CONSUME = "situation-nanotech-consume-planet"
const CYBERIZATIONS = [REGULAR, HIVE, CREED]
const CYBER_ADOPT = "cybernetics-adopt"
const SYNTH_ADOPT = "synthetics-adopt"
const TRANSFORMATION_PERK = "synthetic-age"
const NANOTECH_TRADITION = "nanotech-3"
const CREED_ORIGIN = "cybernetic-creed"
const UNPLUGGED_ORIGIN = "unplugged"
const FERTILITY_ORIGIN = "synthetic-fertility"
const NANOTECH_CLASS = "nanotech"
const CENTER = "augmentation-center"
const BAZAARS = "augmentation-bazaars"
const IDENTITY_COMPLEX = "identity-complex"
const NANOLAB = "nanolab-1"
const IDENTITY_FLAG = "identity_complex_available"
const CENTER_STALL_PROGRESS = 250
const CREED_CENTER_STALL_PROGRESS = 1800 // 08_machine_age_situations.txt:252
const NANOLAB_EMPIRE_CAP = 3
const NANOTECH_MONTHLY_CHANCE = 1 / 48
const SURROGATE_TECH = "robotic-workers"
const SURROGATE_POPS = 3

function marks({ state, empire }: EmpireRef): string[] {
	return state.traditions[empire]?.marks ?? []
}

function activeOf({ state, empire, type }: TypeRef) {
	return state.situations.active.find((entry) => entry.type === type && entry.empire === empire)
}

function colonies({ state, empire }: EmpireRef): Colony[] {
	return state.colonies.filter((colony) => colony.empire === empire).sort((a, b) => b.capitalTier - a.capitalTier || a.id - b.id)
}

function owned({ state, empire, building }: BuildingRef): number {
	return state.colonies.filter((colony) => colony.empire === empire).reduce((sum, colony) => sum + colony.buildings.filter((built) => built.id === building).length + colony.queue.filter((item) => item.target === building).length, 0)
}

function cyberization({ state, empire }: EmpireRef): void {
	if (!marks({ state, empire }).includes(CYBER_ADOPT)) return
	const kind = state.empireTypes[empire]!.kind
	if (kind === "machine") return
	if (state.empireTypes[empire]!.origin === UNPLUGGED_ORIGIN) {
		MACHINE_AGE_CONVERSION.startFlesh({ state, empire })
		return
	}
	if (!SITUATION_STARTS.once({ state, key: `machine-age:cyberization:${empire}` })) return
	const type = state.empireTypes[empire]!.origin === CREED_ORIGIN ? CREED : kind === "hive" ? HIVE : REGULAR
	SITUATION.start({ state, type, empire, target: -1 })
}

function digitization({ state, empire }: EmpireRef): void {
	if (!marks({ state, empire }).includes(SYNTH_ADOPT)) return
	if (state.empireTypes[empire]!.origin === FERTILITY_ORIGIN) {
		const doomed = activeOf({ state, empire, type: FERTILITY })
		if (doomed !== undefined) doomed.ending = "abort"
		if (SITUATION_STARTS.once({ state, key: `machine-age:synthesization:${empire}` })) SITUATION.start({ state, type: SYNTHESIZATION, empire, target: -1 })
		return
	}
	if (SITUATION_STARTS.once({ state, key: `machine-age:digitization:${empire}` })) SITUATION.start({ state, type: DIGITIZATION, empire, target: -1 })
}

function transformation({ state, empire }: EmpireRef): void {
	if (!(state.traditions[empire]?.perks ?? []).includes(TRANSFORMATION_PERK)) return
	if (SITUATION_STARTS.once({ state, key: `machine-age:transformation:${empire}` })) SITUATION.start({ state, type: TRANSFORMATION, empire, target: -1 })
}

function fertility({ state, empire }: EmpireRef): void {
	if (state.empireTypes[empire]!.origin !== FERTILITY_ORIGIN) return
	if (SITUATION_STARTS.once({ state, key: `machine-age:fertility:${empire}` })) SITUATION.start({ state, type: FERTILITY, empire, target: -1 })
}

function surrogate({ state, empire }: EmpireRef): void {
	if (state.empireTypes[empire]!.origin !== FERTILITY_ORIGIN || !(state.techs[empire] ?? []).includes(SURROGATE_TECH)) return
	const capital = colonies({ state, empire })[0]
	if (capital === undefined || !SITUATION_STARTS.once({ state, key: `machine-age:surrogate:${empire}` })) return
	const species = CONVERSION.surrogate({ state, empire })
	POPS.addGroup({ state, colony: capital.id, speciesId: species, ethic: "", count: SURROGATE_POPS })
}

function nanotechTarget({ state, empire }: EmpireRef): Colony | undefined {
	const ideal = EMPIRE_TYPES.context({ species: state.species[empire]!, government: state.governments[empire]!, origin: state.empireTypes[empire]!.origin }).idealClass
	const capital = colonies({ state, empire })[0]?.id
	return state.colonies.find((colony) => colony.empire === empire && colony.id !== capital && !state.situations.fired.includes(`nanotech-consumed:${colony.id}`) && state.worlds.bodies.classId[colony.body] !== ideal)
}

function nanotech({ state, empire }: EmpireRef): void {
	if (!marks({ state, empire }).includes(NANOTECH_TRADITION) || state.situations.active.some((entry) => entry.type === NANOTECH_CONSUME && entry.empire === empire)) return
	if (!SITUATION_STARTS.rolled({ state, key: `nanotech:${empire}`, chance: NANOTECH_MONTHLY_CHANCE })) return
	const world = nanotechTarget({ state, empire })
	if (world === undefined) return
	state.situations.fired.push(`nanotech-consumed:${world.id}`)
	SITUATION.start({ state, type: NANOTECH_CONSUME, empire, target: world.id })
}

function build({ state, empire, building }: BuildingRef): void {
	for (const colony of colonies({ state, empire })) {
		for (const slot of COLONY.ZONE_SLOTS) {
			const command = { kind: "queue-building", empire, colony: colony.id, slot, building } as const
			if (!COMMANDS.validate({ state, command }).accepted) continue
			COMMANDS.apply({ state, command })
			return
		}
	}
}

function centerNeeded({ state, empire }: EmpireRef): boolean {
	const running = state.situations.active.find((entry) => entry.empire === empire && CYBERIZATIONS.includes(entry.type))
	return running !== undefined && running.progress >= (running.type === CREED ? CREED_CENTER_STALL_PROGRESS : CENTER_STALL_PROGRESS) && owned({ state, empire, building: CENTER }) + owned({ state, empire, building: BAZAARS }) === 0
}

function buildings({ state, empire }: EmpireRef): void {
	if (centerNeeded({ state, empire })) build({ state, empire, building: CENTER })
	if ((state.flags[empire]?.[IDENTITY_FLAG] ?? 0) > 0 && owned({ state, empire, building: IDENTITY_COMPLEX }) === 0) build({ state, empire, building: IDENTITY_COMPLEX })
	if (marks({ state, empire }).includes("nanotech-adopt") && owned({ state, empire, building: NANOLAB }) < NANOLAB_EMPIRE_CAP) build({ state, empire, building: NANOLAB })
}

function payout({ state, record }: RecordRef): void {
	if (record.type === NANOTECH_CONSUME) consumed({ state, record })
	else MACHINE_AGE_CONVERSION.complete({ state, record })
}

function consumed({ state, record }: RecordRef): void {
	const colony = state.colonies[record.target]
	if (colony !== undefined) WORLDS.changeClass({ state, body: colony.body, to: NANOTECH_CLASS, clearBlockers: false, rerollDeposits: false })
}

function finished({ state }: StateRef): void {
	for (const record of state.situations.records) {
		if (record.outcome !== "complete" || record.end !== state.day) continue
		if (SITUATION_STARTS.playing({ state, empire: record.empire })) payout({ state, record })
	}
}

function month({ state }: StateRef): void {
	MACHINE_AGE_CONVERSION.month({ state })
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!SITUATION_STARTS.playing({ state, empire })) continue
		cyberization({ state, empire })
		digitization({ state, empire })
		transformation({ state, empire })
		fertility({ state, empire })
		surrogate({ state, empire })
		nanotech({ state, empire })
		buildings({ state, empire })
	}
	finished({ state })
}

const registration: DomainRegistration = { modifierSources: [], aiSteps: [], monthlySteps: [month], generationSteps: [] }

export const MACHINE_AGE = { registration, month }
