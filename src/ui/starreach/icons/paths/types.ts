export type ResourceIconId =
	| "energy"
	| "minerals"
	| "food"
	| "alloys"
	| "consumer-goods"
	| "unity"
	| "influence"
	| "trade"
	| "physics"
	| "society"
	| "engineering"
	| "amenities"
	| "stability"
	| "pops"

export type IconId =
	| keyof typeof import("@/ui/components/tokens").uiStarreach.map.yieldColors
	| ResourceIconId
	| "strategic"
	| "feature-positive"
	| "feature-negative"
	| "feature-mixed"
	| "deposit"
	| "settled" | "unsettled" | "pre-ftl" | "enclave" | "wormhole" | "archaeology" | "anomaly" | "nebula" | "warships"
	| "colony"
	| "starbase"
	| "fleet"
	| "colony-ship"
	| import("@/model/starreach/fleets/types").FleetRole
	| "war"
	| "job-civilian"
	| "job-farmer"
	| "job-miner"
	| "job-technician"
	| "job-clerk"
	| "job-artisan"
	| "job-metallurgist"
	| "job-researcher-physics"
	| "job-researcher-society"
	| "job-researcher-engineering"
	| "job-trader"
	| "job-bureaucrat"
	| "job-entertainer"
	| "job-soldier"
	| "job-politician"
	| "job-roboticist"
	| "job-colonist"
	| "job-healthcare"
	| "job-enforcer"
	| "job-telepath"
	| "job-culture-worker"
	| "job-criminal"
	| "job-deviant-drone"
	| "job-corrupt-drone"
	| "job-resort-worker"
	| "job-slave-overseer"
	| "job-augmentor"
	| "job-identity-designer"

export type DepositParams = {
	id: string
}

export type DepositIcon = {
	icon: IconId
	tint: string
	amount: number
}

export type FeatureParams = {
	sign: number
}

export type YieldRowParams = {
	amounts: Iterable<[string, number]>
	plain: readonly string[]
}
