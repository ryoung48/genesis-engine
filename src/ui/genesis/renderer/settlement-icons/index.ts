import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { SETTLEMENT_ARCHITECTURE } from "@/ui/genesis/renderer/settlement-icons/architecture"
import { TOWNS } from "@/ui/genesis/renderer/settlement-icons/towns"
import type { TownParams } from "@/ui/genesis/renderer/settlement-icons/towns/types"
import type {
	ApplySettlementIconsParams,
	FitParams,
	FrontStyle,
	PlaceLayerParams,
	SettlementIconKey,
	TownStyle,
} from "@/ui/genesis/renderer/settlement-icons/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type {
	SettlementLook,
	SettlementStyle,
} from "@/ui/genesis/shared/settlement-styles/types"

const style = uiParchment.settlement
const UNITS = 100
const PEN_SEED = 23

const PLAIN_LOOK: SettlementLook = { style: "gabled", walled: false }

const townStyles = style.towns.palettes

const isTownStyle = (name: SettlementStyle): name is TownStyle =>
	name in townStyles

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

function penRoll(): () => number {
	let salt = 0
	return () => HASH.unit({ seed: PEN_SEED, channel: 0, salt: salt++ })
}

function tile(size: number): CanvasRenderingContext2D {
	const canvas = document.createElement("canvas")
	canvas.width = size
	canvas.height = size
	const context = canvas.getContext("2d")!
	context.lineCap = "round"
	context.lineJoin = "round"
	return context
}

function drawFront(key: SettlementIconKey): HTMLCanvasElement {
	const context = tile(style.tilePx)
	const layers = SETTLEMENT_ARCHITECTURE.layers(key)
	context.strokeStyle = uiParchment.tint
	for (const layer of layers) {
		place({ context, layer })
		context.lineWidth = style.haloWidth / layer.scale
		for (const { path } of layer.parts) context.stroke(new Path2D(path))
	}
	const roll = penRoll()
	const fills = {
		paper: uiParchment.tint,
		roof: style.roofs[key.style as FrontStyle],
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
	return context.canvas
}

function drawTown({ key, detail }: TownParams): HTMLCanvasElement {
	const look = style.towns
	const size = detail === "full" ? look.fullPx : look.simplePx
	const context = tile(size)
	const { reach, ground, groundSize, solids } = TOWNS.plan({ key, detail })
	const scale = size / (2 * reach)
	const [x, y] = ground
	const [across, down] = groundSize
	context.setTransform(
		scale * across * 1.1,
		0,
		0,
		scale * down * 1.15,
		size / 2 + scale * x,
		size / 2 + scale * y,
	)
	const earth = context.createRadialGradient(0, 0, 0, 0, 0, 1)
	earth.addColorStop(0, `${look.earth}cc`)
	earth.addColorStop(0.65, `${look.earth}99`)
	earth.addColorStop(1, `${look.earth}00`)
	context.fillStyle = earth
	context.fillRect(-1, -1, 2, 2)
	context.setTransform(scale, 0, 0, scale, size / 2, size / 2)
	const paints = { ...look, ...townStyles[key.style as TownStyle] }
	const roll = penRoll()
	for (const { faces } of solids)
		for (const { path, fill, line, weight } of faces) {
			const params = { context, roll, width: look.lineWidth * weight, path }
			if (fill) {
				context.fillStyle = paints[fill]
				PEN.fill(params)
			}
			if (line) {
				context.strokeStyle = paints[line]
				PEN.stroke(params)
			}
		}
	return context.canvas
}

function texture({ key, detail }: TownParams): THREE.CanvasTexture {
	const id = `${key.style}:${key.kind}:${key.walled}:${detail}`
	const known = textures.get(id)
	if (known) return known
	const drawn = new THREE.CanvasTexture(
		isTownStyle(key.style) ? drawTown({ key, detail }) : drawFront(key),
	)
	drawn.colorSpace = THREE.SRGBColorSpace
	textures.set(id, drawn)
	return drawn
}

const markerMaterial = (marker: THREE.Object3D) =>
	(marker as THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>).material

/** Swaps the plain dots of a settlement overlay for pen drawings in each place's own building style. */
function apply({ group, looks }: ApplySettlementIconsParams): void {
	for (const marker of group.children) {
		const kind = marker.userData.isCapital ? "capital" : "town"
		const index = marker.userData.province ?? marker.userData.settlement
		const key = { ...(looks[index] ?? PLAIN_LOOK), kind } as const
		marker.userData.iconKey = key
		marker.userData.iconScale = style.scale[kind]
		markerMaterial(marker).map = texture({ key, detail: "simple" })
		if (marker instanceof THREE.Mesh) {
			const size = 2 * marker.userData.baseRadius
			marker.geometry.dispose()
			marker.geometry = new THREE.PlaneGeometry(size, size)
		}
	}
}

/** Sizes an icon for the zoom and, once it is large enough, shows its town in full. Returns its size against the plain dot. */
function fit({ marker, magnification, radius }: FitParams): number {
	const base: number = marker.userData.iconScale ?? 1
	const key: SettlementIconKey | undefined = marker.userData.iconKey
	if (!key) return base
	const { from, to, most } = style.growth
	const scale =
		base *
		(1 + (most - 1) * THREE.MathUtils.smoothstep(magnification, from, to))
	if (isTownStyle(key.style)) {
		const width = 2 * radius * scale
		markerMaterial(marker).map = texture({
			key,
			detail: width >= style.towns.fullFrom ? "full" : "simple",
		})
	}
	return scale
}

export const SETTLEMENT_ICONS = { apply, fit }
