import { EVENT_PROJECTS } from "@/model/starreach/events/projects"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { SHROUD_ATTUNEMENT } from "@/model/starreach/shroud/attunement"
import { SHROUD_AURAS } from "@/model/starreach/shroud/auras"
import type { DelveEncounterParams, EmpireRef, PatronRef } from "@/model/starreach/shroud/contact/types"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.shroud()
const C = TABLE.constants[0]
const MINORS = TABLE.patrons.filter((row) => row.category === "minor")
const DEPARTMENT = "society"
const DAYS_PER_MONTH = 30
const HOMICIDAL_CIVICS = ["fanatic-purifiers", "machine-terminator", "hive-devouring-swarm", "scorched-earth", "hive-scorched-earth"] // is_homicidal, common/scripted_triggers/00_scripted_triggers.txt:2388
const MAJORS = TABLE.patrons.filter((row) => row.category === "major")

function relation({ state, empire, patron }: PatronRef): "none" | "in-progress" | "completed" {
	const held = state.shroud[empire]!
	if (held.patron === patron) return "completed"
	return held.contacts[patron] ?? "none"
}

function encounter({ state, empire, patron }: PatronRef): void {
	const held = state.shroud[empire]!
	if (relation({ state, empire, patron }) !== "none") return
	held.contacts[patron] = "in-progress"
	held.contactProgress[patron] = 0
}

function sections({ patron }: { patron: string }): string[] {
	const row = TABLE.patrons.find((entry) => entry.id === patron)!
	return MAJORS.filter((major) => major.x === Math.sign(row.x) || major.y === Math.sign(row.y)).map((major) => major.id)
}

function distance({ state, empire, patron }: PatronRef): number {
	const row = TABLE.patrons.find((entry) => entry.id === patron)!
	const at = SHROUD_ATTUNEMENT.position({ state, empire })
	return Math.hypot(at.x - row.x * C.maxAttunement, at.y - row.y * C.maxAttunement)
}

function proximity({ state, empire }: EmpireRef): void {
	if (state.shroud[empire]!.cycle) return
	for (const row of MAJORS) if (SHROUD_ATTUNEMENT.progress({ state, empire, patron: row.id }) > 0) encounter({ state, empire, patron: row.id })
	for (const row of MINORS) if (distance({ state, empire, patron: row.id }) <= C.minorEncounterDistance) encounter({ state, empire, patron: row.id })
}

function delveEncounter({ state, empire, rng }: DelveEncounterParams): string {
	if (state.shroud[empire]!.cycle) return ""
	if (rng.random() >= C.minorDelveChance) return ""
	const open = MINORS.filter((row) => relation({ state, empire, patron: row.id }) === "none" && sections({ patron: row.id }).every((major) => relation({ state, empire, patron: major }) !== "none"))
	if (open.length === 0) return ""
	const chosen = rng.choice(open).id
	encounter({ state, empire, patron: chosen })
	return chosen
}

function homicidal({ state, empire }: EmpireRef): boolean {
	return state.governments[empire]!.civics.some((civic) => HOMICIDAL_CIVICS.includes(civic))
}

function complete({ state, empire, patron }: PatronRef): void {
	const held = state.shroud[empire]!
	held.contacts[patron] = "completed"
	delete held.contactProgress[patron]
	if (!MAJORS.some((row) => row.id === patron)) return
	const options = homicidal({ state, empire }) ? ["neutral", "reject"] : ["embrace", "neutral", "reject"]
	const choice = EVENT_ROLLS.rng({ state, key: `shroud-contact:${empire}:${patron}` }).choice(options)
	if (choice === "embrace") {
		SHROUD_ATTUNEMENT.add({ state, empire, patron, amount: C.contactEmbrace })
		SHROUD_AURAS.onAttunementGained({ state, empire })
	}
	else if (choice === "reject") {
		const reached = SHROUD_ATTUNEMENT.value({ state, empire, patron })
		if (reached > C.contactRejectCap) SHROUD_ATTUNEMENT.add({ state, empire, patron, amount: C.contactRejectCap - reached })
	}
}

function work({ state, empire }: EmpireRef): string[] {
	const finished: string[] = []
	const held = state.shroud[empire]!
	const rate = EVENT_PROJECTS.costRate({ state, empire, department: DEPARTMENT, cost: C.firstContactCost }) * DAYS_PER_MONTH
	for (const patron of Object.keys(held.contacts)) {
		if (held.contacts[patron] !== "in-progress") continue
		held.contactProgress[patron] = (held.contactProgress[patron] ?? 0) + rate
		if (held.contactProgress[patron]! >= 1) {
			complete({ state, empire, patron })
			finished.push(patron)
		}
	}
	return finished
}

function advance({ state, empire }: EmpireRef): string[] {
	proximity({ state, empire })
	return work({ state, empire })
}

export const SHROUD_CONTACT = { relation, encounter, delveEncounter, advance, sections }
