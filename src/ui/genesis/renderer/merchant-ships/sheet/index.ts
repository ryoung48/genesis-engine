import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { MERCHANT_GLYPHS } from "@/ui/genesis/renderer/merchant-ships/glyphs"
import { ERA_SHIPS } from "@/ui/genesis/renderer/merchant-ships/glyphs/eras"
import type {
	DrawShipParams,
	ShipName,
	ShipParams,
	ShipSheet,
} from "@/ui/genesis/renderer/merchant-ships/sheet/types"
import type { Era } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"

const style = uiParchment.merchantShips
const { ink } = uiParchment.sprawl
const UNITS = 200
const COLUMNS = 4
const PEN_SEED = 47
/** Blank rim that keeps each drawing off its neighbours. */
const MARGIN = 3
/** Drawn a little small, so that flags and prows keep their tips. */
const FITTED = 0.95

const { ships, sea } = MERCHANT_GLYPHS
const DRAWINGS: Record<ShipName, Glyph> = { ...ships, ...ERA_SHIPS.ships }
const LOOKS = Object.keys(DRAWINGS) as ShipName[]
const OF_ERA: Partial<Record<Era, ShipName>> = Object.fromEntries(
	Object.keys(ERA_SHIPS.ships).map((era) => [era, era]),
)
const TILE_OF = new Map(LOOKS.map((look, tile) => [look, tile]))
const ROWS = Math.ceil(LOOKS.length / COLUMNS)

function draw({ context, look, tilePx }: DrawShipParams): void {
	const tile = TILE_OF.get(look)!
	let salt = 0
	const roll = () => HASH.unit({ seed: PEN_SEED, channel: tile, salt: salt++ })
	const thinnest = (style.thinnestPx * UNITS) / tilePx
	context.save()
	context.scale(tilePx / UNITS, tilePx / UNITS)
	context.translate(
		(tile % COLUMNS) * UNITS,
		Math.floor(tile / COLUMNS) * UNITS,
	)
	context.beginPath()
	context.rect(MARGIN, MARGIN, UNITS - 2 * MARGIN, UNITS - 2 * MARGIN)
	context.clip()
	context.translate(UNITS / 2, UNITS / 2)
	context.scale(FITTED, FITTED)
	context.translate(-UNITS / 2, -UNITS / 2)
	for (const { path, fill, width } of [sea, ...DRAWINGS[look]]) {
		// Small drawings leave out the finest lines, which would only blur.
		if (fill === "none" && width < style.leastShare * thinnest) continue
		const pen = {
			context,
			roll,
			width: Math.max(style.line * width, thinnest),
			shake: style.shake,
			path,
		}
		context.fillStyle = ink
		PEN.body({
			...pen,
			ink,
			backing: uiParchment.backing,
			part: fill === "ink" ? "door" : fill,
		})
		PEN.stroke(pen)
	}
	context.restore()
}

let sheet: ShipSheet | undefined
const drawn = new Set<ShipName>()

/** One picture of every ship, drawn again for each size so that its lines stay crisp. It fills up as ships of new styles set sail. */
function create(): ShipSheet {
	const levels = style.tilesPx.map((tilePx) => {
		const canvas = document.createElement("canvas")
		canvas.width = tilePx * COLUMNS
		canvas.height = tilePx * ROWS
		const context = canvas.getContext("2d")!
		context.lineCap = "round"
		context.lineJoin = "round"
		context.strokeStyle = ink
		return { context, tilePx }
	})
	const canvases = levels.map(({ context }) => context.canvas)
	const texture = new THREE.CanvasTexture(canvases[0])
	texture.mipmaps = canvases
	texture.generateMipmaps = false
	texture.minFilter = THREE.LinearMipmapNearestFilter
	texture.colorSpace = THREE.SRGBColorSpace
	return { levels, texture }
}

function picture(): THREE.CanvasTexture {
	sheet ??= create()
	return sheet.texture
}

/** Place of a ship's drawing in the picture, counted along the rows from the top. */
function tileOf({ style: own, era }: ShipParams): number {
	const look = OF_ERA[era] ?? own
	sheet ??= create()
	if (!drawn.has(look)) {
		drawn.add(look)
		for (const level of sheet.levels) draw({ ...level, look })
		sheet.texture.needsUpdate = true
	}
	return TILE_OF.get(look)!
}

export const MERCHANT_SHEET = {
	picture,
	tileOf,
	columns: COLUMNS,
	rows: ROWS,
}
