import type { SharedRng } from "@/model/shared/random/rng"
import type { EmpireRef } from "@/model/starreach/paragons/types"
import type { ChainOp } from "@/model/starreach/tables/types"

export type LegendOpParams<Kind extends ChainOp["op"]> = EmpireRef & { op: Extract<ChainOp, { op: Kind }>; rng: SharedRng }

export type LegendLeaderParams = EmpireRef & { legend: string }

export type ApplyParams = EmpireRef & { op: ChainOp; rng: SharedRng }
