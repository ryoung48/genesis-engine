import type * as THREE from "three"
import type {
	PlaceShipsParams,
	Ship,
} from "@/ui/genesis/renderer/merchant-ships/placement/types"
import type { Era } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import type { ClearingUniforms } from "@/ui/genesis/renderer/town-clearings/types"

export interface CreateShipsParams extends PlaceShipsParams {
	renderer: THREE.WebGLRenderer
	clearings: ClearingUniforms
	/** The world's tech level, which decides what sails. */
	techLevel: number
}

export interface ShipGeometryParams {
	ships: readonly Ship[]
	era: Era
}
