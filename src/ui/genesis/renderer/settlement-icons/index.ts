import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { PLAIN_ICONS } from "@/ui/genesis/renderer/settlement-icons/plain"
import type {
	DrawIconParams,
	SettlementIconPart,
	SettlementTextureParams,
} from "@/ui/genesis/renderer/settlement-icons/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type { LocationIconKind } from "@/ui/genesis/shared/location-display/types"

const style = uiParchment.settlement
const UNITS = 100
const PEN_SEED = 23

// Light comes from the left, as on the terrain icons.
const SIDE: Shading = {
	tone: 0.55,
	from: [1, 0.5],
	to: [0.2, 0.5],
	lines: null,
}

// Drawn back to front. Everything stays inside the circle that the map marker cuts from the tile.
const ICONS: Record<LocationIconKind, SettlementIconPart[]> = {
	town: [
		{ path: "M42 78 L42 40 L60 40 L60 78 Z", fill: "paper", shading: SIDE },
		{ path: "M39 41 L51 9 L63 41 Z", fill: "roof" },
		{ path: "M14 78 L14 60 L42 60 L42 78 Z", fill: "paper", shading: SIDE },
		{ path: "M9 61 L18 45 L38 45 L47 61 Z", fill: "roof" },
		{ path: "M56 80 L56 63 L86 63 L86 80 Z", fill: "paper", shading: SIDE },
		{ path: "M51 64 L61 49 L81 49 L91 64 Z", fill: "roof" },
	],
	capital: [
		{ path: "M38 62 L38 30 L62 30 L62 62 Z", fill: "paper", shading: SIDE },
		{ path: "M34 31 L50 5 L66 31 Z", fill: "roof" },
		{
			path: "M24 82 L24 56 L32 56 L32 61 L40 61 L40 56 L60 56 L60 61 L68 61 L68 56 L76 56 L76 82 Z",
			fill: "paper",
			shading: SIDE,
		},
		{ path: "M43 82 L43 72 Q50 63 57 72 L57 82 Z", fill: "roof" },
		{ path: "M10 82 L10 46 L28 46 L28 82 Z", fill: "paper", shading: SIDE },
		{ path: "M7 47 L19 25 L31 47 Z", fill: "roof" },
		{ path: "M72 82 L72 46 L90 46 L90 82 Z", fill: "paper", shading: SIDE },
		{ path: "M69 47 L81 25 L93 47 Z", fill: "roof" },
	],
	castle: [
		{
			path: "M36 66 L36 28 L42 28 L42 34 L47 34 L47 28 L53 28 L53 34 L58 34 L58 28 L64 28 L64 66 Z",
			fill: "paper",
			shading: SIDE,
		},
		{ path: "M50 28 L50 8 L67 13 L50 19 Z", fill: "roof" },
		{
			path: "M16 80 L16 57 L24 57 L24 63 L32 63 L32 57 L42 57 L42 63 L58 63 L58 57 L68 57 L68 63 L76 63 L76 57 L84 57 L84 80 Z",
			fill: "paper",
			shading: SIDE,
		},
		{ path: "M43 80 L43 72 Q50 63 57 72 L57 80 Z", fill: "roof" },
	],
	fort: [
		{ path: "M36 54 L36 38 L64 38 L64 54 Z", fill: "paper", shading: SIDE },
		{ path: "M50 38 L50 11 L69 17 L50 24 Z", fill: "roof" },
		{ path: "M10 76 L25 52 L75 52 L90 76 Z", fill: "paper", shading: SIDE },
		{ path: "M42 76 L44 62 L56 62 L58 76 Z", fill: "roof" },
	],
	hold: [
		{ path: "M24 62 L34 26 L66 26 L76 62 Z", fill: "roof" },
		{
			path: "M13 81 L13 61 L19 51 L25 61 L31 51 L37 61 L43 51 L50 61 L57 51 L63 61 L69 51 L75 61 L81 51 L87 61 L87 81 Z",
			fill: "paper",
			shading: SIDE,
		},
	],
	temple: [
		{ path: "M20 36 L80 36 L80 74 L20 74 Z", fill: "paper", shading: SIDE },
		{ path: "M27 42 L35 42 L35 74 L27 74 Z", fill: "roof" },
		{ path: "M46 42 L54 42 L54 74 L46 74 Z", fill: "roof" },
		{ path: "M65 42 L73 42 L73 74 L65 74 Z", fill: "roof" },
		{ path: "M13 37 L50 11 L87 37 Z", fill: "roof" },
		{ path: "M13 73 L87 73 L87 82 L13 82 Z", fill: "paper" },
	],
	monastery: [
		{ path: "M32 64 L32 44 L68 44 L68 64 Z", fill: "paper", shading: SIDE },
		{ path: "M30 45 Q30 24 50 9 Q70 24 70 45 Z", fill: "roof" },
		{ path: "M13 81 L13 61 L87 61 L87 81 Z", fill: "paper", shading: SIDE },
		{ path: "M43 81 L43 73 Q50 64 57 73 L57 81 Z", fill: "roof" },
	],
	shrine: [
		{ path: "M26 82 L26 38 L38 38 L38 82 Z", fill: "paper", shading: SIDE },
		{ path: "M62 82 L62 38 L74 38 L74 82 Z", fill: "paper", shading: SIDE },
		{ path: "M12 26 L88 26 L82 40 L18 40 Z", fill: "roof" },
	],
	small_town: [
		{ path: "M20 74 L20 49 L49 49 L49 74 Z", fill: "paper", shading: SIDE },
		{ path: "M12 51 L25 29 L44 29 L57 51 Z", fill: "roof" },
		{ path: "M53 81 L53 60 L83 60 L83 81 Z", fill: "paper", shading: SIDE },
		{ path: "M46 62 L57 43 L78 43 L90 62 Z", fill: "roof" },
	],
	village: [
		{ path: "M26 80 L26 50 L74 50 L74 80 Z", fill: "paper", shading: SIDE },
		{ path: "M12 53 L50 14 L88 53 Z", fill: "roof" },
	],
	// Piled stones, which suit any ground.
	wild: [
		{
			path: "M36 46 Q38 26 50 25 Q63 27 64 46 Z",
			fill: "paper",
			shading: SIDE,
		},
		{
			path: "M16 78 Q16 48 34 46 Q52 48 52 78 Z",
			fill: "paper",
			shading: SIDE,
		},
		{
			path: "M48 78 Q48 50 66 48 Q84 50 84 78 Z",
			fill: "paper",
			shading: SIDE,
		},
	],
}

