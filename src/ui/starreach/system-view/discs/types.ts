export type DiscKind = "star" | "planet" | "gas-giant" | "asteroid"

export type DiscPlan = {
	kind: DiscKind
	radius: number
	center: string
	ring: boolean
}

export type PlanParams = {
	body: number
	classId: string
	size: number
	ring: number
}

