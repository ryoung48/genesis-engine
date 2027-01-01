import type * as THREE from "three"
import type {
	Place,
	PlacedSprawl,
	SprawlView,
} from "@/ui/genesis/renderer/settlement-sprawl/types"

export interface SprawlMaterialParams {
	view: SprawlView
	houseSize: number
}

export interface SprawlMeshParams extends SprawlMaterialParams {
	sprawl: PlacedSprawl
	material: THREE.ShaderMaterial
}

/** What the shader draws on a mark: a house drawing by its number, or one of `LOOKS` by minus its place from 1. */
export type Look =
	| "street"
	| "road"
	| "planks"
	| "band"
	| "face"
	| "arches"
	| "stakes"
	| "water"
	| "deck"

/** One flat piece of a way, in house widths. */
export interface WayPart {
	look: Look
	/** Thickness seen from above. */
	width: number
	/** Height of its foot over the ground. */
	base: number
	/** Height of an upright piece; a level one has none. */
	height: number
	/** Battlements on an upright piece, as their height; on a road, the distance already come along it. */
	teeth: number
	/** Which edge of the thickness an upright piece stands on: 1 for the one nearer the viewer. On a road, 1 marks a busy one. */
	side: 1 | -1
}

/** A piece or a house ready for the shader. */
export interface Mark {
	from: Place
	to: Place
	look: number
	width: number
	base: number
	height: number
	teeth: number
	side: number
	outlying: boolean
	/** Marks are drawn from the lowest layer up, and within one from the top of the view down. */
	layer: number
	/** How far in front of its own foot a mark counts, so that towers stand before the wall they are part of. */
	nearer: number
}
