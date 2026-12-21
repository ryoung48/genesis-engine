import type { CrimeSlots, SlotsParams } from "@/model/starreach/crime/jobs/types"
import type { CrimeJobId } from "@/model/starreach/modifiers/types"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { TABLES } from "@/model/starreach/tables"

const IDS: readonly CrimeJobId[] = ["criminal", "deviant-drone", "corrupt-drone"]
const EFFECTS = new Map(TABLES.decisions().modifiers.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))

function slots({ state, colony }: SlotsParams): CrimeSlots {
	const found: CrimeSlots = { criminal: 0, "deviant-drone": 0, "corrupt-drone": 0 }
	const crime = state.colonies[colony]?.stability.crime ?? 0
	for (const active of SECTOR_RECORDS.ofColony({ state, colony })?.modifiers ?? []) {
		const effect = EFFECTS.get(active.id)
		if (effect === undefined) continue
		for (const job of IDS) found[job] += (effect[`job-slots:${job}`] ?? 0) + (effect[`job-per-crime:${job}`] ?? 0) * crime
	}
	return found
}

export const CRIME_JOBS = { IDS, slots }
