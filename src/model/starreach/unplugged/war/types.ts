import type { CivilWar, EmpireRef } from "@/model/starreach/unplugged/types"

export type WarRef = EmpireRef & {
	war: CivilWar
}
