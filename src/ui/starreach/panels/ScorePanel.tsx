import React from "react"
import { TEXT } from "@/model/shared/text"
import { CELLS } from "@/model/starreach/panels/cells"
import type { ScoreRow } from "@/model/starreach/score/types"
import type { MapSnapshot, ScoreSnapshot } from "@/model/starreach/worker-protocol/types"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import { uiStarreach } from "@/ui/components/tokens"
import { FORMAT } from "@/ui/starreach/format"
import { PanelTitle } from "@/ui/starreach/kit/SectionTitle"
import { Table } from "@/ui/starreach/kit/Table"

interface ScorePanelProps {
	map: MapSnapshot
	score: ScoreSnapshot | null
}

const COLUMNS = ["economy", "tech", "fleet", "pops", "colonies", "systems", "subjects", "federation", "crisis", "relics", "total"] as const

export const ScorePanel: React.FC<ScorePanelProps> = React.memo(({ map, score }) => {
	if (score === null) return <EmptyState message="Loading" />
	const rows = [...score.latest].sort((a, b) => b.total - a.total)
	return (
		<div>
			<PanelTitle title={`Score (victory at year ${score.victoryYears})`} />
			{score.winner === null ? null : (
				<p className={uiStarreach.dock.note}>{`${FORMAT.empireName({ map, empire: score.winner.empire })} won after ${score.winner.years} years with ${CELLS.number(score.winner.score)}`}</p>
			)}
			<Table<ScoreRow>
				columns={[
					{ id: "empire", header: "Empire", cell: (row) => FORMAT.empireName({ map, empire: row.empire }) },
					...COLUMNS.map((column) => ({ id: column, header: TEXT.words(column), cell: (row: ScoreRow) => CELLS.number(row[column]), align: "end" as const })),
				]}
				rows={rows}
				rowKey={(row) => row.empire}
				empty="No score yet"
			/>
		</div>
	)
})
