import type { SharedRng } from "@/model/shared/random/rng"
import type { GameState } from "@/model/starreach/state/types"
import type { StoryOp } from "@/model/starreach/tables/types"

export type PlaceAnomalyOp = Extract<StoryOp, { op: "place-anomaly" }>

export type ClearFlagsOp = Extract<StoryOp, { op: "clear-anomaly-flags" }>

export type PlaceParams = { state: GameState; empire: number; op: PlaceAnomalyOp; rng: SharedRng }

export type ClearParams = { state: GameState; empire: number; op: ClearFlagsOp; rng: SharedRng }

export type NearestParams = { state: GameState; empire: number; minSteps: number; maxSteps: number; accept: (system: number) => boolean; rng: SharedRng }

export type BodiesParams = { state: GameState; systems: number[]; excluded: readonly string[] }

export type FlagParams = { state: GameState; empire: number; flag: string; system: number }
