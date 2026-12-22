import type { FleetFrame } from "@/model/history/record/campaign/fleets/types"
import type { RaidFrame } from "@/model/history/record/campaign/raids/types"
import type { ArmyAlly, ArmyFrame } from "@/model/history/record/campaign/types"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { ScreenOverlayFrame } from "@/ui/genesis/renderer/screen-overlay/types"
import type { ArmyOverlayData } from "@/ui/genesis/renderer/types"

export interface ArmySwatch {
	color: string
	// Rebel swatches are black and get an outline to stay visible on the dark badge.
	outlined: boolean
}

export interface SwatchParams {
	nation: number
	rebel: boolean
	data: ArmyOverlayData
}

export interface ArmyBadge {
	swatches: ArmySwatch[]
	// Count of realms beyond the swatches shown, as "+n"; empty when all fit.
	more: string
	count: string
	losses: string
	icon: string
}

export interface ArmyStack {
	position: Vec3
	engaged: boolean
	clash: boolean
	// Icon between the two sides; swords unless a place is besieged or blockaded.
	center: string
	left: ArmyBadge[]
	right: ArmyBadge[]
}

export interface BadgeParams {
	realms: ArmyAlly[]
	count: number
	losses: number
	icon: string
	data: ArmyOverlayData
}

export interface PlaceParams {
	stacks: Map<string, ArmyStack>
	unit: ArmyFrame | FleetFrame | RaidFrame
	// Keeps fights over the same province apart: at sea, ashore or in a raid.
	theatre: string
	center: string
	badge: ArmyBadge
}

export interface IconParams {
	context: CanvasRenderingContext2D
	path: Path2D
	// Centre of the icon on screen.
	x: number
	y: number
	size: number
	color: string
}

export interface PillParams {
	context: CanvasRenderingContext2D
	left: number
	top: number
	width: number
}

export interface BadgeWidthParams {
	context: CanvasRenderingContext2D
	badge: ArmyBadge
}

export interface DrawColumnParams {
	context: CanvasRenderingContext2D
	badges: ArmyBadge[]
	// Screen x the column is anchored to.
	x: number
	y: number
	align: "left" | "right" | "center"
}

export interface DrawStackParams {
	frame: ScreenOverlayFrame
	stack: ArmyStack
	copy: number
}
