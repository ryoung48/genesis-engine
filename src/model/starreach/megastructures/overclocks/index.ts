import type { SiteModeParams, StageModesParams } from "@/model/starreach/megastructures/overclocks/types"
import { TABLES } from "@/model/starreach/tables"
import type { OverclockRow } from "@/model/starreach/tables/types"

const ROWS = TABLES.megastructures().overclocks
const BY_STAGE = Map.groupBy(ROWS, (row) => row.stage)
const BY_ID = new Map(ROWS.map((row) => [row.id, row]))

function modesOf({ stage }: StageModesParams): readonly OverclockRow[] {
	return BY_STAGE.get(stage) ?? []
}

function row({ id }: { id: string }): OverclockRow | undefined {
	return BY_ID.get(id)
}

function startMode(modes: readonly OverclockRow[]): OverclockRow {
	return modes.reduce((best, entry) => (entry.aiWeight > best.aiWeight ? entry : best))
}

function active({ state, site }: SiteModeParams): OverclockRow | undefined {
	const entry = state.megastructures.overclocks.find((found) => found.site === site.id)
	return entry === undefined ? undefined : BY_ID.get(entry.mode)
}

function settle({ state, site }: SiteModeParams): void {
	const { overclocks } = state.megastructures
	const modes = modesOf({ stage: site.stage })
	const index = overclocks.findIndex((entry) => entry.site === site.id)
	if (modes.length === 0) {
		if (index >= 0) overclocks.splice(index, 1)
		return
	}
	const group = index >= 0 ? BY_ID.get(overclocks[index]!.mode)?.group : undefined
	const next = modes.find((entry) => entry.group === group) ?? startMode(modes)
	if (index >= 0) overclocks[index]!.mode = next.id
	else overclocks.push({ site: site.id, mode: next.id })
}

export const MEGASTRUCTURE_OVERCLOCKS = { modesOf, row, active, settle }
