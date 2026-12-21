import { HYPERTHERMIA_CHANGES } from "@/model/starreach/crisis-paths/hyperthermia/changes"
import { FLAGS } from "@/model/starreach/flags"
import type { CrucibleEmpireRef, CrucibleSiteRef } from "@/model/starreach/megastructures/crucibles/types"
import type { MegaSite } from "@/model/starreach/megastructures/types"

const FIRST_STAGE = "galactic-crucible-0"
const CYCLING = /^galactic-crucible-[1-5]$/
const COMPLETION_FLAGS: Record<string, string> = {
	"galactic-crucible-0": "built_galactic_crucible", // common/megastructures/22_galactic_crucible.txt:123
	"galactic-crucible-1": "Hyperthermia_Lv2_unlocked", // :173
	"galactic-crucible-2": "Hyperthermia_Lv3_unlocked", // :211
	"galactic-crucible-3": "Hyperthermia_Lv4_unlocked", // :249
	"galactic-crucible-4": "Hyperthermia_Lv5_unlocked", // :287
}

function complete({ state, site }: CrucibleSiteRef): void {
	const flag = COMPLETION_FLAGS[site.stage]
	if (flag !== undefined) FLAGS.raise({ state, empire: site.empire, flag })
	if (site.stage === FIRST_STAGE) HYPERTHERMIA_CHANGES.removeCrucibleOrbits({ state, system: site.system })
}

function cycling({ state, empire }: CrucibleEmpireRef): MegaSite[] {
	return state.megastructures.sites.filter((site) => site.empire === empire && CYCLING.test(site.stage))
}

function halted({ state, site }: CrucibleSiteRef): boolean {
	return state.crisisPaths.records.some((entry) => entry.path === "hyperthermia" && entry.hyper.halted && entry.hyper.crucible === site.id)
}

export const MEGASTRUCTURE_CRUCIBLES = { complete, cycling, halted }
