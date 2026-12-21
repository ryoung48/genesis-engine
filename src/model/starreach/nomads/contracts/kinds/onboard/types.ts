import type { ContractKind } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type OnboardRow = {
	kind: ContractKind
	resource: "physics" | "society" | "engineering" | "minerals" | "energy" | "food"
	research: boolean
	factors: { ids: readonly string[]; factor: number }[]
	civics: { id: string; factor: number }[]
}

export type CandidateParams = { state: GameState; issuer: number; row: OnboardRow }

