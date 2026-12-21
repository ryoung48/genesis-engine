import type { ForcedEmpire } from "@/model/starreach/generation/types"

export const HIVE = 0
export const MACHINE = 1
export const PURIFIER = 2

export const FORCED: ForcedEmpire[] = [
	{ empire: HIVE, archetype: "biological", ethicWeights: { collective: 1 }, authority: "hive", civic: "hive-one-mind" },
	{ empire: MACHINE, archetype: "machine", ethicWeights: { collective: 1 }, authority: "machine-mind", civic: "machine-replication" },
	{ empire: PURIFIER, archetype: "biological", ethicWeights: { insular: 1 }, authority: "autocrat", civic: "fanatic-purifiers" },
]
