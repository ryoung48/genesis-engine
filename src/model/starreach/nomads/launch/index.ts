import { COLONY } from "@/model/starreach/colonies"
import { ECONOMY } from "@/model/starreach/economy"
import { BODIES } from "@/model/starreach/generation/bodies"
import { DEPOSITS } from "@/model/starreach/generation/deposits"
import { NOMAD_ARMS } from "@/model/starreach/nomads/arms"
import type { Arkship, LaunchParams, SystemRef } from "@/model/starreach/nomads/types"
import { TABLES } from "@/model/starreach/tables"
import type { ArkshipKind } from "@/model/starreach/tables/types"

const TABLE = TABLES.nomads()
const START = ECONOMY.CONSTANTS.startingCapital
const ARK_CLASS = "ark"
const ARK_SIZE = 9 // common/planet_classes/06_planet_classes_nomads.txt:1 pc_ark size 9
const EXTRA_ARKSHIP_POPS = 2 // deviation: our own rule; megastructures/arkship.txt on_build_complete creates the ship through create_arkship_effect (nomads_effects.txt:7057) and its colony starts with the effect's pops

function arkBody({ state, system }: SystemRef): number {
	const slots = DEPOSITS.slots({ size: ARK_SIZE, blockers: [] })
	const total = COLONY.DISTRICT_TYPES.reduce((sum, district) => sum + (START.districts[district] ?? 0), 0)
	const room = Math.max(slots, total)
	return BODIES.add({
		state,
		draft: { system, parent: -1, classId: ARK_CLASS, size: ARK_SIZE, orbit: 0, angle: 0, districtSlots: room, generatorCap: room, miningCap: room, farmingCap: room },
	})
}

function levelFor({ kind }: { kind: ArkshipKind }) {
	return TABLE.arkshipLevels.find((row) => row.kind === kind && row.rank === 0)!
}

function launch({ state, empire, system, kind }: LaunchParams): Arkship {
	const body = arkBody({ state, system })
	COLONY.found({ state, empire, body, pops: EXTRA_ARKSHIP_POPS })
	state.worlds.bodies.homeEmpire[body] = empire
	const { nomads } = state.actors
	const ship: Arkship = { id: nomads.nextId++, empire, level: levelFor({ kind }).id, system, body, modules: [], order: null, destination: -1, arriveDay: -1, harvestBody: -1, harvestDone: 0, collectDone: -1, idleSince: state.day, layers: { shield: 0, armor: 0, hull: 0 }, disabled: false, weapons: [], spinal: "", buildings: ["arkship-armor", "arkship-shield"], compact: 0, action: null, cooldowns: {} }
	nomads.arkships.push(ship)
	NOMAD_ARMS.fresh({ state, arkship: ship })
	return ship
}

export const NOMAD_LAUNCH = { body: arkBody, levelFor, launch }
