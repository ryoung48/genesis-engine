export type LabelBox = {
	id: number
	x: number
	y: number
	width: number
	height: number
	priority: number
}

export type CullParams = {
	boxes: readonly LabelBox[]
}

export type LayerFlags = {
	systems: boolean
	fleets: boolean
	badges: boolean
}

export type ZoomParams = {
	zoom: number
}

export type PriorityParams = {
	capital: boolean
	colonies: number
	owned: boolean
}
