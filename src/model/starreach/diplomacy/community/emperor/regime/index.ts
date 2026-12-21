import type { RegimeRef, RestoreRef } from "@/model/starreach/diplomacy/community/emperor/regime/types"
import type { GovernmentBackup } from "@/model/starreach/diplomacy/community/types"
import { GOVERNMENT } from "@/model/starreach/government"
import { TABLES } from "@/model/starreach/tables"

const POWER_AXIS = "power"
const FANATIC_AUTHORITARIAN = "fanatic-order" // shift_ethic keeps ethic points consistent (script_documentation/effects.log:1784); emperor.2 shift_ethic = ethic_fanatic_authoritarian (events/nemesis_emperor_events.txt:228)
const IMPERIAL_AUTHORITY = "dynastic" // auth_imperial (scripts/starreach/renames.py AUTHORITIES)
const SOVEREIGN = "galactic-sovereign" // emperor.2 civic_galactic_sovereign (nemesis_emperor_events.txt:243-247)
const SOVEREIGN_MEGACORP = "galactic-sovereign-megacorp" // emperor.2 civic_galactic_sovereign_megacorp (nemesis_emperor_events.txt:252)
const SOVEREIGNS = [SOVEREIGN, SOVEREIGN_MEGACORP, "psionic-sovereign"]

function axisOf(id: string): string | undefined {
	return TABLES.ethics().ethics.find((ethic) => ethic.id === id)?.axis
}

function cost(id: string): number {
	return TABLES.ethics().ethics.find((ethic) => ethic.id === id)?.cost ?? 0
}

function shifted(ethics: string[]): string[] {
	const kept = ethics.filter((id) => axisOf(id) !== POWER_AXIS)
	const budget = TABLES.ethics().constants[0].minEthicPoints
	const total = () => kept.reduce((sum, id) => sum + cost(id), 0) + cost(FANATIC_AUTHORITARIAN)
	while (kept.length > 0 && total() > budget) kept.pop()
	return [...kept, FANATIC_AUTHORITARIAN]
}

function backup({ state, empire }: RegimeRef): GovernmentBackup {
	const { name, ethics, authority, civics } = state.governments[empire]!
	return { name, ethics: [...ethics], authority, civics: [...civics] }
}

function title({ state, empire }: RegimeRef): string {
	const { ethics, authority, civics } = state.governments[empire]!
	return GOVERNMENT.name({ ethics, authority, civics, origin: state.empireTypes[empire]!.origin })
}

function adopt({ state, empire }: RegimeRef): void {
	const government = state.governments[empire]!
	const kind = state.empireTypes[empire]!.kind
	const gestalt = kind === "hive" || kind === "machine"
	const { archetype, speciesClass } = state.species[empire]!
	if (!gestalt) {
		government.ethics = shifted(government.ethics)
		government.authority = IMPERIAL_AUTHORITY
	}
	government.civics = GOVERNMENT.validCivics({ government: { ...government, civics: [...government.civics, kind === "megacorp" ? SOVEREIGN_MEGACORP : SOVEREIGN] }, archetype, speciesClass })
	government.name = title({ state, empire })
}

function restore({ state, empire, backup: held }: RestoreRef): void {
	const government = state.governments[empire]!
	government.name = held.name
	government.ethics = [...held.ethics]
	government.authority = held.authority
	government.civics = [...held.civics]
}

function sovereign({ state, empire }: RegimeRef): boolean {
	return state.governments[empire]!.civics.some((id) => SOVEREIGNS.includes(id))
}

export const REGIME = { backup, adopt, restore, sovereign }
