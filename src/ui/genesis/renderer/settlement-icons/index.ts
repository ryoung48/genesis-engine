import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { SETTLEMENT_ARCHITECTURE } from "@/ui/genesis/renderer/settlement-icons/architecture"
import type {
	ApplySettlementIconsParams,
	PlaceLayerParams,
	SettlementIconKey,
} from "@/ui/genesis/renderer/settlement-icons/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type { SettlementLook } from "@/ui/genesis/shared/settlement-styles/types"

const style = uiParchment.settlement
const UNITS = 100
const PEN_SEED = 23

const PLAIN_LOOK: SettlementLook = { style: "gabled", walled: false }

const textures = new Map<string, THREE.CanvasTexture>()

function place({ context, layer }: PlaceLayerParams): void {
	const scale = (style.tilePx / UNITS) * layer.scale
	const middle = style.tilePx / 2
	context.setTransform(
		scale,
		0,
		0,
		scale,
		middle - scale * (UNITS / 2),
		middle - scale * (UNITS / 2 + layer.lift),
	)
}

function draw(key: SettlementIconKey): THREE.CanvasTexture {
	const canvas = document.createElement("canvas")
	canvas.width = style.tilePx
	canvas.height = style.tilePx
	const context = canvas.getContext("2d")!
	context.lineCap = "round"
	context.lineJoin = "round"
	const layers = SETTLEMENT_ARCHITECTURE.layers(key)
	context.strokeStyle = uiParchment.tint
	for (const layer of layers) {
		place({ context, layer })
		context.lineWidth = style.haloWidth / layer.scale
		for (const { path } of layer.parts) context.stroke(new Path2D(path))
	}
	let salt = 0
	const roll = () => HASH.unit({ seed: PEN_SEED, channel: 0, salt: salt++ })
	const fills = {
		paper: uiParchment.tint,
		roof: style.roofs[key.style],
		door: style.door,
	}
	context.strokeStyle = style.ink
	for (const layer of layers) {
		place({ context, layer })
		const width = style.lineWidth / layer.scale
		for (const { path, fill, shading } of layer.parts) {
			const params = { context, roll, width, path }
			if (fill !== "none") {
				context.fillStyle = fills[fill]
				PEN.fill(params)
			}
			if (shading) PEN.shade({ ...params, shading, ink: style.ink })
			PEN.stroke(fill === "none" ? { ...params, width: width * 0.7 } : params)
		}
	}
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	return texture
}

function texture(key: SettlementIconKey): THREE.CanvasTexture {
	const id = `${key.style}:${key.kind}:${key.walled}`
	const known = textures.get(id)
	if (known) return known
	const drawn = draw(key)
	textures.set(id, drawn)
	return drawn
}

/** Swaps the plain dots of a settlement overlay for pen drawings in each place's own building style. */
function apply({ group, looks }: ApplySettlementIconsParams): void {
	for (const marker of group.children) {
		const kind = marker.userData.isCapital ? "capital" : "town"
		const index = marker.userData.province ?? marker.userData.settlement
		const { material } = marker as THREE.Mesh<
			THREE.CircleGeometry,
			THREE.MeshBasicMaterial
		>
		material.map = texture({ ...(looks[index] ?? PLAIN_LOOK), kind })
		marker.userData.iconScale = style.scale[kind]
	}
}

export const SETTLEMENT_ICONS = { apply }
