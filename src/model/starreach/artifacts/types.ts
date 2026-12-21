import type { GameState } from "@/model/starreach/state/types"
import type { ArtifactActionRow } from "@/model/starreach/tables/types"

export type ArtifactTimer = {
	action: string
	until: number
}

export type EmpireArtifacts = {
	timers: ArtifactTimer[]
}

export type ArtifactActionCommand = {
	kind: "artifact-action"
	empire: number
	action: string
}

export type ArtifactRejection = "invalid-empire" | "unknown-artifact-action" | "artifact-unavailable" | "artifact-cooldown" | "artifact-unaffordable"

export type ArtifactResult = { accepted: true } | { accepted: false; reason: ArtifactRejection }

export type ArtifactParams = {
	state: GameState
	command: ArtifactActionCommand
}

export type EmpireRef = {
	state: GameState
	empire: number
}

export type RowRef = EmpireRef & {
	row: ArtifactActionRow
}
