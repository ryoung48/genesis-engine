import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import type { ApplyParams, SubjectParams } from "@/model/starreach/empire-types/gestalt/rights/types"
import { POPS } from "@/model/starreach/pops"
import type { PurgeType } from "@/model/starreach/pops/types"
import { SPECIES } from "@/model/starreach/species"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const PURGE = "undesirable"
const CYBORG = "cyborg"
const ASSIMILATOR = "machine-assimilator"
const JOINED = "full"

function subject({ state, rights }: SubjectParams): boolean {
	const species = state.species[rights.species]!
	if (SPECIES.root({ state, species: rights.species }) === rights.empire || SPECIES.assembled({ state, empire: rights.empire, species: rights.species })) return false
	return !(state.empireTypes[rights.empire]!.kind === "machine" && GESTALT.machineSpecies({ species }))
}

function joined({ state, rights }: SubjectParams): boolean {
	return state.species[rights.species]!.form === CYBORG && state.governments[rights.empire]!.civics.includes(ASSIMILATOR)
}

function apply({ state, rights, rule }: ApplyParams): void {
	const { empire, species } = rights
	if (joined({ state, rights })) {
		if (rights.citizenship !== JOINED) POPS.apply({ state, command: { kind: "set-citizenship", empire, species, citizenship: JOINED } })
		return
	}
	if (rights.citizenship !== rule.stratum) POPS.apply({ state, command: { kind: "set-citizenship", empire, species, citizenship: rule.stratum as typeof rights.citizenship } })
	if (rule.stratum === PURGE && rights.purge !== rule.purge) POPS.apply({ state, command: { kind: "set-purge", empire, species, purge: rule.purge as PurgeType } })
}

function month({ state }: StepParams): void {
	for (const rights of state.rights) {
		const rule = GESTALT.rule({ state, empire: rights.empire })
		if (rule !== undefined && subject({ state, rights })) apply({ state, rights, rule })
	}
}

export const GESTALT_RIGHTS = { subject, month }
