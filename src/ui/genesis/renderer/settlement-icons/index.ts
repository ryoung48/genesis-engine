import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment, uiTerrainIcons } from "@/ui/components/tokens"
import { PAPER } from "@/ui/genesis/renderer/paper"
import { SETTLEMENT_ARCHITECTURE } from "@/ui/genesis/renderer/settlement-icons/architecture"
import type {
	Paint,
	Solid,
} from "@/ui/genesis/renderer/settlement-icons/solids/types"
import { TOWNS } from "@/ui/genesis/renderer/settlement-icons/towns"
import type { TownParams } from "@/ui/genesis/renderer/settlement-icons/towns/types"
import type {
	ApplySettlementIconsParams,
	CastShadowsParams,
	CoverParams,
	FitParams,
	PlaceLayerParams,
	SettlementIconKey,
	TownStyle,
} from "@/ui/genesis/renderer/settlement-icons/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type {
	SettlementLook,
	SettlementStyle,
} from "@/ui/genesis/shared/settlement-styles/types"

const style = uiParchment.settlement
const UNITS = 100
/** How far shadows reach sideways, and their depth, against the height of the building. */
const SHADOW_FALL = [0.42, -0.24]
/** Small drawings are shaded lightly and without lines, or they turn dark and muddy. */
const SIMPLE_TONE = 0.55
/** Opacity from which an icon hides terrain icons: more than its shadows, less than its paper. */
const MASK_FROM = 0.45
/** Size of an icon in the units of the paper noise. */
const PAPER_SPAN = 0.6
const PEN_SEED = 23

const PLAIN_LOOK: SettlementLook = { style: "gabled", walled: false }

const TOWN_STYLES: ReadonlySet<SettlementStyle> = new Set<TownStyle>([
	"gabled",
	"mediterranean",
	"domed",
	"pagoda",
])

const PAINTS: Record<Paint, string> = {
	ink: style.ink,
	door: style.ink,
	flag: style.ink,
	road: style.ink,
	wall: style.paper,
	wallShade: style.paper,
	yard: style.paper,
	roof: style.roof,
	roofShade: style.roof,
}

/** Light falls from the upper left, as on the trees and mountains. */
const SHADES: { readonly [paint in Paint]?: Shading } = {
	wall: { tone: 0.24, from: [0.7, 1], to: [0.4, 0.2], lines: null },
	wallShade: {
		tone: 0.5,
		from: [1, 1],
		to: [0.1, 0],
		lines: null,
	},
	roof: { tone: 0.42, from: [0.85, 1], to: [0.3, 0.1], lines: null },
	roofShade: {
		tone: 0.62,
		from: [0.9, 1],
		to: [0.2, 0],
		lines: { slope: 0.42, gap: 2.4 },
	},
}

const isTownStyle = (name: SettlementStyle): name is TownStyle =>
	TOWN_STYLES.has(name)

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

function drawFront(key: SettlementIconKey): HTMLCanvasElement {
	const context = tile(style.tilePx)
	const layers = SETTLEMENT_ARCHITECTURE.layers(key)
	const roll = penRoll()
	context.strokeStyle = style.ink
	for (const layer of layers) {
		place({ context, layer })
		const width = style.lineWidth / layer.scale
		for (const { path, fill, shading } of layer.parts) {
			const params = { context, roll, width, path }
			if (fill !== "none") {
				cover({ ...params, color: fill === "door" ? style.ink : style[fill] })
			}
			const tone = shading ?? (fill === "roof" ? SHADES.roof : null)
			if (tone) PEN.shade({ ...params, shading: tone, ink: style.ink })
			PEN.stroke(fill === "none" ? { ...params, width: width * 0.7 } : params)
		}
	}
	return context.canvas
}

