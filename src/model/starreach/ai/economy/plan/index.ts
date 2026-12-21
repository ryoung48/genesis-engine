import type { PlanResource, PlanTier, UnmetParams } from "@/model/starreach/ai/economy/plan/types"

const FOOD_FLOOR = 10
const CONSUMER_GOODS_FLOOR = 10

const RESOURCES: readonly PlanResource[] = ["alloys", "physics", "society", "engineering", "unity", "minerals", "energy", "food", "consumer-goods", "trade"]

const TIERS: readonly PlanTier[] = [
	{ alloys: 20, physics: 35, society: 35, engineering: 35, unity: 20, minerals: 25, energy: 10, food: FOOD_FLOOR, "consumer-goods": CONSUMER_GOODS_FLOOR, trade: 10 },
	{ alloys: 50, physics: 150, society: 150, engineering: 150, unity: 50, minerals: 50, energy: 40, food: FOOD_FLOOR, "consumer-goods": CONSUMER_GOODS_FLOOR, trade: 25 },
	{ alloys: 150, physics: 400, society: 400, engineering: 400, unity: 100, minerals: 150, energy: 100, food: FOOD_FLOOR, "consumer-goods": CONSUMER_GOODS_FLOOR, trade: 50 },
	{ alloys: 200, physics: 1000, society: 1000, engineering: 1000, unity: 200, minerals: 200, energy: 150, food: FOOD_FLOOR, "consumer-goods": CONSUMER_GOODS_FLOOR, trade: 75 },
]

function unmet({ net, usesConsumerGoods }: UnmetParams): PlanResource[] {
	const tracked = RESOURCES.filter((resource) => usesConsumerGoods || resource !== "consumer-goods")
	for (const tier of TIERS) {
		const behind = tracked.filter((resource) => net[resource] < tier[resource])
		if (behind.length > 0) return behind.sort((a, b) => Number(b === "minerals") - Number(a === "minerals") || net[a] / tier[a] - net[b] / tier[b])
	}
	return []
}

export const AI_ECONOMY_PLAN = { unmet }
