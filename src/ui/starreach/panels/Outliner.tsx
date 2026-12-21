import React, { useState } from "react"
import { OUTLINER } from "@/model/starreach/outliner"
import type { Outliner as OutlinerData, OutlinerRow } from "@/model/starreach/outliner/types"
import { ChevronIcon } from "@/ui/components/primitives/icons/ChevronIcon"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import { cx } from "@/ui/components/lib"
import { uiStarreach } from "@/ui/components/tokens"
import { ActionButton } from "@/ui/starreach/kit/ActionButton"
import { Card } from "@/ui/starreach/kit/Card"
import type { SelectParams } from "@/ui/starreach/types"

interface OutlinerProps {
	viewerName: string
	outliner: OutlinerData | null
	selectedRow: string
	onSelect: (params: SelectParams) => void
}

interface GroupProps {
	group: OutlinerData["groups"][number]
	selectedRow: string
	onSelect: (params: SelectParams) => void
}

const Group: React.FC<GroupProps> = ({ group, selectedRow, onSelect }) => {
	const [expanded, setExpanded] = useState(true)
	const [all, setAll] = useState(false)
	const rows = all ? group.rows : group.rows.slice(0, OUTLINER.OUTLINER_GROUP_ROWS)
	const sections = new Set<string>()
	return (
		<div className={uiStarreach.outliner.group}>
			<button type="button" className={uiStarreach.outliner.groupHeader} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
				<span>
					{group.label} <span className={uiStarreach.outliner.rowDetail}>{group.total}</span>
				</span>
				<ChevronIcon direction={expanded ? "up" : "down"} className="h-3 w-3 text-slate-500" />
			</button>
			{expanded
				? rows.map((row: OutlinerRow) => {
						const heading = sections.has(row.section) ? null : row.section
						sections.add(row.section)
						return (
							<React.Fragment key={row.id}>
								{heading ? <span className={uiStarreach.outliner.section}>{heading}</span> : null}
								<button
									type="button"
									onClick={() => onSelect({ row })}
									title={`${row.label} ${row.detail}`}
									aria-current={selectedRow === row.id}
									className={cx(uiStarreach.outliner.row, uiStarreach.outlinerRowHeight, selectedRow === row.id ? uiStarreach.outliner.rowSelected : "")}
								>
									<span className={uiStarreach.outliner.rowLabel}>
										{row.label}
										{row.mark === "" ? "" : ` [${row.mark}]`}
									</span>
									<span className={uiStarreach.outliner.rowDetail}>{row.detail}</span>
								</button>
							</React.Fragment>
						)
					})
				: null}
			{expanded && group.rows.length > OUTLINER.OUTLINER_GROUP_ROWS ? (
				<ActionButton variant="ghost" className="mt-1 self-start" onClick={() => setAll(!all)}>
					{all ? "Show fewer" : `Show all (${group.total})`}
				</ActionButton>
			) : null}
		</div>
	)
}

export const Outliner: React.FC<OutlinerProps> = React.memo(({ viewerName, outliner, selectedRow, onSelect }) => {
	const [open, setOpen] = useState(true)
	return (
		<Card title={viewerName} collapsed={!open} onToggle={() => setOpen(!open)} className={open ? uiStarreach.outliner.panel : "flex-none"}>
			<div className={uiStarreach.cardBody}>
				{outliner === null ? <EmptyState message="Select an empire to see its outliner" className="py-4" /> : null}
				{outliner?.groups.map((group) => <Group key={group.id} group={group} selectedRow={selectedRow} onSelect={onSelect} />)}
			</div>
		</Card>
	)
})
