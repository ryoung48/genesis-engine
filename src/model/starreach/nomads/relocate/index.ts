import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { BODIES } from "@/model/starreach/generation/bodies"
import { FLEETS } from "@/model/starreach/fleets"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import type { FleetMoveParams, RelocateParams } from "@/model/starreach/nomads/relocate/types"

const TRESPASS_DAYS = 30 // events/nomads_events_1.txt:1263 nomads.35 set_timed_country_flag nomad_trespassing days = 30

function leave({ state, arkship }: Pick<RelocateParams, "state" | "arkship">): void {
	const owner = state.galaxy.systemOwner[arkship.system]!
	if (owner < 0 || owner === arkship.empire || !RELATIONS.holds({ state, kind: "closed-borders", from: owner, to: arkship.empire })) return // nomads.35: a nomad fleet leaves a system of a default country with closed borders against it
	state.actors.nomads.flags.push({ flag: `trespassing:${owner}:${arkship.empire}`, system: -1, until: state.day + TRESPASS_DAYS })
}

function to({ state, arkship, system }: RelocateParams): void {
	leave({ state, arkship })
	BODIES.move({ state, body: arkship.body, system })
	const colony = state.colonies.find((entry) => entry.body === arkship.body)
	if (colony !== undefined) colony.system = system
	arkship.system = system
	arkship.destination = -1
	arkship.arriveDay = -1
	arkship.idleSince = state.day
	ACTOR_EMPIRES.survey({ state, empire: arkship.empire, systems: [system] })
	state.actors.nomads.stats.moves += 1
}

function fleet({ fleet: moved, system }: FleetMoveParams): void {
	moved.system = system
	moved.route = []
	moved.travelLeft = 0
	moved.flight = null
	moved.at = TRAVEL.dock()
	moved.inbound = 0
	moved.focus = FLEETS.NO_FOCUS
	moved.pin = FLEETS.NO_PIN
	moved.holding = true
}

export const NOMAD_RELOCATE = { to, fleet }
