import type { GameState } from "@/model/starreach/state/types"

export type OfferSubjugationCommand = {
	kind: "offer-subjugation"
	empire: number
	target: number
	preset: string
}

export type IntegrateSubjectCommand = {
	kind: "integrate-subject"
	empire: number
	target: number
}

export type RenegotiateSubjectCommand = {
	kind: "renegotiate-subject"
	empire: number
	target: number
	preset: string
}

export type BuildHoldingCommand = {
	kind: "build-holding"
	empire: number
	target: number
	colony: number
	holding: string
}

export type SetTitheCommand = {
	kind: "set-subject-tithe"
	empire: number
	target: number
	gives: boolean
} // M36

export type SubjectCommand = OfferSubjugationCommand | IntegrateSubjectCommand | RenegotiateSubjectCommand | BuildHoldingCommand | SetTitheCommand // M34

export type SubjectParams = {
	state: GameState
	command: SubjectCommand
}
