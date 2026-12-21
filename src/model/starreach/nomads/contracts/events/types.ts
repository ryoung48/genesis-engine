import type { CancelParams } from "@/model/starreach/nomads/contracts/types"
import type { EventRef } from "@/model/starreach/nomads/contracts/events/shared/types"

export type ContractEventId = "nomads.6005" | "nomads.6015" | "nomads.6020" | "nomads.6055" | "nomads.6060" | "nomads.6065" | "nomads.6070" | "nomads.6075"

export type ContractEventParams = EventRef & { cancel: (params: CancelParams) => void }

export type EligibleParams = ContractEventParams & { id: ContractEventId }

export type PoolRow = { id: ContractEventId; weight: number }

export type ContractEventsState = {
	recent: Record<number, number>
	fired: Record<number, ContractEventId[]>
	downtime: Record<number, boolean>
	cargo: CargoPending[]
}

export type CargoEventId = "nomads.6025" | "nomads.6030" | "nomads.6035" | "nomads.6040" | "nomads.6045" | "nomads.6050"

export type CargoPending = { empire: number; id: CargoEventId; day: number; issuer: number }

export type RewardRow = { resource: string; amount: number; gestalt: boolean }
