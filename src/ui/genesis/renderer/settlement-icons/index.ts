import * as THREE from "three"
import { uiSettlementMarkers } from "@/ui/components/tokens"
import { PLAIN_ICONS } from "@/ui/genesis/renderer/settlement-icons/plain"
import type { LocationMark } from "@/ui/genesis/renderer/settlement-icons/types"

const textures = new Map<string, THREE.CanvasTexture>()

// The printed marks of the plain map. SETTLEMENT_RINGS sketches the same ones on parchment.
function texture(icon: LocationMark): THREE.CanvasTexture {
	const id = `${icon.kind}:${icon.walled}:${icon.sacred}`
	const known = textures.get(id)
	if (known) return known
	const canvas = document.createElement("canvas")
	canvas.width = uiSettlementMarkers.tilePx
	canvas.height = uiSettlementMarkers.tilePx
	PLAIN_ICONS.draw({ context: canvas.getContext("2d")!, icon })
	const drawn = new THREE.CanvasTexture(canvas)
	drawn.minFilter = THREE.LinearFilter
	drawn.colorSpace = THREE.SRGBColorSpace
	textures.set(id, drawn)
	return drawn
}

export const SETTLEMENT_ICONS = { texture }
