import type { ModifierKey, ResearchArea } from "@/model/starreach/modifiers/types"
import type { GameState } from "@/model/starreach/state/types"

export type AreaProgress = {
	offers: string[]
	current: string
	progress: number
}

export type EmpireResearch = {
	areas: Record<ResearchArea, AreaProgress>
	repeatables: Record<string, number>
	banked: Record<string, number>
	options: string[]
}

export type ChooseResearchCommand = {
	kind: "choose-research"
	empire: number
	area: ResearchArea
	tech: string
}

export type ResearchRejection = "invalid-empire" | "unknown-area" | "not-offered" | "already-researching"

export type ResearchResult = { accepted: true } | { accepted: false; reason: ResearchRejection }

export type ResearchParams = {
	state: GameState
	command: ChooseResearchCommand
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type AddEmpireParams = {
	state: GameState
	empire: number
	techs: readonly string[]
}

export type GrantParams = {
	state: GameState
	empire: number
	tech: string
}

export type BankParams = {
	state: GameState
	empire: number
	tech: string
	fraction: number
}

export type ItemizedParams = {
	state: GameState
	scope: { kind: "area"; empire: number; area: ResearchArea }
	key: ModifierKey
}

export type AreaRef = {
	state: GameState
	empire: number
	area: ResearchArea
}

export type SpeedParams = AreaRef

export type CompleteParams = AreaRef
