import type { BranchOffice } from "@/model/starreach/branch-offices/types"
import type { GameState } from "@/model/starreach/state/types"
import type { BranchOfficeBuildingRow } from "@/model/starreach/tables/types"

export type EmpireParams = { state: GameState; empire: number }

export type OfficeParams = EmpireParams & { office: BranchOffice }

export type WeightParams = OfficeParams & { building: BranchOfficeBuildingRow }

export type Candidate = { colony: number; value: number; price: number }
