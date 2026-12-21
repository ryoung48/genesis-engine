import type { BranchOffice } from "@/model/starreach/branch-offices/types"
import type { GameState } from "@/model/starreach/state/types"
import type { BranchOfficeAtom, BranchOfficeBuildingRow } from "@/model/starreach/tables/types"

export type FootprintRef = { state: GameState; empire: number }

export type ColonyRef = { state: GameState; colony: number }

export type AtomsParams = { state: GameState; office: BranchOffice; atoms: readonly BranchOfficeAtom[] }

export type ScaleParams = { office: BranchOffice; scaled: boolean }

export type HostSumParams = { state: GameState; office: BranchOffice; building: BranchOfficeBuildingRow }

export type SlotsParams = { state: GameState; colony: number }
