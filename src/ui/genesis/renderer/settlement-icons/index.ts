import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { PAPER } from "@/ui/genesis/renderer/paper"
import { SETTLEMENT_ARCHITECTURE } from "@/ui/genesis/renderer/settlement-icons/architecture"
import type { Parts } from "@/ui/genesis/renderer/settlement-icons/architecture/types"
import { ERA_MARKS } from "@/ui/genesis/renderer/settlement-icons/eras"
import type {
	ApplySettlementIconsParams,
	DrawIconParams,
	IconLook,
	Layer,
	RankParams,
	ScarIconsParams,
	TownRank,
} from "@/ui/genesis/renderer/settlement-icons/types"
import { ERA_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"

const style = uiParchment.settlement
const UNITS = 100
/** Height in the drawing of the circle that marks the spot, from the top. */
const FOOT = 84
/** How far above the spot the middle of the drawing sits, as a share of its width. */
const RISE = (FOOT - UNITS / 2) / UNITS
/** Size of a mark in the units of the paper noise. */
const PAPER_SPAN = 0.6
const PEN_SEED = 23
const FILLS = {
	paper: style.paper,
	roof: uiParchment.sprawl.roof,
	door: style.ink,
}

/** Walls and roofs of each rank, standing on the ground line at 78, from back to front. */
const BUILDINGS: Record<TownRank, readonly string[]> = {
	town: ["M26 78L26 46L36 24L46 46L46 78Z", "M44 78L44 56L60 42L76 56L76 78Z"],
	city: [
		"M39 72L39 36L50 10L61 36L61 72Z",
		"M12 78L12 52L23 32L34 52L34 78Z",
		"M66 78L66 52L77 32L88 52L88 78Z",
		"M31 78L31 60L50 46L69 60L69 78Z",
	],
	capital: [
		"M39 72L39 32L50 8L61 32L61 72Z",
		"M8 78L8 46L19 24L30 46L30 78Z",
		"M70 78L70 46L81 24L92 46L92 78Z",
		"M27 78L27 58L50 42L73 58L73 78Z",
	],
}
const DETAILS: Record<TownRank, string> = {
	town: "M26 46L46 46M36 60L36 68M60 66L60 78M36 24L36 16",
	city: "M39 36L61 36M12 52L34 52M66 52L88 52M50 66L50 78M23 60L23 68M77 60L77 68",
	capital:
		"M39 32L61 32M8 46L30 46M70 46L92 46M50 64L50 78M19 56L19 66M81 56L81 66M50 8L50 2L64 4L50 7",
}
/** A low wall with a tower at each end, in front of the buildings, its gate behind the circle. */
const WALL =
	"M6 80L6 56L18 56L18 66L26 66L26 62L32 62L32 66L40 66L40 62L46 62L46 66L54 66L54 62L60 62L60 66L68 66L68 62L74 62L74 66L82 66L82 56L94 56L94 80Z"
/** Thin smoke trailing up from a place that was lately attacked. */
const SMOKE =
	"M66 62C60 50 74 45 68 34C63 23 74 10 95 7C81 13 73 20 76 29C83 41 69 47 73 55C76 59 72 61 70 63Z"
const SMOKE_CURLS = "M76 55C85 48 79 40 88 34M63 44C56 37 64 30 59 22"
const CIRCLE = "M50 76a8 8 0 1 1 -0.1 0Z"

/** Size of a style's mark where an era's buildings rise behind it. */
const BEFORE = 0.74

const STONE_WALL: Parts = [{ path: WALL, fill: "paper" }]

/** The pieces of a mark from back to front; a wall pushes its buildings back and makes them smaller. */
function layersOf({ era, ...look }: IconLook): Layer[] {
	const replaced = ERA_MARKS.replaced[era]
	if (replaced) {
		const parts = replaced[look.rank]
		if (!look.walled) return [{ parts, scale: 1, lift: 0 }]
		return [
			{ parts, scale: 0.84, lift: 8 },
			{ parts: STONE_WALL, scale: 1, lift: 0 },
		]
	}
	const own = styleLayers(look)
	const behind = ERA_MARKS.behind[era]
	if (!behind) return own
	return [
		{ parts: behind[look.rank], scale: 1, lift: 0 },
		...own.map((layer) => ({ ...layer, scale: layer.scale * BEFORE })),
	]
}

function styleLayers({
	style: look,
	rank,
	walled,
}: Omit<IconLook, "era">): Layer[] {
	if (look === "gabled") {
		const parts: Parts = [
			...BUILDINGS[rank].map((path) => ({ path, fill: "paper" }) as const),
			{ path: DETAILS[rank], fill: "none" },
		]
		return [
			{ parts, scale: 1, lift: 0 },
			...(walled ? [{ parts: STONE_WALL, scale: 1, lift: 0 }] : []),
		]
	}
	const { town, capital, wall } = SETTLEMENT_ARCHITECTURE.architecture[look]
	const parts = rank === "capital" ? capital : town
	if (!walled) return [{ parts, scale: 1, lift: 0 }]
	return [
		{ parts, scale: 0.84, lift: 8 },
		{ parts: wall ?? STONE_WALL, scale: 1, lift: 0 },
	]
}

const textures = new Map<string, THREE.CanvasTexture>()

function draw({ size, ...look }: DrawIconParams): HTMLCanvasElement {
	const canvas = document.createElement("canvas")
	canvas.width = size
	canvas.height = size
	const context = canvas.getContext("2d")!
	context.scale(size / UNITS, size / UNITS)
	context.lineCap = "round"
	context.lineJoin = "round"
	context.strokeStyle = style.ink
	let salt = 0
	const roll = () =>
		HASH.unit({ seed: PEN_SEED, channel: look.variant, salt: salt++ })
	const width = Math.max(style.lineWidth, (style.thinnestPx * UNITS) / size)
	const pen = { context, roll, width, shake: style.shake }
	const towers = size >= style.towersFromPx
	if (towers) {
		for (const { parts, scale, lift } of layersOf(look)) {
			context.save()
			context.translate(UNITS / 2, FOOT - lift)
			context.scale(scale, scale)
			context.translate(-UNITS / 2, -FOOT)
			for (const { path, fill } of parts) {
				if (fill !== "none") {
					context.fillStyle = FILLS[fill]
					context.fill(new Path2D(path))
				}
				const detail = fill === "none" ? 0.8 : 1
				PEN.stroke({ ...pen, width: (width * detail) / scale, path })
			}
			context.restore()
		}
	}
	// Without towers the circle is the whole mark, and fills the drawing around the spot.
	if (!towers) {
		context.translate(UNITS / 2, FOOT)
		context.scale(1.9, 1.9)
		context.translate(-UNITS / 2, -FOOT)
	}
	context.fillStyle = style.paper
	context.fill(new Path2D(CIRCLE))
	PEN.stroke({ ...pen, path: CIRCLE })
	if (look.rank === "capital") {
		context.fillStyle = style.ink
		PEN.fill({ ...pen, path: "M50 80.5a3.5 3.5 0 1 1 -0.1 0Z" })
	}
	if (look.smoking) {
		context.setTransform(size / UNITS, 0, 0, size / UNITS, 0, 0)
		context.fillStyle = style.paper
		context.fill(new Path2D(SMOKE))
		PEN.stroke({ ...pen, width: width * 0.6, path: SMOKE })
		PEN.stroke({ ...pen, width: width * 0.45, path: SMOKE_CURLS })
	}
	return canvas
}

function texture(look: IconLook): THREE.CanvasTexture {
	const id = `${look.style}:${look.rank}:${look.walled}:${look.variant}:${look.era}:${look.smoking}`
	const known = textures.get(id)
	if (known) return known
	const levels = style.sizesPx.map((size) => draw({ ...look, size }))
	const drawn = new THREE.CanvasTexture(levels[0])
	drawn.mipmaps = levels
	drawn.generateMipmaps = false
	drawn.minFilter = THREE.LinearMipmapNearestFilter
	drawn.colorSpace = THREE.SRGBColorSpace
	textures.set(id, drawn)
	return drawn
}

/** Lays the grain and stains of the map's paper over the mark. */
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

function rankOf({ isCapital, population }: RankParams): TownRank {
	if (isCapital) return "capital"
	return population >= style.cityFrom ? "city" : "town"
}

/** Swaps the printed dots of a settlement overlay for towns and cities drawn in ink. */
function apply({ group, techLevel, styles }: ApplySettlementIconsParams): void {
	const era = ERA_GLYPHS.of({ techLevel })
	for (const marker of group.children) {
		const { material } = marker as THREE.Mesh<
			THREE.CircleGeometry,
			THREE.MeshBasicMaterial
		>
		const index: number = marker.userData.province ?? marker.userData.settlement
		const population: number = marker.userData.settlementPop ?? 0
		const rank = rankOf({
			isCapital: Boolean(marker.userData.isCapital),
			population,
		})
		const walled = SPRAWL_LAYOUT.isWalled({
			isCapital: rank === "capital",
			population,
			techLevel,
		})
		const look = styles[index] ?? "gabled"
		marker.userData.style = look
		marker.userData.walled = walled
		marker.userData.iconScale = style.scale[rank]
		marker.userData.iconRise = RISE
		marker.userData.sprawlRadius = SPRAWL_LAYOUT.radius({ population })
		const drawnAs: IconLook = {
			style: look,
			rank,
			walled,
			variant: index % style.variants,
			era,
			smoking: false,
		}
		marker.userData.iconLook = drawnAs
		material.map = texture(drawnAs)
		addPaper(material)
		if (marker instanceof THREE.Mesh) {
			const size = 2 * marker.userData.baseRadius
			marker.geometry.dispose()
			marker.geometry = new THREE.PlaneGeometry(size, size).translate(
				0,
				RISE * size,
				0,
			)
		} else if (marker instanceof THREE.Sprite) {
			marker.center.set(0.5, 0.5 - RISE)
		}
	}
}

/** Puts smoke over the marks of places that are still burning. */
function scar({ group, damage }: ScarIconsParams): void {
	for (const marker of group.children) {
		const { iconLook, province } = marker.userData
		if (!iconLook) continue
		const { material } = marker as THREE.Sprite
		const map = texture({
			...iconLook,
			smoking: damage.get(province)?.stage === "burning",
		})
		if (material.map === map) continue
		material.map = map
		material.needsUpdate = true
	}
}

export const SETTLEMENT_ICONS = { apply, scar }
