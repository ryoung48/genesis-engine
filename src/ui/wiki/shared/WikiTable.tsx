import { useState } from "react"
import { EntityChip } from "@/ui/components/composites/EntityChip"
import {
	DataTable,
	type DataTableColumn,
} from "@/ui/components/primitives/DataTable"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import type {
	WikiTableCell,
	WikiTableProps,
	WikiTableRow,
	WikiTableSort,
} from "@/ui/wiki/shared/types"

function compareCells(a: WikiTableCell, b: WikiTableCell): number {
	return typeof a.sortValue === "number" && typeof b.sortValue === "number"
		? a.sortValue - b.sortValue
		: String(a.sortValue).localeCompare(String(b.sortValue))
}

export function WikiTable({ table }: WikiTableProps) {
	const [sort, setSort] = useState<WikiTableSort>(table.defaultSort)
	const columns = table.columns.map(
		(column): DataTableColumn<WikiTableRow> => ({
			id: column.id,
			header: column.label,
			align: column.align,
			sortable: true,
			cell: (row) => {
				const cell = row.cells[column.id]
				return cell.onClick || cell.color ? (
					<EntityChip
						name={cell.text}
						color={cell.color}
						onClick={cell.onClick ?? undefined}
					/>
				) : (
					cell.text
				)
			},
		}),
	)
	const direction = sort.direction === "asc" ? 1 : -1
	const rows = [...table.rows].sort(
		(a, b) =>
			direction * compareCells(a.cells[sort.columnId], b.cells[sort.columnId]),
	)
	if (rows.length === 0)
		return <EmptyState message={table.empty} centered={false} />
	return (
		<DataTable
			columns={columns}
			rows={rows}
			rowKey={(row) => row.id}
			sort={sort}
			onSort={(columnId) =>
				setSort(
					sort.columnId === columnId
						? { columnId, direction: sort.direction === "asc" ? "desc" : "asc" }
						: { columnId, direction: "desc" },
				)
			}
		/>
	)
}
