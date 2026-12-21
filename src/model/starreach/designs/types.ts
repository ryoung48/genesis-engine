import type { Available, EmpireRef } from "@/model/starreach/designs/components/types"
import type { ProfileKey } from "@/model/starreach/designs/counter/types"
import type { Layout } from "@/model/starreach/designs/layout/types"
import type { ShipPreferences } from "@/model/starreach/designs/preferences/types"
import type { RoleSlot } from "@/model/starreach/designs/roles/types"
import type { DesignStats, WeaponGroup } from "@/model/starreach/designs/stats/types"
import type { GameState } from "@/model/starreach/state/types"
import type { HullId } from "@/model/starreach/tables/types"

export type Design = Layout & {
	id: number
	day: number
	weapons: WeaponGroup[]
	craft: WeaponGroup[]
	stats: DesignStats
}

export type EmpireDesigns = {
	designs: Design[]
	preferences: ShipPreferences
	slots: Record<HullId, RoleSlot[]>
	seenTechs: number
	seenUnlocked: number
	seenSupply: number
	seenProfile: ProfileKey
}

export type DesignShipsCommand = {
	kind: "design-ships"
	empire: number
}

export type DesignRejection = "invalid-empire" | "designs-current"

export type DesignResult = { accepted: true } | { accepted: false; reason: DesignRejection }

export type DesignParams = {
	state: GameState
	command: DesignShipsCommand
}

export type IssueParams = EmpireRef & {
	design: number
}

export type CurrentParams = EmpireRef & {
	hull: HullId
}

export type RefreshParams = EmpireRef & {
	available: Available
}


export type RecordParams = RefreshParams & {
	hull: HullId
}

export type UpgradeCostParams = {
	from: Design
	to: Design
}

export type FixedParams = EmpireRef & {
	hull: HullId
	stats: Partial<DesignStats>
}

export type CustomParams = FixedParams & {
	weapons: WeaponGroup[]
	craft: WeaponGroup[]
} // M39
