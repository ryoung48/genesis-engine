import type * as THREE from "three"
import type { HeraldryArms } from "@/ui/genesis/renderer/heraldry-overlay/drawing/types"
import type { HeraldryShape } from "@/ui/heraldry/shield/types"

export interface CreateHeraldryOverlayParams {
	requestRender: () => void
}

export interface HeraldryOverlayUpdate {
	groups: (THREE.Group | null)[]
	names: readonly string[]
	colors: Float32Array | null
	shape: HeraldryShape
	showHeraldry: boolean
	showNames: boolean
	showScript: boolean
	parchment: boolean
}

export interface NationArms extends HeraldryArms {
	key: string
}

export interface HeraldryPlacement {
	update: HeraldryOverlayUpdate
	arms: readonly NationArms[]
}
