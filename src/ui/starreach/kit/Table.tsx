import type React from "react"
import { cx } from "@/ui/components/lib"
import { uiStarreach } from "@/ui/components/tokens"

export interface TableColumn<Row> {
	id: string
	header: React.ReactNode
	cell: (row: Row) => React.ReactNode
	// [JUSTIFICATION] optional: text columns align start by default.
	align?: "start" | "end"
}

// [JUSTIFICATION] optional: most tables use the default empty text.
interface TableProps<Row> {
	columns: ReadonlyArray<TableColumn<Row>>
	rows: ReadonlyArray<Row>
	rowKey: (row: Row) => React.Key
	empty?: React.ReactNode
}

export function Table<Row>({ columns, rows, rowKey, empty = "No rows" }: TableProps<Row>) {
	if (rows.length === 0) return <div className={uiStarreach.table.empty}>{empty}</div>
	return (
		<div className={uiStarreach.table.wrap}>
			<table className={uiStarreach.table.root}>
				<thead>
					<tr>
						{columns.map((column) => (
							<th key={column.id} scope="col" className={cx(uiStarreach.table.head, column.align === "end" ? uiStarreach.table.end : "")}>
								{column.header}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr key={rowKey(row)} className={uiStarreach.table.row}>
							{columns.map((column) => (
								<td key={column.id} className={cx(uiStarreach.table.cell, column.align === "end" ? uiStarreach.table.end : "")}>
									{column.cell(row)}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	)
}
