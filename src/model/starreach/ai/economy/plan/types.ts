import type { ResourceStock } from "@/model/starreach/economy/types"

export type PlanResource = "alloys" | "physics" | "society" | "engineering" | "unity" | "minerals" | "energy" | "food" | "consumer-goods" | "trade"

export type PlanTier = Record<PlanResource, number>

export type UnmetParams = {
	net: ResourceStock
	usesConsumerGoods: boolean
}
