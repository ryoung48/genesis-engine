import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { PAPER } from "@/ui/genesis/renderer/paper"
import type {
	ApplySettlementRingsParams,
	DrawRingParams,
	LoopParams,
	RingLook,
} from "@/ui/genesis/renderer/settlement-rings/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"

const style = uiParchment.settlement
const UNITS = 100
const MIDDLE = UNITS / 2
const RING_RADIUS = 37
const DOT_RADIUS = 15
/** The pen runs past its starting point, so that the ends of a loop cross. */
const TURNS = 1.2
/** How far the middle of a loop may slip, against its radius. */
const SLIP = 0.2
const STEPS = 36
/** Size of a mark in the units of the paper noise. */
const PAPER_SPAN = 0.6
const PEN_SEED = 23

const textures = new Map<string, THREE.CanvasTexture>()

/** One loose loop of the pen: slightly squashed, and drifting in or out as it goes round. */
function loop({ radius, roll }: LoopParams): string {
	const start = roll() * 2 * Math.PI
	const lean = roll() * Math.PI
	const squash = 0.04 + 0.05 * roll()
	const drift = (roll() < 0.5 ? -1 : 1) * (0.12 + 0.12 * roll())
	const x = MIDDLE + radius * SLIP * (roll() - 0.5)
	const y = MIDDLE + radius * SLIP * (roll() - 0.5)
	const points = Array.from({ length: STEPS + 1 }, (_, k) => {
		const along = k / STEPS
		const angle = start + along * TURNS * 2 * Math.PI
		const reach =
			radius *
			(1 + drift * (along - 0.5) + squash * Math.cos(2 * (angle - lean)))
		return `${x + reach * Math.cos(angle)} ${y + reach * Math.sin(angle)}`
	})
	return `M${points.join(" L")}`
}

function draw({ isCapital, variant, size }: DrawRingParams): HTMLCanvasElement {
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
		HASH.unit({ seed: PEN_SEED, channel: variant, salt: salt++ })
	const width = Math.max(style.lineWidth, (style.thinnestPx * UNITS) / size)
	const pen = { context, roll, width, shake: style.shake }
	const ring = { radius: RING_RADIUS, roll }

	const disc = new Path2D()
	disc.arc(MIDDLE, MIDDLE, RING_RADIUS, 0, 2 * Math.PI)
	context.fillStyle = style.paper
	context.globalAlpha = style.cover
	context.fill(disc)
	context.globalAlpha = 1

	PEN.stroke({ ...pen, path: loop(ring) })
	if (size >= style.secondLoopFromPx)
		PEN.stroke({ ...pen, width: width * 0.75, path: loop(ring) })
	if (isCapital) {
		context.fillStyle = style.ink
		PEN.fill({ ...pen, path: loop({ radius: DOT_RADIUS, roll }) })
	}
	return canvas
}

function texture(look: RingLook): THREE.CanvasTexture {
	const id = `${look.isCapital}:${look.variant}`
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

/** Swaps the printed dots of a settlement overlay for circles sketched in ink. */
function apply({ group }: ApplySettlementRingsParams): void {
	for (const marker of group.children) {
		const { material } = marker as THREE.Mesh<
			THREE.CircleGeometry,
			THREE.MeshBasicMaterial
		>
		const index: number = marker.userData.province ?? marker.userData.settlement
		marker.userData.iconScale = style.scale
		material.map = texture({
			isCapital: Boolean(marker.userData.isCapital),
			variant: index % style.variants,
		})
		addPaper(material)
		if (marker instanceof THREE.Mesh) {
			const size = 2 * marker.userData.baseRadius
			marker.geometry.dispose()
			marker.geometry = new THREE.PlaneGeometry(size, size)
		}
	}
}

export const SETTLEMENT_RINGS = { apply }
