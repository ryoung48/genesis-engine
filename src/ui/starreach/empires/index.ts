import type { EmpireRow, RankParams } from "@/ui/starreach/empires/types"
import { FORMAT } from "@/ui/starreach/format"

function ranked({ map, score }: RankParams): EmpireRow[] {
	const totals = new Map((score?.latest ?? []).map((row) => [row.empire, row.total]))
	const rows = map.empireNames.flatMap((_, empire) => map.empireListed[empire] ? [{
		empire,
		name: FORMAT.empireName({ map, empire }),
		color: FORMAT.empireColor({ map, empire }),
		score: totals.get(empire) ?? null,
	}] : [])
	return rows.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.empire - b.empire)
}

export const EMPIRES = { ranked }
