import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment, uiSettlementMarkers } from "@/ui/components/tokens"
import { PAPER } from "@/ui/genesis/renderer/paper"
import { SETTLEMENT_ARCHITECTURE } from "@/ui/genesis/renderer/settlement-icons/architecture"
import { PLAIN_ICONS } from "@/ui/genesis/renderer/settlement-icons/plain"
import { SITE_ICONS } from "@/ui/genesis/renderer/settlement-icons/sites"
import type {
	ApplySettlementIconsParams,
	CoverParams,
	DrawParams,
	FitParams,
	PlaceLayerParams,
	SettlementIconLayer,
	SettlementTextureParams,
} from "@/ui/genesis/renderer/settlement-icons/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type { SettlementLook } from "@/ui/genesis/shared/settlement-styles/types"

const style = uiParchment.settlement
const UNITS = 100
/** Size of an icon in the units of the paper noise. */
const PAPER_SPAN = 0.6
const PEN_SEED = 23

const PLAIN_LOOK: SettlementLook = { style: "gabled", walled: false }

/** Light falls from the upper left, as on the trees and mountains. */
const ROOF_SHADE: Shading = {
	tone: 0.42,
	from: [0.85, 1],
	to: [0.3, 0.1],
	lines: null,
}

const textures = new Map<string, THREE.CanvasTexture>()

function place({ context, layer }: PlaceLayerParams): void {
	const { width: size } = context.canvas
	const scale = (size / UNITS) * layer.scale
	const middle = size / 2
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

/** Clears what is behind a shape, then fills it: ink solidly, paper so thinly that the map shows. */
function cover({ color, ...params }: CoverParams): void {
	const { context } = params
	context.globalCompositeOperation = "destination-out"
	PEN.fill(params)
	context.globalCompositeOperation = "source-over"
	context.fillStyle = color
	context.globalAlpha = color === style.ink ? 1 : style.cover
	PEN.fill(params)
	context.globalAlpha = 1
}

function layersOf(icon: DrawParams["icon"]): SettlementIconLayer[] {
	const { kind, style, walled, sacred } = icon
	const mark = { parts: SITE_ICONS.sacred, scale: 1, lift: 0 }
	const layers =
		kind === "town" || kind === "capital"
			? SETTLEMENT_ARCHITECTURE.layers({ kind, style, walled })
			: kind === "small_town"
				? SETTLEMENT_ARCHITECTURE.layers({ kind: "town", style, walled: false })
				: [{ parts: SITE_ICONS.drawings[kind], scale: 1, lift: 0 }]
	return sacred ? [mark, ...layers] : layers
}

function draw({ icon, size }: DrawParams): HTMLCanvasElement {
	const context = tile(size)
	const layers = layersOf(icon)
	const roll = penRoll()
	context.strokeStyle = style.ink
	const pen = Math.min(
		style.thickest,
		Math.max(style.lineWidth, (style.thinnestPx * UNITS) / size),
	)
	for (const layer of layers) {
		place({ context, layer })
		const width = pen / layer.scale
		for (const { path, fill, shading } of layer.parts) {
			const params = { context, roll, width, shake: style.shake, path }
			if (fill !== "none") {
				cover({ ...params, color: fill === "door" ? style.ink : style[fill] })
			}
			const tone = shading ?? (fill === "roof" ? ROOF_SHADE : null)
			if (tone) PEN.shade({ ...params, shading: tone, ink: style.ink })
			PEN.stroke(fill === "none" ? { ...params, width: width * 0.7 } : params)
		}
	}
	return context.canvas
}

function plain(icon: DrawParams["icon"]): THREE.CanvasTexture {
	const context = tile(uiSettlementMarkers.tilePx)
	PLAIN_ICONS.draw({ context, icon })
	const drawn = new THREE.CanvasTexture(context.canvas)
	drawn.minFilter = THREE.LinearFilter
	return drawn
}

function penned(icon: DrawParams["icon"]): THREE.CanvasTexture {
	const levels = style.sizesPx.map((size) => draw({ icon, size }))
	const drawn = new THREE.CanvasTexture(levels[0])
	drawn.mipmaps = levels
	drawn.generateMipmaps = false
	drawn.minFilter = THREE.LinearMipmapNearestFilter
	drawn.colorSpace = THREE.SRGBColorSpace
	return drawn
}

function texture({
	icon,
	parchment,
}: SettlementTextureParams): THREE.CanvasTexture {
	const { kind, walled, sacred } = icon
	const styled =
		parchment &&
		(kind === "town" || kind === "capital" || kind === "small_town")
	const id = [parchment, kind, walled, sacred, styled && icon.style].join(":")
	const known = textures.get(id)
	if (known) return known
	const drawn = parchment ? penned(icon) : plain(icon)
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
		marker.userData.iconScale = style.scale[kind]
		markerMaterial(marker).map = texture({
			icon: { ...(looks[index] ?? PLAIN_LOOK), kind, sacred: false },
			parchment: true,
		})
		addPaper(markerMaterial(marker))
		if (marker instanceof THREE.Mesh) {
			const size = 2 * marker.userData.baseRadius
			marker.geometry.dispose()
			marker.geometry = new THREE.PlaneGeometry(size, size)
		}
	}
}

/** Lays the grain and stains of the map's paper over the icon. */
function addPaper(material: THREE.Material): void {
	material.onBeforeCompile = (shader) => {
		shader.fragmentShader = shader.fragmentShader
			.replace("void main() {", `${PAPER.textureFunctions}\nvoid main() {`)
			.replace(
				"#include <map_fragment>",
				`diffuseColor *= texture2D(map, vMapUv, -0.5);
	diffuseColor.rgb *= paperTexture(vec3(vMapUv * ${PAPER_SPAN.toFixed(2)}, 1.0));`,
			)
	}
	material.customProgramCacheKey = () => "settlement-paper"
}

/** How much a drawing grows at this zoom, against the whole-world view. */
function growth(magnification: number): number {
	const { from, to, most } = style.growth
	return 1 + (most - 1) * THREE.MathUtils.smoothstep(magnification, from, to)
}

/** Size of an icon at this zoom, against the plain dot. */
function fit({ marker, magnification }: FitParams): number {
	const base: number | undefined = marker.userData.iconScale
	return base ? base * growth(magnification) : 1
}

export const SETTLEMENT_ICONS = { addPaper, apply, fit, growth, texture }
