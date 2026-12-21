import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { EmpireParams } from "@/model/starreach/ai/shroud/types"
import { COLONY } from "@/model/starreach/colonies"
import { BUILDINGS } from "@/model/starreach/colonies/buildings"
import { COMMANDS } from "@/model/starreach/commands"
import { CONDITIONS } from "@/model/starreach/conditions"
import { SHROUD } from "@/model/starreach/shroud"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import { SHROUD_ATTUNEMENT } from "@/model/starreach/shroud/attunement"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const PSI_CORPS = "psi-corps"
const PSIONIC_PERK = "mind-over-matter"
const PSIONIC_ORIGINS = ["shroudwalker-apprentice", "endbringers"]

function delve({ state, empire }: EmpireParams): void {
	const held = state.shroud[empire]!
	if (!held.breached || state.day < held.readyDay) return
	COMMANDS.apply({ state, command: { kind: "delve-shroud", empire } })
}

function covenant({ state, empire }: EmpireParams): void {
	const held = state.shroud[empire]!
	if (!held.breached || held.patron !== "") return
	const ready = SHROUD_ATTUNEMENT.ids().filter((patron) => SHROUD_ATTUNEMENT.covenantReady({ state, empire, patron }))
	if (ready.length === 0) return
	const patron = ready.reduce((best, id) => (SHROUD_ATTUNEMENT.progress({ state, empire, patron: id }) > SHROUD_ATTUNEMENT.progress({ state, empire, patron: best }) ? id : best), ready[0]!)
	COMMANDS.apply({ state, command: { kind: "contact-patron", empire, patron } })
}

function accords({ state, empire }: EmpireParams): void {
	const held = state.shroud[empire]!
	if (held.patron === "") return
	for (const row of SHROUD_ATTUNEMENT.row({ patron: held.patron })!.active) {
		const command = { kind: "activate-accord", empire, patron: held.patron, accord: row.id } as const
		if (SHROUD.wanted({ state, empire, patron: held.patron, accord: row.id }) && COMMANDS.validate({ state, command }).accepted) COMMANDS.apply({ state, command })
	}
}

function psionicAscension({ state, empire }: EmpireParams): boolean {
	return state.traditions[empire]!.perks.includes(PSIONIC_PERK) || PSIONIC_ORIGINS.includes(state.empireTypes[empire]!.origin)
}

// automate_psi_corps_building, 00_crisis_exceptions.txt:493-507: every planet of an empire with a psionic ascension gets one (planet_limit 1)
function psiCorps({ state, empire }: EmpireParams): void {
	if (!psionicAscension({ state, empire })) return
	const guard = BUILDINGS.row(PSI_CORPS)!.aiGuard
	for (const colony of state.colonies.filter((entry) => entry.empire === empire)) {
		if (colony.buildings.some((built) => built.id === PSI_CORPS) || colony.queue.some((item) => item.target === PSI_CORPS)) continue
		if (!CONDITIONS.evaluate({ predicate: guard, context: COLONY_CONTEXT.of({ state, colony }) })) continue
		for (const slot of COLONY.ZONE_SLOTS) {
			const command = { kind: "queue-building", empire, colony: colony.id, slot, building: PSI_CORPS } as const
			if (COMMANDS.validate({ state, command }).accepted) {
				COMMANDS.apply({ state, command })
				break
			}
		}
	}
}

function step({ state }: StepParams): void {
	for (let empire = 0; empire < state.shroud.length; empire++) {
		if (!ACTOR_ROSTER.runsAi({ state, empire })) continue
		psiCorps({ state, empire })
		covenant({ state, empire })
		accords({ state, empire })
		delve({ state, empire })
	}
}

export const AI_SHROUD = { step }
