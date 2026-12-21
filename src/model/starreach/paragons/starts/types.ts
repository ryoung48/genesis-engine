import type { SharedRng } from "@/model/shared/random/rng"
import type { EmpireRef } from "@/model/starreach/paragons/types"

export type FireEventParams = EmpireRef & { event: string }

export type RngParams = EmpireRef & { key: string }

export type SitesParams = { state: EmpireRef["state"]; crash: number; rng: SharedRng }
