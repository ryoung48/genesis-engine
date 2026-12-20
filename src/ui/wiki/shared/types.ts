import type { StatEntry } from "@/ui/components/composites/EditableStatValue"

export interface TechLevelJumpProps {
	editor: NonNullable<StatEntry["editor"]>
}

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

export interface WikiDirectoryChip {
	key: string
	name: string
	color: string
	dimmed: boolean
	title: string
	onClick: () => void
}

export interface WikiDirectoryProps {
	// [JUSTIFICATION] Only cultures and religions have directory emblems.
	emblem?: "culture" | "religion"
	title: string
	entries: WikiDirectoryChip[]
	emptyMessage: string
}

export interface WikiHelpTerm {
	label: string
	description: string
	color: string
}

export interface WikiValueIconProps {
	label: string
	color: string
}
export interface WikiEmblemProps {
	color: string
	size: "header" | "inline"
	kind: "culture" | "religion" | "language"
	name: string
}

export interface WikiHelpTermRowProps {
	title: string
	terms: WikiHelpTerm[]
}