/** Flattens each building's outline onto the ground, away from the light. */
function castShadows({ context, solids }: CastShadowsParams): void {
	const { canvas } = context
	const shade = tile(canvas.width)
	const { a: scale, e: middle } = context.getTransform()
	const [lean, flat] = SHADOW_FALL
	shade.fillStyle = style.ink
	for (const { depth, faces, casts } of solids) {
		if (!casts) continue
		shade.setTransform(
			scale,
			0,
			-lean * scale,
			flat * scale,
			middle + scale * lean * depth,
			middle + scale * (1 - flat) * depth,
		)
		for (const { path, fill } of faces) if (fill) shade.fill(new Path2D(path))
	}
	context.save()
	context.resetTransform()
	context.globalAlpha = style.towns.shadow
	context.drawImage(shade.canvas, 0, 0)
	context.restore()
}

function drawTown({ key, detail }: TownParams): HTMLCanvasElement {
	const look = style.towns
	const size = detail === "full" ? look.fullPx : look.simplePx
	const context = tile(size)
	const { reach, solids } = TOWNS.plan({ key, detail })
	const scale = size / (2 * reach)
	context.setTransform(scale, 0, 0, scale, size / 2, size / 2)
	const lineWidth = look.lineWidth[detail]
	const roll = penRoll()
	const { ink } = style
	const paint = ({ faces }: Solid) => {
		for (const { path, fill, line, weight } of faces) {
			const params = { context, roll, width: lineWidth * weight, path }
			if (fill) {
				cover({ ...params, color: PAINTS[fill] })
				const full = SHADES[fill]
				const shading =
					full && detail === "simple"
						? { ...full, tone: full.tone * SIMPLE_TONE, lines: null }
						: full
				if (shading) {
					context.strokeStyle = ink
					PEN.shade({ ...params, width: look.hatchWidth, shading, ink })
				}
			}
			if (line) {
				context.strokeStyle = PAINTS[line]
				PEN.stroke(params)
			}
		}
	}
	const first = solids.findIndex(({ casts }) => casts)
	solids.slice(0, first).forEach(paint)
	if (detail === "full") castShadows({ context, solids })
	solids.slice(first).forEach(paint)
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
		addPaper(markerMaterial(marker))
		if (marker instanceof THREE.Mesh) {
			const size = 2 * marker.userData.baseRadius
			marker.geometry.dispose()
			marker.geometry = new THREE.PlaneGeometry(size, size)
		}
		addMask(marker)
	}
}

/** Keeps terrain icons from being drawn where the buildings will stand, since their paper is see-through. */
function addMask(marker: THREE.Object3D): void {
	const options = {
		map: markerMaterial(marker).map,
		alphaTest: MASK_FROM,
		colorWrite: false,
		depthWrite: false,
		transparent: true,
		stencilWrite: true,
		stencilRef: 1,
		stencilZPass: THREE.ReplaceStencilOp,
	}
	const mask =
		marker instanceof THREE.Mesh
			? new THREE.Mesh(
					marker.geometry,
					new THREE.MeshBasicMaterial({ ...options, side: THREE.DoubleSide }),
				)
			: new THREE.Sprite(new THREE.SpriteMaterial(options))
	mask.renderOrder = uiTerrainIcons.renderOrder - 1
	mask.raycast = () => undefined
	marker.add(mask)
}

/** Lays the grain and stains of the map's paper over the icon. */
function addPaper(material: THREE.Material): void {
	material.onBeforeCompile = (shader) => {
		shader.fragmentShader = shader.fragmentShader
			.replace("void main() {", `${PAPER.textureFunctions}\nvoid main() {`)
			.replace(
				"#include <map_fragment>",
				`#include <map_fragment>
	diffuseColor.rgb *= paperTexture(vec3(vMapUv * ${PAPER_SPAN.toFixed(2)}, 1.0));`,
			)
	}
	material.customProgramCacheKey = () => "settlement-paper"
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
		const map = texture({
			key,
			detail: width >= style.towns.fullFrom ? "full" : "simple",
		})
		for (const drawn of [marker, ...marker.children])
			markerMaterial(drawn).map = map
	}
	return scale
}

export const SETTLEMENT_ICONS = { apply, fit }
