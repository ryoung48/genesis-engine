import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import type {
	SettlementIconKind,
	SettlementIconPart,
} from "@/ui/genesis/renderer/settlement-icons/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"

const style = uiParchment.settlement
const UNITS = 100
const PEN_SEED = 23

/** Light comes from the left, as on the terrain icons. */
const SIDE: Shading = {
	tone: 0.55,
	from: [1, 0.5],
	to: [0.2, 0.5],
	lines: null,
}

/** Drawn back to front. Everything stays inside the circle that the map marker cuts from the tile. */
const ICONS: Record<SettlementIconKind, SettlementIconPart[]> = {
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
}

const textures = new Map<SettlementIconKind, THREE.CanvasTexture>()

function draw(kind: SettlementIconKind): THREE.CanvasTexture {
	const canvas = document.createElement("canvas")
	canvas.width = style.tilePx
	canvas.height = style.tilePx
	const context = canvas.getContext("2d")!
	context.scale(style.tilePx / UNITS, style.tilePx / UNITS)
	context.lineCap = "round"
	context.lineJoin = "round"
	context.strokeStyle = uiParchment.tint
	context.lineWidth = style.haloWidth
	for (const { path } of ICONS[kind]) context.stroke(new Path2D(path))
	let salt = 0
	const roll = () => HASH.unit({ seed: PEN_SEED, channel: 0, salt: salt++ })
	context.strokeStyle = style.ink
	for (const { path, fill, shading } of ICONS[kind]) {
		const params = { context, roll, width: style.lineWidth, path }
		context.fillStyle = fill === "roof" ? style.roof : uiParchment.tint
		PEN.fill(params)
		if (shading) PEN.shade({ ...params, shading, ink: style.ink })
		PEN.stroke(params)
	}
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	return texture
}

function texture(kind: SettlementIconKind): THREE.CanvasTexture {
	const known = textures.get(kind)
	if (known) return known
	const drawn = draw(kind)
	textures.set(kind, drawn)
	return drawn
}

/** Swaps the plain dots of a settlement overlay for pen drawings of towns and castles. */
function apply(group: THREE.Group): void {
	for (const marker of group.children) {
		const kind = marker.userData.isCapital ? "capital" : "town"
		const { material } = marker as THREE.Mesh<
			THREE.CircleGeometry,
			THREE.MeshBasicMaterial
		>
		material.map = texture(kind)
		marker.userData.iconScale = style.scale[kind]
	}
}

export const SETTLEMENT_ICONS = { apply }
