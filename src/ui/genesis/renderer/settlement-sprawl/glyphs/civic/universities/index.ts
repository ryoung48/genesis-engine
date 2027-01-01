import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import type { CivicDrawings } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/civic/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, battlement, box, cone, dome, eaves, hip, spire, taper } = SHAPES
const { wall, roof, line, fine, oval, tree } = PARTS

const arches = (xs: number[], base: number): string =>
	xs.map((cx) => arch({ cx, base, r: 3.2, h: 11 })).join("")

/** A college around a court: a gate tower before its chapel and hall. */
const COLLEGE: Glyph = [
	wall(box({ x: 8, top: 44, w: 30, base: 64 })),
	roof(hip({ cx: 23, base: 46, r: 19, h: 20, ridge: 14 })),
	roof(cone({ cx: 23, base: 28, r: 5, h: 18 })),
	wall(box({ x: 64, top: 46, w: 28, base: 64 })),
	roof(hip({ cx: 78, base: 48, r: 18, h: 16, ridge: 12 })),
	wall(battlement({ x: 4, top: 58, w: 92, base: 90, teeth: 11, tooth: 4 })),
	wall(battlement({ x: 38, top: 32, w: 24, base: 90, teeth: 4, tooth: 4 })),
	roof(cone({ cx: 37, base: 32, r: 5, h: 14 })),
	roof(cone({ cx: 63, base: 32, r: 5, h: 14 })),
	line(
		`${arch({ cx: 50, base: 90, r: 7, h: 20 })}M45 62L45 48L55 48L55 62ZM50 48L50 62${arches([13, 26, 74, 87], 82)}`,
	),
]
/** A long college of two storeys with a stepped tower in the middle. */
const COLLEGIUM: Glyph = [
	wall(box({ x: 38, top: 36, w: 24, base: 62 })),
	wall(box({ x: 42, top: 20, w: 16, base: 37 })),
	roof(dome({ cx: 50, base: 21, r: 10, h: 12 })),
	wall(box({ x: 6, top: 60, w: 88, base: 90 })),
	roof(hip({ cx: 22, base: 62, r: 20, h: 13, ridge: 14 })),
	roof(hip({ cx: 78, base: 62, r: 20, h: 13, ridge: 14 })),
	line(
		`${arch({ cx: 50, base: 90, r: 6, h: 17 })}M50 9L50 2M45 42L45 52M55 42L55 52M50 25L50 32M14 68L14 73M24 68L24 73M34 68L34 73M66 68L66 73M76 68L76 73M86 68L86 73M14 80L14 85M24 80L24 85M34 80L34 85M66 80L66 85M76 80L76 85M86 80L86 85`,
	),
]
/** A great portal between two storeys of students' cells. */
const MADRASA: Glyph = [
	roof(dome({ cx: 19, base: 54, r: 11, h: 15 })),
	roof(dome({ cx: 81, base: 54, r: 11, h: 15 })),
	wall(box({ x: 5, top: 53, w: 90, base: 90 })),
	wall(box({ x: 32, top: 24, w: 36, base: 90 })),
	roof(arch({ cx: 50, base: 90, r: 12, h: 49 })),
	line(
		`${arches([12, 24, 76, 88], 69)}${arches([12, 24, 76, 88], 87)}M32 31L68 31M19 39L19 33M81 39L81 33M45 90L45 76L55 76L55 90`,
	),
]
/** A walled court of earth, with a tower at one corner and rooms at the other. */
const EARTHEN_COURT: Glyph = [
	wall(taper({ x: 50, top: 42, w: 44, base: 70, inset: 4 })),
	line(
		"M62 50L62 57M72 50L72 57M82 50L82 57M58 42L58 35M72 42L72 35M86 42L86 35",
	),
	wall(taper({ x: 4, top: 62, w: 92, base: 90, inset: 3 })),
	wall("M8 90L16 30L24 18L32 30L40 90Z"),
	line(
		`${arch({ cx: 62, base: 90, r: 6, h: 18 })}M9 42L38 42M8 56L40 56M7 70L41 70M20 90L20 79L28 79L28 90M78 72L78 79M88 72L88 79`,
	),
]
/** A lecture pavilion on an island ringed with water. */
const ISLAND_ACADEMY: Glyph = [
	roof(oval(50, 76, 46, 15)),
	wall(oval(50, 74, 33, 9)),
	wall(box({ x: 30, top: 50, w: 40, base: 74 })),
	roof(eaves({ cx: 50, base: 54, r: 34, h: 13, ridge: 21 })),
	wall(box({ x: 37, top: 34, w: 26, base: 42 })),
	roof(eaves({ cx: 50, base: 37, r: 28, h: 23, ridge: 4 })),
	wall("M43 82L57 82L60 92L40 92Z"),
	line("M44 74L44 60L56 60L56 74M36 56L36 73M64 56L64 73M50 14L50 7"),
]
/** Rows of monks' cells round a court, with a tall shrine in the middle. */
const MONKS_COLLEGE: Glyph = [
	wall(box({ x: 16, top: 48, w: 68, base: 66 })),
	wall(spire({ cx: 50, base: 70, r: 17, h: 56 })),
	wall(taper({ x: 4, top: 62, w: 92, base: 90, inset: 2 })),
	roof(box({ x: 4, top: 57, w: 92, base: 64 })),
	line(
		`${arches([14, 26, 74, 86], 84)}${arch({ cx: 50, base: 90, r: 8, h: 20 })}M37 46L63 46M40 34L60 34M44 23L56 23M50 14L50 6`,
	),
]
/** A school with a columned front of two storeys. */
const COLONNADE: Glyph = [
	wall(box({ x: 8, top: 62, w: 84, base: 84 })),
	roof(box({ x: 5, top: 56, w: 90, base: 64 })),
	wall(box({ x: 26, top: 36, w: 48, base: 84 })),
	roof("M21 38L50 20L79 38Z"),
	wall(taper({ x: 3, top: 83, w: 94, base: 90, inset: 2 })),
	line(
		"M32 42L32 83M42 42L42 83M58 42L58 83M68 42L68 83M26 60L74 60M14 64L14 83M20 64L20 83M80 64L80 83M86 64L86 83M46 83L46 70L54 70L54 83",
	),
]
/** A long hall of pillars on a platform, with shells along its roof. */
const PILLARED_SCHOOL: Glyph = [
	wall(taper({ x: 3, top: 74, w: 94, base: 90, inset: 5 })),
	wall(box({ x: 12, top: 48, w: 76, base: 75 })),
	roof(box({ x: 9, top: 38, w: 82, base: 50 })),
	wall(
		"M16 38L20 28L24 38ZM34 38L38 28L42 38ZM58 38L62 28L66 38ZM76 38L80 28L84 38Z",
	),
	line(
		"M22 50L22 74M34 50L34 74M44 50L44 74M56 50L56 74M66 50L66 74M78 50L78 74M42 74L39 90M58 74L61 90M41 80L59 80M40 85L60 85",
	),
	fine("M14 44L86 44"),
]
/** A hall for study with the tents of its scholars round it. */
const TENT_COLLEGE: Glyph = [
	wall(box({ x: 32, top: 46, w: 36, base: 70 })),
	roof(eaves({ cx: 50, base: 50, r: 32, h: 17, ridge: 15 })),
	roof(cone({ cx: 50, base: 36, r: 12, h: 16 })),
	line("M50 20L50 11M45 70L45 57L55 57L55 70"),
	...[16, 84, 32, 68].flatMap((cx, tent) => {
		const base = tent < 2 ? 78 : 92
		return [
			wall(box({ x: cx - 12, top: base - 12, w: 24, base })),
			roof(dome({ cx, base: base - 11, r: 14, h: 14 })),
			line(
				`M${cx - 3} ${base}L${cx - 3} ${base - 9}L${cx + 3} ${base - 9}L${cx + 3} ${base}`,
			),
		]
	}),
]
/** A college of sloping walls over a court with a tree, where its monks debate. */
const DEBATING_COLLEGE: Glyph = [
	wall(taper({ x: 20, top: 34, w: 60, base: 62, inset: 4 })),
	roof(box({ x: 22, top: 28, w: 56, base: 38 })),
	line(
		"M30 28L30 18M70 28L70 18M34 44L34 51M45 44L45 51M55 44L55 51M66 44L66 51",
	),
	wall(taper({ x: 2, top: 48, w: 24, base: 90, inset: 3 })),
	wall(taper({ x: 74, top: 48, w: 24, base: 90, inset: 3 })),
	roof(box({ x: 4, top: 43, w: 20, base: 51 })),
	roof(box({ x: 76, top: 43, w: 20, base: 51 })),
	wall(box({ x: 25, top: 60, w: 50, base: 90 })),
	line(
		"M50 86L50 76M14 58L14 65M14 74L14 81M86 58L86 65M86 74L86 81M34 90L34 82M66 90L66 82",
	),
	roof(tree(50, 78, 9)),
]
/** Steep halls within a wall of fitted stone. */
const HALLS_OF_KNOWLEDGE: Glyph = [
	...[26, 74].flatMap((cx) => [
		wall(box({ x: cx - 18, top: 50, w: 36, base: 72 })),
		roof(hip({ cx, base: 53, r: 22, h: 26, ridge: 14 })),
	]),
	wall(taper({ x: 3, top: 66, w: 94, base: 90, inset: 3 })),
	wall(taper({ x: 36, top: 56, w: 28, base: 90, inset: 4 })),
	line(
		"M43 90L46 68L54 68L57 90M12 78L30 78M70 78L88 78M20 66L20 78M80 66L80 78M24 78L24 90M76 78L76 90",
	),
	fine("M18 30L14 50M28 30L28 50M72 30L72 50M82 30L86 50"),
]

const STYLES: CivicDrawings = {
	yurt: TENT_COLLEGE,
	tibetan: DEBATING_COLLEGE,
	andean: HALLS_OF_KNOWLEDGE,
	gabled: COLLEGE,
	onion: COLLEGIUM,
	mediterranean: COLONNADE,
	domed: MADRASA,
	towerhouse: MADRASA,
	mudbrick: EARTHEN_COURT,
	pagoda: ISLAND_ACADEMY,
	japanese: ISLAND_ACADEMY,
	indic: MONKS_COLLEGE,
	stilted: MONKS_COLLEGE,
	pyramid: PILLARED_SCHOOL,
}

export const UNIVERSITY_GLYPHS = { styles: STYLES, ancient: COLONNADE }