const WALLS: SettlementIconPart = {
	path: "M13 82 L13 67 L21 67 L21 72 L29 72 L29 67 L37 67 L37 72 L45 72 L45 67 L55 67 L55 72 L63 72 L63 67 L71 67 L71 72 L79 72 L79 67 L87 67 L87 82 Z",
	fill: "paper",
	shading: SIDE,
}

// A sun disc on a pole, over the roofs.
const SACRED: SettlementIconPart[] = [
	{ path: "M70 56 L70 26 L74 26 L74 56 Z", fill: "paper" },
	{ path: "M63 19 A9 9 0 1 1 81 19 A9 9 0 1 1 63 19 Z", fill: "paper" },
]

function draw({ context, icon }: DrawIconParams): void {
	const parts = [
		...(icon.sacred ? SACRED : []),
		...ICONS[icon.kind],
		...(icon.walled && icon.kind === "town" ? [WALLS] : []),
	]
	context.scale(style.tilePx / UNITS, style.tilePx / UNITS)
	context.lineCap = "round"
	context.lineJoin = "round"
	context.strokeStyle = uiParchment.tint
	context.lineWidth = style.haloWidth
	for (const { path } of parts) context.stroke(new Path2D(path))
	let salt = 0
	const roll = () => HASH.unit({ seed: PEN_SEED, channel: 0, salt: salt++ })
	context.strokeStyle = style.ink
	for (const { path, fill, shading } of parts) {
		const params = { context, roll, width: style.lineWidth, path }
		context.fillStyle = fill === "roof" ? style.roof : uiParchment.tint
		PEN.fill(params)
		if (shading) PEN.shade({ ...params, shading, ink: style.ink })
		PEN.stroke(params)
	}
}

const textures = new Map<string, THREE.CanvasTexture>()

function texture({
	icon,
	parchment,
}: SettlementTextureParams): THREE.CanvasTexture {
	const key = [icon.kind, icon.walled, icon.sacred, parchment].join(":")
	const known = textures.get(key)
	if (known) return known
	const canvas = document.createElement("canvas")
	canvas.width = style.tilePx
	canvas.height = style.tilePx
	const context = canvas.getContext("2d")!
	if (parchment) draw({ context, icon })
	else PLAIN_ICONS.draw({ context, icon })
	const drawn = new THREE.CanvasTexture(canvas)
	if (parchment) drawn.colorSpace = THREE.SRGBColorSpace
	else {
		drawn.minFilter = THREE.LinearFilter
		drawn.magFilter = THREE.LinearFilter
	}
	textures.set(key, drawn)
	return drawn
}

// Swaps the plain dots of a settlement overlay for pen drawings of towns and castles.
function apply(group: THREE.Group): void {
	for (const marker of group.children) {
		const kind = marker.userData.isCapital ? "capital" : "town"
		const { material } = marker as THREE.Mesh<
			THREE.CircleGeometry,
			THREE.MeshBasicMaterial
		>
		material.map = texture({
			icon: { kind, walled: false, sacred: false },
			parchment: true,
		})
		marker.userData.iconScale = style.scale[kind]
	}
}

export const SETTLEMENT_ICONS = { apply, texture }
