import { TABLES } from "@/model/starreach/tables"

const categories = new Map(
	TABLES.extremeFrontiers().categories.map((row) => [row.id, row]),
)

function category(id: string) {
	return categories.get(id)
}

export const FRONTIERS = { category }
