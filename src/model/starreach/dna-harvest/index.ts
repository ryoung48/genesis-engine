import { CONDITIONS } from "@/model/starreach/conditions"
import type { CanHarvestParams, HarvestParams } from "@/model/starreach/dna-harvest/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { FLAGS } from "@/model/starreach/flags"
import { TABLES } from "@/model/starreach/tables"

function can({ state, empire }: CanHarvestParams): boolean {
	const traditions = state.traditions[empire]
	const base = EMPIRE_TYPES.context({ species: state.species[empire]!, government: state.governments[empire]!, origin: state.empireTypes[empire]!.origin })
	return CONDITIONS.evaluate({ predicate: TABLES.evopred().canHarvest, context: { ...base, ascensionPerks: traditions?.perks ?? [], traditions: traditions?.marks ?? [] } })
}

function harvest({ state, empire, dna }: HarvestParams): void {
	if (can({ state, empire })) FLAGS.raise({ state, empire, flag: `harvested_${dna}_dna` })
}

export const DNA_HARVEST = { can, harvest }
