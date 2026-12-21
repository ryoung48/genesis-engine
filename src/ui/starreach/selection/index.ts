import type { SelectionTarget } from "@/ui/starreach/types"

const KIND_DOCK = {
	fleet: "fleets",
	starbase: "starbases",
	leader: "empire",
	war: "wars",
} as const

type RowKind = keyof typeof KIND_DOCK

function targetOf({ id, system }: { id: string; system: number }): SelectionTarget {
	const [kind, value] = id.split(":")
	if (kind === "colony") return { dock: "system", subject: system, system, colony: Number(value) }
	const dock = KIND_DOCK[kind as RowKind]
	if (dock === undefined) return { dock: "system", subject: system, system, colony: -1 }
	return { dock, subject: kind === "war" ? Number(value) : 0, system, colony: -1 }
}

export const SELECTION = { targetOf }
