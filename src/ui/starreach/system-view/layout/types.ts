import type { BodyView, SystemView } from "@/model/starreach/fog/types"
import type { DiscPlan } from "@/ui/starreach/system-view/discs/types"

export type Placed = {
	body: BodyView
	plan: DiscPlan
	x: number
	y: number
	orbitRadius: number
	parent: number
}

export type Diagram = {
	belts: SystemView["belts"]
	extent: number
	star: Placed | null
	placed: Placed[]
}

export type YieldPlacement = {
	entry: Placed
	side: "above" | "below"
	occupied: readonly import("../../map/labels/types").LabelBox[]
	bodies: readonly Placed[]
	unit: number
	width: number
}

export type LayoutParams = {
	view: SystemView
}

export type LabelParams = {
	body: BodyView
}
