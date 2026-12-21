import type { EmpireRef } from "@/model/starreach/designs/components/types"
import type { DoctrineId, DoctrineShare, HullId, ShipRole } from "@/model/starreach/tables/types"

export type RoleSlot = {
	role: ShipRole
	share: number
	design: number
	issued: number
}

export type SharesParams = EmpireRef & {
	hull: HullId
	doctrine: DoctrineId
}

export type PickParams = {
	slots: readonly RoleSlot[]
}

export type RoleAvailableParams = EmpireRef & {
	hull: HullId
	role: ShipRole
}

export type ShareList = DoctrineShare[]
