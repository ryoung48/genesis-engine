import type { TallyParams } from "@/ui/genesis/shared/map-legend/tally/types"
import type { LegendEntry } from "@/ui/genesis/shared/map-legend/types"

function counts<Key>({
	regions,
	keyAt,
}: Pick<TallyParams<Key>, "regions" | "keyAt">): Map<Key, number> {
	const found = new Map<Key, number>()
	for (let region = 0; region < regions; region++) {
		const key = keyAt(region)
		if (key !== null) found.set(key, (found.get(key) ?? 0) + 1)
	}
	return found
}

function largestFirst<Key>(params: TallyParams<Key>): LegendEntry[] {
	return Array.from(counts(params))
		.sort((a, b) => b[1] - a[1])
		.map(([key]) => params.entryOf(key))
}

function inOrder(params: TallyParams<number>): LegendEntry[] {
	return Array.from(counts(params).keys())
		.sort((a, b) => a - b)
		.map(params.entryOf)
}

export const LEGEND_TALLY = { largestFirst, inOrder }
