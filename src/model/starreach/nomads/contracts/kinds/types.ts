import type { AcceptParams, ContractRef, IssueParams } from "@/model/starreach/nomads/contracts/types"
import type { Arkship, Contract } from "@/model/starreach/nomads/types"
import type { GameState } from "@/model/starreach/state/types"

export type ProgressParams = { state: GameState; contract: Contract; arkship: Arkship }

export type KindModule = {
	weight: (params: IssueParams) => number
	issue: (params: IssueParams) => boolean
	canOperate: (params: AcceptParams) => boolean
	accepted: (params: AcceptParams) => void
	progress: (params: ProgressParams) => void
	aborted: (params: ContractRef) => boolean
	issuerAborted: (params: ContractRef) => boolean
	cost: number
	days: number
	size: "small" | "regular" | "large"
	// [JUSTIFICATION] only colony startup fails at a different size than it succeeds (on_cancel opinion_failed_contract_regular, 02_contracts.txt:3380)
	failed?: "small" | "regular" | "large"
	// [JUSTIFICATION] only contracts whose on_stop ends a war or removes flags need a stop step (raid planet on_stop, 02_contracts.txt:1255-1290)
	stopped?: (params: ContractRef) => void
}

export type OpenParams = { state: GameState; issuer: number; kind: Contract["kind"]; system: number; resource: string; days: number; body: number }

export type EthicParams = { state: GameState; issuer: number; ids: readonly string[] }
