import type { ScoreSnapshot } from "@/model/starreach/worker-protocol/types"
import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"

export type EmpireRow = {
	empire: number
	name: string
	color: string
	score: number | null
}

export type RankParams = {
	map: MapSnapshot
	score: ScoreSnapshot | null
}
