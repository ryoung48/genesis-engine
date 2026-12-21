import { PANEL_COLONY } from "@/model/starreach/panels/colony"
import { PANEL_EMPIRE } from "@/model/starreach/panels/empire"
import { PANEL_FLEETS } from "@/model/starreach/panels/fleets"
import { PANEL_RELATIONS } from "@/model/starreach/panels/relations"
import type { PanelId, PanelParams, PanelView } from "@/model/starreach/panels/types"

const BUILDERS: Record<PanelId, (params: PanelParams) => PanelView> = {
	empire: PANEL_EMPIRE.empire,
	tech: PANEL_EMPIRE.tech,
	traditions: PANEL_EMPIRE.traditions,
	politics: PANEL_EMPIRE.politics,
	species: PANEL_EMPIRE.species,
	colony: PANEL_COLONY.colony,
	fleets: PANEL_FLEETS.fleets,
	starbases: PANEL_FLEETS.starbases,
	designs: PANEL_FLEETS.designs,
	diplomacy: PANEL_RELATIONS.diplomacy,
	community: PANEL_RELATIONS.community,
	market: PANEL_RELATIONS.market,
	intel: PANEL_RELATIONS.intel,
}

function of(params: PanelParams): PanelView {
	return BUILDERS[params.panel](params)
}

export const PANELS = { of }
