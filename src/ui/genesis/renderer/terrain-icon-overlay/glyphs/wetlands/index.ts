import { GLYPH_PART } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import type { WetlandIconKind } from "@/ui/genesis/shared/terrain-icons/types"

const { outlined, shaded, line, fine, crown } = GLYPH_PART

const water: Glyph = [line("M4 66H62M34 82H96"), fine("M18 74H40M66 72H84")]
const ripple: Glyph = [line("M10 72q10-7 20 0t20 0M44 86q10-7 20 0t20 0")]

const cattails: Glyph = [
	line(
		"M44 80Q42 50 40 22M56 80Q60 56 68 34M34 80Q28 62 14 52M66 80Q74 66 90 60",
	),
	outlined("M37 24Q36 12 40 10Q45 12 44 24Z"),
	outlined("M65 38Q66 24 71 23Q75 26 71 38Z"),
	line("M4 82H96"),
	fine("M24 92H70"),
]
const rushes: Glyph = [
	line("M42 80Q40 60 30 42M50 80V36M58 80Q62 60 72 44M46 80Q44 66 36 58"),
	line("M10 82H88"),
]

/** Tussocks of moss round dark pools. */
const hummocks: Glyph = [
	line("M12 70Q24 46 40 56Q54 42 66 68"),
	fine("M22 62v-8M30 58v-10M48 56v-9M56 60v-8M8 74H74M40 84H92"),
]
const pool: Glyph = [
	line("M10 72Q14 58 40 62Q56 52 74 60Q94 62 88 74Q72 86 50 80Q20 86 10 72Z"),
	fine("M24 70H46M52 74H76M44 66H58"),
	line("M20 60l-4-14M24 59V44M28 60l6-12M76 60l-4-12M82 62l2-16M86 64l7-10"),
]

const bloom = (x: number, y: number) =>
	outlined(crown({ x, y, rx: 6, ry: 5, bumps: 5 }))
const flowers: Glyph = [
	line("M30 82Q28 66 22 54M46 82V44M62 82Q66 66 76 56M38 82L34 68M54 82L58 66"),
	bloom(21, 49),
	bloom(46, 39),
	bloom(78, 52),
	line("M12 84H88"),
]
const sward: Glyph = [
	line("M20 80L14 62M30 80V56M40 80L48 64M58 80L52 62M68 80V58M78 80L86 66"),
	fine("M8 82H92M36 92H64"),
]

/** A tuft on a bank cut by winding tidal creeks. */
const creek: Glyph = [
	line("M6 54q16 2 20 14t22 12t22 16"),
	line("M18 52q16 4 20 12t22 10t26 14"),
	line("M62 60Q60 46 52 36M68 60V32M74 60Q76 46 86 38"),
	fine("M52 62H92"),
]
const glasswort: Glyph = [
	line("M40 82V54M40 70L30 60V50M40 64L52 56V46M66 82V62M66 72L76 64V56"),
	fine("M16 84H90M30 92H70"),
]

/** An old bend of the river left as a crescent of water, willows beside it. */
const oxbow: Glyph = [
	line("M14 60Q10 90 50 90Q90 90 86 60M28 62Q28 76 50 76Q72 76 72 62"),
	fine("M22 74q6 6 12 8M66 82q8-4 12-10M40 83H62"),
	line("M14 60q7-5 14 2M72 62q7-8 14-2"),
]
const willow: Glyph = [
	line("M47 88Q50 70 46 54M55 88Q52 70 56 54M28 90H76"),
	shaded(crown({ x: 50, y: 38, rx: 30, ry: 22, bumps: 9 })),
	fine(
		"M24 46Q18 64 22 76M34 56Q30 70 34 82M66 56Q70 70 66 82M76 46Q82 64 78 76",
	),
]

/** A tree standing on a cage of roots out of the water. */
const mangrove: Glyph = [
	line(
		"M48 56V68M52 56V68M48 66Q30 68 24 88M50 68Q40 74 40 88M52 66Q70 68 76 88M50 68Q62 74 60 88",
	),
	shaded(crown({ x: 50, y: 38, rx: 36, ry: 21, bumps: 10 })),
	line("M8 90q9-6 18 0t18 0t18 0t18 0t14 0"),
]
const roots: Glyph = [
	line(
		"M34 84V60M34 70Q22 72 18 84M34 72Q46 72 50 84M66 84V68M66 74Q58 76 56 84M66 74Q76 76 80 84",
	),
	shaded(crown({ x: 34, y: 50, rx: 17, ry: 12, bumps: 7 })),
	shaded(crown({ x: 66, y: 60, rx: 14, ry: 10, bumps: 6 })),
	line("M6 88H94"),
]

/** A broad-footed cypress with its knees in the water. */
const drowned: Glyph = [
	line("M44 40Q46 70 32 84M56 40Q54 70 68 84M50 60V82"),
	shaded("M14 40Q18 18 48 20Q80 14 88 36Q74 48 52 42Q28 50 14 40Z"),
	fine("M24 44v14M34 46v10M68 44v12M78 40v14"),
	line("M18 86l4-9l4 9M76 86l4-11l4 11"),
	line("M4 88H96"),
	fine("M22 96H74"),
]
const deadwood: Glyph = [
	line("M46 82L50 26M56 82L54 30M50 52L32 38V26M54 44L72 32"),
	line("M20 84H82M8 72H34M68 74H94"),
]

/** Stunted spruce on a hummock, water lying round it. */
const bogSpruce: Glyph = [
	line("M50 76V62"),
	shaded(
		"M50 16L60 34L55 33L68 50L60 49L72 64L50 60L28 64L40 49L32 50L45 33L40 34Z",
	),
	line("M26 78Q50 68 74 78"),
	fine("M4 82H34M66 84H96M30 92H70"),
]
const bogSnag: Glyph = [
	line("M48 76L52 28M50 52L36 42M52 44L64 36M34 78Q50 70 66 78"),
	fine("M8 84H40M58 86H92"),
]

export const WETLAND_GLYPHS: Record<WetlandIconKind, readonly Glyph[]> = {
	marsh: [cattails, cattails, rushes, water],
	bog: [hummocks, hummocks, pool, pool, water],
	fen: [flowers, flowers, sward, sward, water],
	saltMarsh: [creek, creek, glasswort, glasswort, ripple],
	floodplain: [oxbow, willow, rushes, cattails, ripple],
	mangrove: [mangrove, mangrove, roots, ripple],
	swamp: [drowned, drowned, deadwood, water, ripple],
	peatForest: [bogSpruce, bogSpruce, bogSnag, hummocks, water],
}
