import { SUBJECT_PRESETS } from "@/model/starreach/diplomacy/subjects/presets"
import type { TransferRef } from "@/model/starreach/diplomacy/subjects/tax/types"
import type { RecordRef } from "@/model/starreach/diplomacy/subjects/types"
import type { ResourceId } from "@/model/starreach/economy/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"

function transfer({ state, record, resource, share }: TransferRef): number {
	const key = resource as ResourceId
	const payer = share > 0 ? state.stockpiles[record.subject]! : state.stockpiles[record.overlord]!
	const payee = share > 0 ? state.stockpiles[record.overlord]! : state.stockpiles[record.subject]!
	const base = Math.max(0, state.stockpiles[record.subject]!.net[key])
	const amount = Math.min(base * Math.abs(share), payer.resources[key])
	payer.resources[key] -= amount
	payer.net[key] -= amount
	payee.resources[key] += amount
	payee.net[key] += amount
	return share > 0 ? amount : -amount
}

function collect({ state, record }: RecordRef): void {
	for (const { share, resources } of SUBJECT_PRESETS.row({ preset: record.preset }).subsidies) {
		for (const resource of resources) record.tribute[resource] = (record.tribute[resource] ?? 0) + transfer({ state, record, resource, share }) // M34 several subsidy terms
	}
}

function month({ state }: StepParams): void {
	for (const record of state.subjects) collect({ state, record })
}

export const SUBJECT_TAX = { month }
