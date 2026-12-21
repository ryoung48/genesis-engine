import React from "react"
import { cx } from "@/ui/components/lib"
import { Swatch } from "@/ui/components/primitives/Swatch"
import { uiStarreach } from "@/ui/components/tokens"
import type { EmpireRow } from "@/ui/starreach/empires/types"
import { Card } from "@/ui/starreach/kit/Card"
import { CELLS } from "@/model/starreach/panels/cells"

interface EmpireListProps {
	rows: EmpireRow[]
	selected: number
	onSelect: (empire: number) => void
}

export const EmpireList: React.FC<EmpireListProps> = React.memo(
	({ rows, selected, onSelect }) => {
		const [open, setOpen] = React.useState(true)
		const [query, setQuery] = React.useState("")
		const filtered = rows.filter((row) =>
			row.name.toLowerCase().includes(query.trim().toLowerCase()),
		)
		return (
			<Card
				title="Empires"
				count={rows.length}
				collapsed={!open}
				onToggle={() => setOpen(!open)}
				className={open ? uiStarreach.empireList.panel : "flex-none"}
			>
				<input
					type="search"
					className="sr-picker"
					aria-label="Search empires"
					placeholder="Search empires…"
					value={query}
					onChange={(event) => setQuery(event.target.value)}
				/>
				<div className={uiStarreach.cardBody}>
					{filtered.length === 0 && (
						<p className={uiStarreach.hint}>No matching empires</p>
					)}
					{filtered.map((row) => (
						<button
							key={row.empire}
							type="button"
							onClick={() => onSelect(row.empire)}
							aria-current={selected === row.empire}
							className={cx(
								uiStarreach.empireList.row,
								uiStarreach.outlinerRowHeight,
								selected === row.empire ? uiStarreach.outliner.rowSelected : "",
							)}
						>
							<Swatch color={row.color} shape="round" size="md" />
							<span className={uiStarreach.empireList.name}>{row.name}</span>
							<span className={uiStarreach.empireList.score}>
								{row.score === null ? "-" : CELLS.number(row.score)}
							</span>
						</button>
					))}
				</div>
			</Card>
		)
	},
)
