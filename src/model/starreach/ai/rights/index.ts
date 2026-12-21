import type { Stratum } from "@/model/starreach/colonies/types"
import type { EmpireParams, RightsParams } from "@/model/starreach/ai/rights/types"
import { COMMANDS } from "@/model/starreach/commands"
import { PERSONALITY } from "@/model/starreach/diplomacy/relations/personality"
import { GESTALT } from "@/model/starreach/empire-types/gestalt"
import { GOVERNMENT } from "@/model/starreach/government"
import { POPS } from "@/model/starreach/pops"
import { LIVING } from "@/model/starreach/pops/living"
import type { LivingStandard } from "@/model/starreach/pops/types"
import { SPECIES } from "@/model/starreach/species"
import type { StepParams } from "@/model/starreach/tick/registry/types"

const INSULAR = "insular"
const SERVITUDE = "servitude"

function citizenship({ state, empire }: EmpireParams): Stratum {
	if (PERSONALITY.has({ state, empire, behaviour: "purger" }) && POPS.citizenshipPermitted({ state, empire, citizenship: "undesirable" })) return "undesirable"
	if (PERSONALITY.has({ state, empire, behaviour: "slaver" }) && POPS.citizenshipPermitted({ state, empire, citizenship: "slave" })) return "slave"
	const insular = GOVERNMENT.ethicPoints({ government: state.governments[empire]! })[INSULAR] !== undefined
	return insular && !PERSONALITY.has({ state, empire, behaviour: "multispecies" }) ? "residence" : "full"
}

function governed({ state, rights }: RightsParams): boolean {
	if (GESTALT.rule({ state, empire: rights.empire }) !== undefined) return false
	return !SPECIES.assembled({ state, empire: rights.empire, species: rights.species }) && SPECIES.root({ state, species: rights.species }) !== rights.empire
}

function livingStandard({ state, rights }: RightsParams): void {
	if (rights.livingStandard === SERVITUDE) return
	const wanted = LIVING.best({ state, rights })
	const current = rights.livingStandard
	if (wanted === current) return
	if (LIVING.permits({ state, rights, id: current }) && LIVING.factor({ id: wanted }) <= LIVING.factor({ id: current })) return
	COMMANDS.apply({ state, command: { kind: "set-living-standard", empire: rights.empire, species: rights.species, livingStandard: wanted as LivingStandard } })
}

function step({ state }: StepParams): void {
	for (const rights of state.rights) livingStandard({ state, rights })
	for (const rights of state.rights) {
		if (!governed({ state, rights })) continue
		const wanted = citizenship({ state, empire: rights.empire })
		if (rights.citizenship !== wanted) {
			COMMANDS.apply({ state, command: { kind: "set-citizenship", empire: rights.empire, species: rights.species, citizenship: wanted } })
		}
	}
}

export const AI_RIGHTS = { step }
