export interface WikiTableCell {
	text: string
	sortValue: number | string
	color: string | null
	onClick: (() => void) | null
}

export interface WikiTableColumn {
	id: string
	label: string
	align: "start" | "end"
}

export interface WikiTableRow {
	id: string
	cells: Record<string, WikiTableCell>
}

export interface WikiTableSort {
	columnId: string
	direction: "asc" | "desc"
}

export interface WikiTableData {
	columns: WikiTableColumn[]
	rows: WikiTableRow[]
	defaultSort: WikiTableSort
	empty: string
}

export interface WikiTableProps {
	table: WikiTableData
}
