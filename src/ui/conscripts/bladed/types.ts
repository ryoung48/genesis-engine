import type { SharedRng } from "@/model/shared/random/rng"
import type { BrushPen, StrokeProfile } from "@/ui/conscripts/pen/types"
import type { GlyphPoint } from "@/ui/conscripts/types"

export type BladeSpine = "upright" | "diagonal" | "bow" | "zig"

export type BladeAttachment =
	| "barbLeft"
	| "barbRight"
	| "crescent"
	| "cross"
	| "fork"
	| "hook"

export interface BladedHand {
	width: number
	lean: number
	spineWeights: number[]
	attachmentWeights: number[]
	pen: BrushPen
}

export interface BladedParams {
	rng: SharedRng
	hand: BladedHand
}

export interface AttachmentParams {
	attachment: BladeAttachment
	at: GlyphPoint
	width: number
}

export interface BladeStrokeParams {
	points: GlyphPoint[]
	profile: StrokeProfile
}

export interface SpineParams {
	spine: BladeSpine
	width: number
}

export interface PointAtParams {
	points: GlyphPoint[]
	fraction: number
}
