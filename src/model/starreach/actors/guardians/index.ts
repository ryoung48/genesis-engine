import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { StateRef, SystemRef } from "@/model/starreach/actors/guardians/types"
import { DNA_HARVEST } from "@/model/starreach/dna-harvest"
import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { RELIC } from "@/model/starreach/relics"
import { SITUATION } from "@/model/starreach/situations"

const CELEBRATION = "leviathan-celebration-opportunity"
const CELEBRATION_FLAGS: Record<string, string> = {
	"guardians-dragon": "celebration_ether_drake",
	"guardians-stellarites": "celebration_stellar_devourer",
	"guardians-wraith": "celebration_spectral_wraith",
	"guardians-fortress": "celebration_enigmatic_fortress",
	"guardians-horror": "celebration_dimensional_horror",
	"guardians-dreadnought": "celebration_automated_dreadnought",
}

const SLAIN_DNA: Record<string, string> = { "guardians-dragon": "dragon", "elderly-tiyanki": "tiyanki" }
const HATCHLING = "guardians-hatchling"
const SHATTERED_EGG = "shattered-egg"

function celebrate({ state, empire, template }: { state: StateRef["state"]; empire: number; template: string }): void {
	const flag = CELEBRATION_FLAGS[template]
	if (flag === undefined) return
	SITUATION.start({ state, type: CELEBRATION, empire, target: -1 }).flags.push(flag)
}

function slayer({ state, system }: SystemRef): number {
	const ships = new Map<number, number>()
	for (const fleet of state.fleets.fleets) {
		if (fleet.system !== system || fleet.role !== "military" || ACTOR_ROSTER.kindOf({ state, empire: fleet.empire }) !== "regular") continue
		ships.set(fleet.empire, (ships.get(fleet.empire) ?? 0) + fleet.ships.length)
	}
	let best = -1
	for (const [empire, count] of ships) if (best < 0 || count > ships.get(best)! || (count === ships.get(best)! && empire < best)) best = empire
	return best
}

function month({ state }: StateRef): void {
	for (const record of ACTOR_ROSTER.ofKind({ state, kind: "guardian" })) {
		if (state.wars.eliminated.includes(record.empire)) continue
		if (state.fleets.fleets.some((fleet) => fleet.empire === record.empire)) continue
		const home = state.galaxy.homes[record.empire]!
		const empire = slayer({ state, system: home })
		if (empire >= 0) {
			RELIC.guardianSlain({ state, empire, template: record.type })
			celebrate({ state, empire, template: record.type })
			const dna = SLAIN_DNA[record.type]
			if (dna !== undefined) DNA_HARVEST.harvest({ state, empire, dna })
			if (record.type === HATCHLING) EVENT_PROJECTS.startStory({ state, empire, id: SHATTERED_EGG, clues: 0, system: home, body: -1 })
		}
		ACTOR_EMPIRES.release({ state, empire: record.empire })
	}
}

export const GUARDIANS = { month }
