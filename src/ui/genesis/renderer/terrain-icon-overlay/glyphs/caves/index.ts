import { GLYPH_PART } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs/types"
import type { Shading } from "@/ui/genesis/renderer/terrain-icon-overlay/pen/types"
import type { CaveIconKind } from "@/ui/genesis/shared/terrain-icons/types"

const { outlined, shaded, line, fine, silhouette, shadow } = GLYPH_PART

const DARK: Shading = { tone: 1, from: [0.5, 0], to: [0.5, 2], lines: null }
const mouth = (path: string) => ({ ...outlined(path), shading: DARK })

/** A limestone crag with an arched mouth and dripstone. */
const solution = (rise: number): Glyph => [
	silhouette(`M8 78Q14 ${34 - rise} 46 ${28 - rise}Q80 ${32 - rise} 94 78Z`),
	shadow(`M58 ${30 - rise}Q82 ${38 - rise} 94 78L70 78Z`, GLYPH_PART.cliff),
	line(`M8 78Q14 ${34 - rise} 46 ${28 - rise}Q80 ${32 - rise} 94 78`),
	mouth("M30 78Q30 50 48 48Q66 50 68 78Z"),
	fine("M38 52l3 11l3-12M52 50l3 13l4-11M22 56l8-6M74 54l-6-5M24 84h48"),
]

/** A round shaft in flat ground: the far wall in ledges above the dark. */
const sinkhole = (wide: number): Glyph => [
	silhouette(`M${12 - wide} 56Q50 24 ${88 + wide} 56Q50 94 ${12 - wide} 56Z`),
	mouth(`M${22 - wide} 66Q50 54 ${78 + wide} 66Q50 88 ${22 - wide} 66Z`),
	line(`M${12 - wide} 56Q50 24 ${88 + wide} 56Q50 94 ${12 - wide} 56`),
	line(`M${18 - wide} 62Q50 40 ${82 + wide} 62`),
	fine("M28 55v9M38 49v11M50 47v12M62 49v11M72 55v9M6 46l10 3M86 48l10-4"),
]

/** A shallow hollow under a ledge, dripping into a pool. */
const grotto = (lean: number): Glyph => [
	silhouette(`M10 76Q8 38 ${40 + lean} 34Q78 28 92 48L74 50Q78 66 86 76Z`),
	mouth(`M24 70Q24 48 ${48 + lean} 48Q68 50 72 70Z`),
	line(`M10 76Q8 38 ${40 + lean} 34Q78 28 92 48L70 50`),
	fine(`M36 52v7M48 50v10M60 52v6M${42 + lean} 66v3M58 66v3`),
	line("M22 78q26 8 54 0q-26-8-54 0"),
	fine("M34 79h16M54 81h12"),
]

/** The roofed tube of an old lava flow, ropes of rock spilling from it. */
const lava = (swell: number): Glyph => [
	silhouette(`M6 74Q18 ${40 - swell} 40 ${42 - swell}Q66 ${34 - swell} 94 74Z`),
	shadow(`M62 ${40 - swell}Q82 52 94 74L72 74Z`, GLYPH_PART.cliff),
	line(`M6 74Q18 ${40 - swell} 40 ${42 - swell}Q66 ${34 - swell} 94 74`),
	mouth("M24 74Q26 56 40 55Q56 56 58 74Z"),
	line("M26 75q-6 8-18 9M56 75q4 10 20 12"),
	fine("M30 78q10 6 22 0M22 86q16 8 36 0M40 92h18M20 54l10 4l10-6M66 56l10 6"),
]

/** An arch worn through a headland by the waves. */
const sea = (tall: number): Glyph => [
	silhouette(`M10 76L14 ${36 - tall}Q40 ${28 - tall} 68 ${36 - tall}L90 76Z`),
	shadow(`M68 ${36 - tall}L90 76L74 76L66 50Z`, GLYPH_PART.cliff),
	line(`M10 76L14 ${36 - tall}Q40 ${28 - tall} 68 ${36 - tall}L90 76`),
	mouth("M28 76Q30 48 46 46Q62 50 60 76Z"),
	fine(`M18 ${42 - tall}l2 20M72 48l4 18`),
	line(
		"M2 80q8-7 16 0q8-7 16 0M40 84q8-7 16 0q8-7 16 0q7-6 14 0q6-4 12 0M14 90q8-6 16 0",
	),
]

/** A gap between tumbled blocks. */
const talus = (tip: number): Glyph => [
	mouth("M32 78L42 52L60 56L68 78Z"),
	shaded(`M4 80L14 54L34 ${46 + tip}L44 60L34 80Z`),
	shaded(`M60 80L56 58L74 ${44 - tip}L94 60L96 80Z`),
	shaded(`M30 52L38 ${28 + tip}L62 ${26 - tip}L70 46L50 58Z`),
	fine(
		"M14 54L28 62L34 80M74 44L76 62L88 70M38 28L48 44L70 46M8 86h18M72 86h20",
	),
]

/** A vault of blue ice with a stream running out. */
const glacier = (peak: number): Glyph => [
	silhouette(
		`M6 76L20 ${46 - peak}L36 ${50 - peak}L48 ${30 - peak}L66 ${44 - peak}L78 ${38 - peak}L94 76Z`,
	),
	line(
		`M6 76L20 ${46 - peak}L36 ${50 - peak}L48 ${30 - peak}L66 ${44 - peak}L78 ${38 - peak}L94 76`,
	),
	mouth("M28 76Q32 54 50 52Q68 56 72 76Z"),
	fine(
		`M48 ${30 - peak}L44 48M20 ${46 - peak}L24 66M78 ${38 - peak}L76 58L84 66M36 ${50 - peak}L40 58M66 ${44 - peak}L62 54`,
	),
	line("M44 77q-4 8 4 12t-6 8M56 77q-2 8 6 12t-2 8"),
]

export const CAVE_GLYPHS: Record<CaveIconKind, readonly Glyph[]> = {
	caveSolution: [solution(0), solution(8)],
	caveSinkhole: [sinkhole(0), sinkhole(6)],
	caveGrotto: [grotto(0), grotto(6)],
	caveLava: [lava(0), lava(8)],
	caveSea: [sea(0), sea(8)],
	caveTalus: [talus(0), talus(5)],
	caveGlacier: [glacier(0), glacier(7)],
}
