import type { CullParams, LabelBox, LayerFlags, PriorityParams, ZoomParams } from "@/ui/starreach/map/labels/types"

const LABEL_ZOOM_SYSTEMS = 3
const LABEL_ZOOM_FLEETS = 4
const LABEL_ZOOM_COLONY_ICONS = 6

const PRIORITY_EMPIRE = -1
const PRIORITY_CAPITAL = 0
const PRIORITY_COLONY = 1
const PRIORITY_OUTPOST = 2
const PRIORITY_EMPTY = 3
const PRIORITY_FLEET = 4

function layers({ zoom }: ZoomParams): LayerFlags {
	return { systems: zoom >= LABEL_ZOOM_SYSTEMS, fleets: zoom >= LABEL_ZOOM_FLEETS, badges: zoom >= LABEL_ZOOM_COLONY_ICONS }
}

function priority({ capital, colonies, owned }: PriorityParams): number {
	if (capital) return PRIORITY_CAPITAL
	if (colonies > 0) return PRIORITY_COLONY
	return owned ? PRIORITY_OUTPOST : PRIORITY_EMPTY
}

function overlaps(a: LabelBox, b: LabelBox): boolean {
	return Math.abs(a.x - b.x) * 2 < a.width + b.width && Math.abs(a.y - b.y) * 2 < a.height + b.height
}

function cull({ boxes }: CullParams): number[] {
	const order = [...boxes].sort((a, b) => a.priority - b.priority || a.id - b.id)
	const placed: LabelBox[] = []
	for (const box of order) {
		if (placed.every((other) => !overlaps(box, other))) placed.push(box)
	}
	return placed.map((box) => box.id)
}

export const MAP_LABELS = { overlaps, LABEL_ZOOM_SYSTEMS, LABEL_ZOOM_FLEETS, LABEL_ZOOM_COLONY_ICONS, PRIORITY_EMPIRE, PRIORITY_CAPITAL, PRIORITY_FLEET, layers, priority, cull }
