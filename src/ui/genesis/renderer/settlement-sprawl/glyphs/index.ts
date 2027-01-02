import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import { BARGE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/barges"
import { CAMP_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/camps"
import { CIVIC_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic"

import { DOWNTOWN_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/downtown"
import { ERA_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras"
import type {
	Era,
	EraDrawings,
} from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import { GABLED_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/gabled"
import { GREAT_TEMPLE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/great-temples"
import { HARBOUR_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harbours"
import { HOME_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/homes"
import { LANDMARK_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/landmarks"
import { MARKET_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/markets"
import { MONUMENT_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/monuments"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import { RAMPART_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/ramparts"
import { STALL_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/stalls"
import type {
	Glyph,
	PenParams,
	Sheet,
	StallParams,
	TileParams,
} from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import { WAYMARK_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/waymarks"
import { WONDER_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/wonders"
import type {
	CivicKind,
	HarbourKind,
	HouseKind,
	StallKind,
	WaymarkKind,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { PEN } from "@/ui/genesis/renderer/terrain-icon-overlay/pen"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const style = uiParchment.sprawl
const UNITS = 100
const PEN_SEED = 31
/** Where the drawings meet the ground, as a share of their height from the top. */
const FOOT = 0.91
const COLUMNS = 16
/** Blank rim that keeps each drawing off its neighbours. */
const MARGIN = 1
const FITTED = 0.95

const WAYMARK_KINDS = Object.keys(WAYMARK_GLYPHS.shared) as WaymarkKind[]
const GABLED_KINDS = Object.keys(
	GABLED_GLYPHS.glyphs,
) as (keyof typeof GABLED_GLYPHS.glyphs)[]
const CIVIC_KINDS = Object.keys(CIVIC_GLYPHS.drawings) as CivicKind[]
const KINDS: readonly HouseKind[] = [
	...GABLED_KINDS,
	...CIVIC_KINDS,
	"arena",
	"greatTemple",
	"stall",
	"wares",
	"lighthouse",
	"ship",
	"skiff",
	...WAYMARK_KINDS,
	"barge",
	"tent",
	"pavilion",
	"campfire",
	"standard",
	"arms",
]
/** Large buildings are drawn bigger, so a finer pen gives them the same line as the houses. */
const FINE_PEN = 0.68
const LARGE: ReadonlySet<HouseKind> = new Set([
	"church",
	"cathedral",
	"market",
	"keep",
	"belfry",
	"abbey",
	"mine",
	"quarry",
	"caravanserai",
	"knoll",
	"brow",
	"ringStones",
	"pit",
	"cliff",
	"cutting",
	"crag",
	"donjon",
	"khan",
	"sawmill",
	"ringMound",
	"alignment",
	"shipStones",
	"arena",
	...CIVIC_KINDS,
	"shell",
	"stepRuin",
	"colonnade",
	"brokenArch",
])
const withPen = ({ glyph, pen }: PenParams): Glyph =>
	glyph.map((part) => ({ ...part, width: part.width * pen }))
const finer = (glyph: Glyph): Glyph => withPen({ glyph, pen: FINE_PEN })
/** What stands in a market is drawn smaller than a house, and wonders more than twice as large. */
const SMALL_PEN = 1.25
const FINEST_PEN = 0.46

const MONUMENTS = Object.fromEntries(
	Object.entries(MONUMENT_GLYPHS.shared).map(([kind, glyph]) => [
		kind,
		withPen({ glyph, pen: SMALL_PEN }),
	]),
) as typeof MONUMENT_GLYPHS.shared
const WONDERS = Object.fromEntries(
	Object.entries(WONDER_GLYPHS.glyphs).map(([kind, glyph]) => [
		kind,
		withPen({ glyph, pen: FINEST_PEN }),
	]),
) as typeof WONDER_GLYPHS.glyphs
const FINER = new Map<Glyph, Glyph>()

/** Gives a drawing the finer pen once, so that all the styles that share it still do. */
function finerOnce(glyph: Glyph): Glyph {
	const known = FINER.get(glyph) ?? finer(glyph)
	FINER.set(glyph, known)
	return known
}

const arenaOf = (look: SettlementStyle): Glyph =>
	finerOnce(MONUMENT_GLYPHS.arenaOf(look))

const civicOf = (look: SettlementStyle): Partial<Record<CivicKind, Glyph>> =>
	Object.fromEntries(
		CIVIC_KINDS.flatMap((kind) => {
			const glyph = CIVIC_GLYPHS.drawings[kind][look]
			return glyph ? [[kind, finerOnce(glyph)]] : []
		}),
	)

const STALL_PEN = 1.05
const STALL_PENS = new Map<Glyph, Glyph>()
/** Styles with the same stalls share one drawing. */
function stallOf({ look, kind }: StallParams): Glyph {
	const glyph =
		STALL_GLYPHS.styles[kind][look] ?? STALL_GLYPHS.styles[kind].gabled
	const known = STALL_PENS.get(glyph) ?? withPen({ glyph, pen: STALL_PEN })
	STALL_PENS.set(glyph, known)
	return known
}
const stallsOf = (look: SettlementStyle): Record<StallKind, Glyph> => ({
	stall: stallOf({ look, kind: "stall" }),
	wares: stallOf({ look, kind: "wares" }),
})

function harbourOf(look: SettlementStyle): Record<HarbourKind, Glyph> {
	const { ship, skiff, beacon } = HARBOUR_GLYPHS.harbours[look]
	return {
		ship,
		skiff,
		lighthouse: beacon,
		barge: BARGE_GLYPHS.barges[look],
	}
}

const waymarks = Object.fromEntries(
	WAYMARK_KINDS.map((kind) => {
		const glyph = WAYMARK_GLYPHS.shared[kind]
		return [kind, LARGE.has(kind) ? finer(glyph) : glyph]
	}),
) as Record<WaymarkKind, Glyph>

const SHARED = {
	...waymarks,
	...CAMP_GLYPHS.shared,
	...harbourOf("gabled"),
	...MONUMENTS,
	...WONDERS,
	...(Object.fromEntries(
		Object.entries(DOWNTOWN_GLYPHS.glyphs).map(([kind, glyph]) => [
			kind,
			finer(glyph),
		]),
	) as typeof DOWNTOWN_GLYPHS.glyphs),
	...(civicOf("gabled") as Record<CivicKind, Glyph>),
	...stallsOf("gabled"),
	arena: arenaOf("gabled"),
	greatTemple: withPen({
		glyph: GREAT_TEMPLE_GLYPHS.styles.gabled,
		pen: FINEST_PEN,
	}),
	...(Object.fromEntries(
		GABLED_KINDS.map((kind) => {
			const glyph = PARTS.stacked(GABLED_GLYPHS.glyphs[kind])
			return [kind, LARGE.has(kind) ? finer(glyph) : glyph]
		}),
	) as Record<keyof typeof GABLED_GLYPHS.glyphs, Glyph>),
}

const WINDMILLS: ReadonlySet<SettlementStyle> = new Set([
	"mediterranean",
	"onion",
	"domed",
])
const WATERMILLS: ReadonlySet<SettlementStyle> = new Set([
	...WINDMILLS,
	"pagoda",
	"japanese",
	"indic",
	"norse",
	"tibetan",
])

/** Styles whose inns are tall timbered houses like the gabled ones. */
const TIMBERED: ReadonlySet<SettlementStyle> = new Set(["onion", "norse"])

function greatTempleOf(
	look: SettlementStyle,
): Partial<Record<"greatTemple", Glyph>> {
	const glyph = GREAT_TEMPLE_GLYPHS.styles[look]
	return glyph ? { greatTemple: withPen({ glyph, pen: FINEST_PEN }) } : {}
}

/** What a style builds in place of each kind of building in a gabled town. */
function glyphsOf(
	look: Exclude<SettlementStyle, "gabled">,
): Partial<Record<HouseKind, Glyph>> {
	const { small, long, tall, row } = HOME_GLYPHS.homes[look]
	const landmarks = LANDMARK_GLYPHS.landmarks[look]
	const shrine = finer(landmarks.shrine)
	return {
		gable: small,
		gableLeft: small,
		long,
		tall,
		terrace: row,
		market: finerOnce(MARKET_GLYPHS.styles[look] ?? long),
		...stallsOf(look),
		...greatTempleOf(look),
		church: shrine,
		arena: arenaOf(look),
		...civicOf(look),
		abbey: shrine,
		cathedral: finer(landmarks.temple),
		keep: finer(landmarks.palace),
		belfry: finer(landmarks.tower),
		...harbourOf(look),
		watchtower: WAYMARK_GLYPHS.watchtowers[look],
		lookout: WAYMARK_GLYPHS.lookouts[look],
		...(look === "mediterranean" ? {} : { donjon: finer(landmarks.palace) }),
		...(look === "mediterranean" ? {} : { cell: small }),
		...(TIMBERED.has(look) ? {} : { tavern: tall }),
		...RAMPART_GLYPHS.ramparts[look],
		...CAMP_GLYPHS.tents[look],
		...(WINDMILLS.has(look) ? {} : { windmill: small }),
		...(WATERMILLS.has(look) ? {} : { watermill: small }),
	}
}

const STYLES = Object.keys(HOME_GLYPHS.homes) as Exclude<
	SettlementStyle,
	"gabled"
>[]
const OWN = new Map<SettlementStyle, Partial<Record<HouseKind, Glyph>>>(
	STYLES.map((look) => [look, glyphsOf(look)]),
)

/** The drawings of each era, with large buildings in the same finer pen as elsewhere. */
const ERAS = Object.fromEntries(
	Object.entries(ERA_GLYPHS.drawings).map(([era, drawings]) => [
		era,
		Object.fromEntries(
			Object.entries(drawings).map(([kind, glyph]) => [
				kind,
				LARGE.has(kind as HouseKind) ? finer(glyph) : glyph,
			]),
		),
	]),
) as Record<Era, EraDrawings>

function glyphOf({ style: look, kind, era }: TileParams): Glyph {
	const built = ERA_GLYPHS.builtAs({ era, kind })
	return ERAS[era][built] ?? OWN.get(look)?.[built] ?? SHARED[built]
}

/** Every drawing once, in the order of the tiles. */
const DRAWINGS = [
	...new Set([
		...Object.values(SHARED),
		...STYLES.flatMap((look) =>
			KINDS.map((kind) => glyphOf({ style: look, kind, era: "traditional" })),
		),
		...Object.values(ERAS).flatMap((drawings) => Object.values(drawings)),
	]),
]
const TILE_OF = new Map(DRAWINGS.map((glyph, tile) => [glyph, tile]))
const ROWS = Math.ceil(DRAWINGS.length / COLUMNS)

let sheet: Sheet | undefined
const drawn = new Set<number>()

/** All the drawings on one picture, which fills up as towns of new styles come into view. */
function atlas(): Sheet {
	if (sheet) return sheet
	const canvas = document.createElement("canvas")
	canvas.width = style.tilePx * COLUMNS
	canvas.height = style.tilePx * ROWS
	const context = canvas.getContext("2d")!
	context.lineCap = "round"
	context.lineJoin = "round"
	context.strokeStyle = style.ink
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	sheet = { context, texture }
	return sheet
}

function drawTile(tile: number): void {
	const { context, texture } = atlas()
	const size = style.tilePx
	let salt = 0
	const roll = () => HASH.unit({ seed: PEN_SEED, channel: tile, salt: salt++ })
	context.save()
	context.translate((tile % COLUMNS) * size, Math.floor(tile / COLUMNS) * size)
	context.scale(size / UNITS, size / UNITS)
	context.beginPath()
	context.rect(MARGIN, MARGIN, UNITS - 2 * MARGIN, UNITS - 2 * MARGIN)
	context.clip()
	// Drawn a little small, so that sails and spires keep their tips.
	context.translate(UNITS / 2, FOOT * UNITS)
	context.scale(FITTED, FITTED)
	context.translate(-UNITS / 2, -FOOT * UNITS)
	// Drawn as the trees and mountains are: open to the ground, with the shaded side toned.
	context.fillStyle = style.ink
	for (const { path, fill, width } of DRAWINGS[tile]) {
		const pen = { context, roll, width, shake: style.shake, path }
		PEN.body({
			...pen,
			ink: style.ink,
			backing: uiParchment.backing,
			part: fill === "ink" ? "door" : fill,
		})
		PEN.stroke(pen)
	}
	context.restore()
	texture.needsUpdate = true
}

/** Place of a building's drawing in the atlas, counted along the rows from the top. */
function tileOf(params: TileParams): number {
	const tile = TILE_OF.get(glyphOf(params)) ?? 0
	if (!drawn.has(tile)) {
		drawn.add(tile)
		drawTile(tile)
	}
	return tile
}

export const HOUSE_GLYPHS = {
	atlas,
	tileOf,
	columns: COLUMNS,
	rows: ROWS,
	foot: FOOT,
}
