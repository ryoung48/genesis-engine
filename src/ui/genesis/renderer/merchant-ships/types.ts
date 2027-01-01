import type * as THREE from "three"
import type { PlaceShipsParams } from "@/ui/genesis/renderer/merchant-ships/placement/types"
import type { ClearingUniforms } from "@/ui/genesis/renderer/town-clearings/types"

export interface CreateShipsParams extends PlaceShipsParams {
	renderer: THREE.WebGLRenderer
	clearings: ClearingUniforms
}
