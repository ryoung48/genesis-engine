import type * as THREE from "three"

export interface SigilOverlayUpdate {
	groups: (THREE.Group | null)[]
	names: readonly string[]
	families: readonly (string | null)[]
	visible: boolean
}

export interface SigilTextureParams {
	religion: string
	family: string | null
}
