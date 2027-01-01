import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { arch, box, cone, dome } = SHAPES
const { wall, roof, line, fine, dark } = PARTS

const legs = (xs: readonly number[]) =>
	xs.map((x) => `M${x} 72L${x} 91`).join("")

/** What tribal camps are made of, each kind of land having its own. */
const GLYPHS = {
	/** A slant of boughs on two posts, thrown up for a few nights. */
	leanTo: [
		line("M16 90L24 42M62 90L70 36M20 44L74 36"),
		roof("M22 44L72 36L96 90L46 90Z"),
		fine("M36 42L62 88M50 40L76 88M62 38L86 82M34 62L60 58M42 76L72 72"),
	],
	/** A curved screen of brush against the weather. */
	windbreak: [
		roof(
			"M8 90L10 58Q18 50 24 58Q32 44 42 52Q50 40 60 52Q72 44 78 58Q88 52 92 62L92 90Q50 68 8 90Z",
		),
		line("M16 86L14 48M32 78L30 40M50 74L50 36M68 78L72 42M84 86L88 50"),
		fine("M20 68L28 60M40 64L46 56M58 64L64 54M76 72L84 64"),
	],
	/** A small dome of bent branches, left behind when the band moves on. */
	brushHut: [
		roof(dome({ cx: 50, base: 90, r: 34, h: 42 })),
		dark(arch({ cx: 44, base: 90, r: 9, h: 24 })),
		line("M30 62L20 44M46 49L40 32M60 50L68 32M72 64L86 50"),
		fine("M24 78L32 64M58 58L68 78M66 60L78 80M38 58L34 66"),
	],
	/** Skins stretched on a frame to cure. */
	hideRack: [
		line("M14 92L20 24M86 92L80 24M12 30L88 30M16 80L84 80"),
		roof("M30 40L42 44L58 44L70 40L66 56L74 72L60 68L40 68L26 72L34 56Z"),
		fine("M22 31L31 41M78 31L69 41M19 79L28 71M81 79L72 71"),
	],
	/** A wide, low tent of woven goat hair, open along the front. */
	blackTent: [
		line("M12 68L1 92M88 68L99 92"),
		roof("M8 68L18 56L31 40L40 55L50 36L60 55L69 40L82 56L92 68Z"),
		wall("M12 68L88 68L84 90L16 90Z"),
		dark("M30 90L32 70L62 70L66 90Z"),
		line("M31 40L31 30M50 36L50 25M69 40L69 30"),
		fine("M18 62L36 58M42 56L58 56M64 58L82 62"),
	],
	/** A round tent of felt on a lattice wall. */
	felt: [
		wall("M14 62L14 90L86 90L86 62Z"),
		roof("M10 63Q24 34 50 32Q76 34 90 63Z"),
		wall(box({ x: 42, top: 26, w: 16, base: 34 })),
		dark(box({ x: 42, top: 68, w: 16, base: 90 })),
		line("M14 70L42 70M58 70L86 70"),
		fine(
			"M20 74L30 88M30 74L20 88M66 74L76 88M76 74L66 88M26 52L40 34M74 52L60 34",
		),
	],
	/** A cone of long poles covered in hides, with the poles crossing above. */
	tipi: [
		line("M44 30L36 6M56 30L64 6M50 28L50 8"),
		wall(cone({ cx: 50, base: 90, r: 36, h: 66 })),
		dark(arch({ cx: 50, base: 90, r: 9, h: 28 })),
		fine("M32 66Q50 74 68 66M58 40L70 74M63 58L76 86"),
	],
	/** A dome of bent saplings shingled with bark. */
	wigwam: [
		roof(dome({ cx: 50, base: 90, r: 42, h: 50 })),
		wall(box({ x: 58, top: 30, w: 10, base: 46 })),
		dark(arch({ cx: 38, base: 90, r: 10, h: 28 })),
		fine(
			"M14 72Q50 56 86 72M24 54Q50 44 76 54M62 60L60 88M76 70L76 88M50 44L52 58",
		),
	],
	/** A round hut under a steep cone of grass. */
	roundHut: [
		wall(box({ x: 22, top: 62, w: 56, base: 90 })),
		roof("M10 66Q32 46 50 16Q68 46 90 66Q50 76 10 66Z"),
		dark(arch({ cx: 50, base: 90, r: 9, h: 20 })),
		line("M50 16L50 8"),
		fine("M50 24L26 64M50 24L40 68M50 24L60 68M50 24L74 64"),
	],
	/** A leaf-thatched house raised off the wet floor of the forest. */
	leafHut: [
		line("M22 70L22 92M40 72L40 92M60 72L60 92M78 70L78 92M50 72L58 92"),
		wall(box({ x: 22, top: 52, w: 56, base: 72 })),
		roof("M6 60L32 22L70 22L96 60Q50 52 6 60Z"),
		dark(box({ x: 42, top: 58, w: 16, base: 72 })),
		fine("M30 28L18 54M42 26L36 52M54 26L54 52M66 28L74 52M74 32L88 56"),
	],
	palm: [
		line("M48 92Q56 66 50 36M56 92Q62 64 55 38"),
		wall(
			"M52 36Q30 22 10 40Q30 34 50 40ZM52 36Q74 20 92 38Q72 34 54 42ZM52 36Q40 12 18 14Q36 22 50 40ZM52 36Q66 10 86 12Q68 22 55 40ZM52 36Q48 14 58 4Q62 20 55 40Z",
		),
	],
	/** Flat stones laid into a low house, roofed with turf and skins. */
	stoneShelter: [
		wall("M8 90L12 60L24 54L76 54L88 60L92 90Z"),
		roof("M6 60Q20 36 50 34Q80 36 94 60Q50 50 6 60Z"),
		dark(box({ x: 40, top: 66, w: 20, base: 90 })),
		line("M10 70L40 70M60 70L90 70M9 80L40 80M60 80L91 80"),
		fine("M22 60L22 70M32 70L32 80M70 60L70 70M80 70L80 80M26 80L26 90"),
	],
	/** A tall arched house of bundled reeds. */
	reedHouse: [
		wall("M14 90L14 60Q16 28 50 24Q84 28 86 60L86 90Z"),
		roof("M14 60Q16 28 50 24Q84 28 86 60Q70 40 50 40Q30 40 14 60Z"),
		dark(arch({ cx: 50, base: 90, r: 14, h: 36 })),
		line("M22 44L22 90M32 38L32 90M68 38L68 90M78 44L78 90"),
		line("M22 44L18 26M78 44L82 26"),
	],
	reeds: [
		line(
			"M20 92Q22 60 12 38M34 92L34 30M48 92Q46 60 58 40M64 92L66 34M80 92Q78 64 90 48",
		),
		dark(
			`${box({ x: 31, top: 26, w: 6, base: 44 })}${box({ x: 63, top: 30, w: 6, base: 48 })}`,
		),
	],
	/** A house of cut snow blocks with a low way in. */
	snowHouse: [
		wall(dome({ cx: 44, base: 90, r: 38, h: 52 })),
		wall("M68 90L68 72Q82 58 96 72L96 90Z"),
		dark(arch({ cx: 83, base: 90, r: 8, h: 18 })),
		fine(
			"M9 72Q44 64 72 70M18 54Q44 46 70 54M28 72L28 90M52 70L52 88M40 54L40 68M62 56L62 68M44 40L44 50",
		),
	],
	/** A low sledge on two runners. */
	sledge: [
		line("M6 88L80 88Q96 86 92 68M14 88L18 74M40 88L42 74M66 88L66 74"),
		wall(box({ x: 10, top: 66, w: 70, base: 76 })),
		roof("M18 66Q24 48 44 52Q60 46 70 66Z"),
		line("M30 52L36 66M54 52L50 66"),
	],
	campHome: [roof(cone({ cx: 50, base: 90, r: 36, h: 60 }))],
	/** Two slopes of thatch from the ridge to the ground. */
	aFrame: [
		line("M42 30L58 8M58 30L42 8"),
		roof(cone({ cx: 50, base: 90, r: 40, h: 68 })),
		wall("M30 90L50 50L70 90Z"),
		dark(arch({ cx: 50, base: 90, r: 7, h: 24 })),
		fine("M40 40L22 82M46 34L36 56M60 40L78 82M54 34L64 56"),
	],
	/** A shepherd's hut of dry stones under a pointed cap. */
	beehiveHut: [
		wall(box({ x: 20, top: 62, w: 60, base: 90 })),
		roof("M16 64Q30 30 50 18Q70 30 84 64Z"),
		wall("M46 20L50 8L54 20Z"),
		dark(arch({ cx: 50, base: 90, r: 9, h: 22 })),
		line("M20 74L40 74M60 74L80 74M20 82L40 82M60 82L80 82"),
		fine("M34 46L66 46M26 56L74 56"),
	],
	/** A house dug half into the ground, roofed with logs and turf. */
	dugout: [
		wall(box({ x: 64, top: 30, w: 10, base: 52 })),
		roof("M4 90L26 48Q50 40 74 48L96 90Z"),
		wall("M32 90L32 66L50 54L68 66L68 90Z"),
		dark(box({ x: 42, top: 68, w: 16, base: 90 })),
		line("M32 66L50 54L68 66"),
		fine("M18 78L26 70M22 86L30 78M76 70L84 80M72 80L78 88M40 48L60 48"),
	],
	/** Mats lashed over bent poles. */
	matTent: [
		roof("M8 90Q12 42 50 40Q88 42 92 90Z"),
		dark(arch({ cx: 40, base: 90, r: 12, h: 30 })),
		line("M20 56Q50 70 80 56M11 74Q50 86 89 74"),
		fine("M30 47L24 86M60 42L62 88M76 50L80 86"),
	],
	/** A bamboo house under a roof whose ridge ends lift. */
	ridgeHut: [
		wall(box({ x: 20, top: 56, w: 60, base: 90 })),
		roof("M6 62L26 34Q50 44 74 34L94 62Z"),
		line("M26 34L14 22M74 34L86 22M30 62L30 90M70 62L70 90"),
		dark(box({ x: 43, top: 68, w: 14, base: 90 })),
		fine("M36 42L32 60M50 44L50 60M64 42L68 60"),
	],
	/** Cloth stretched over hoops, open at one end. */
	barrelTent: [
		wall("M10 90L10 66Q18 42 40 42L78 42Q94 50 92 90Z"),
		roof("M10 66Q18 42 40 42Q62 46 62 66L62 90L10 90Z"),
		dark(arch({ cx: 36, base: 90, r: 14, h: 34 })),
		line("M62 44Q76 56 76 90M92 66L99 90"),
		fine("M22 52L24 64M46 48L48 62"),
	],
	/** A steep thatch over an oval house of upright canes. */
	palapa: [
		wall("M22 90L22 66Q50 60 78 66L78 90Z"),
		roof("M10 70Q18 30 50 22Q82 30 90 70Q50 58 10 70Z"),
		dark(box({ x: 42, top: 70, w: 16, base: 90 })),
		line("M30 68L30 90M37 66L37 90M63 66L63 90M70 68L70 90M40 24L60 16"),
		fine("M30 36L22 62M50 28L50 58M70 36L78 62"),
	],
	/** Walls of turf under a tented cloth, with crossed gable boards. */
	booth: [
		line("M36 30L16 8M26 30L46 8M64 30L84 8M74 30L54 8"),
		roof("M14 66L32 24L68 24L86 66Z"),
		wall(box({ x: 10, top: 66, w: 80, base: 90 })),
		dark(box({ x: 42, top: 70, w: 16, base: 90 })),
		line("M10 78L42 78M58 78L90 78"),
		fine("M40 30L30 62M54 28L54 62M66 30L76 62"),
	],
	/** A thatch that reaches the ground, over a sunken floor. */
	pitHouse: [
		roof("M6 90Q24 70 32 34L68 34Q76 70 94 90Z"),
		wall("M28 34L38 22L62 22L72 34Z"),
		dark(arch({ cx: 50, base: 90, r: 10, h: 28 })),
		line("M34 22L30 14M66 22L70 14M44 22L44 34M56 22L56 34"),
		fine("M34 44L20 80M42 40L36 60M58 40L64 60M66 44L80 80"),
	],
	/** A low black tent of yak hair, drawn out over poles by long ropes. */
	yakTent: [
		line(
			"M12 40L2 92M88 40L98 92M12 40L20 60M88 40L80 60M12 40L12 90M88 40L88 90",
		),
		roof("M20 60L34 46L66 46L80 60Z"),
		wall("M20 60L80 60L84 90L16 90Z"),
		dark("M42 90L46 62L54 62L58 90Z"),
		line("M30 60L28 90M70 60L72 90M50 46L50 36L62 40L50 42"),
	],
	/** A rounded thatch on posts, open to the breeze. */
	fale: [
		line("M22 62L22 88M40 66L40 88M60 66L60 88M78 62L78 88"),
		wall(box({ x: 14, top: 84, w: 72, base: 92 })),
		roof("M8 66Q14 24 50 22Q86 24 92 66Q50 74 8 66Z"),
		fine("M24 38Q50 30 76 38M16 52Q50 44 84 52M50 22L50 16"),
	],
	/** A shade of brush on posts beside a low dome of earth. */
	ramada: [
		wall("M50 90Q54 56 74 54Q94 56 96 90Z"),
		dark(arch({ cx: 74, base: 90, r: 7, h: 20 })),
		line("M8 90L8 50M30 90L30 52M46 90L46 50"),
		roof("M2 52L6 42L50 40L54 50Z"),
		fine("M8 44L16 34M20 43L26 34M32 42L40 33M44 42L50 36"),
	],
	/** A broad tent of striped cloth on a ridge pole. */
	ridgeTent: [
		line("M50 28L50 18M10 72L2 92M90 72L98 92"),
		wall("M8 74L50 28L92 74L88 90L12 90Z"),
		roof("M28 52L50 28L72 52Z"),
		dark("M38 90L50 56L62 90Z"),
		line("M20 61L34 63M66 63L80 61M8 74L34 76M66 76L92 74"),
	],
	llama: [
		line(legs([30, 40, 58, 68])),
		wall(
			"M24 76Q18 58 34 58L60 58L64 30L62 20L68 24L74 20L74 30L84 36L74 40L74 66Q66 78 24 76Z",
		),
		line("M25 62Q16 66 18 74"),
		fine("M34 64Q40 72 36 76M52 64Q58 70 54 76"),
	],
	horse: [
		line(legs([28, 38, 62, 72])),
		wall(
			"M20 74Q16 56 34 54L60 54L70 30L76 24L78 32L94 46L90 54L78 48L76 72Q50 80 20 74Z",
		),
		line("M21 58Q8 66 12 86"),
		fine("M70 32Q60 40 60 54M66 34L58 46"),
	],
	camel: [
		line(legs([30, 40, 62, 72])),
		wall(
			"M22 74Q18 56 34 52Q38 30 48 50Q56 28 66 52L74 54L80 26L90 22L96 30L86 34L84 62Q80 74 70 74Z",
		),
		line("M22 60Q14 66 16 78"),
		fine("M40 54L44 70M60 54L58 70"),
	],
	cattle: [
		line(legs([26, 36, 64, 74])),
		wall("M18 76L18 56Q30 46 56 50L70 46L84 50L94 66L84 70L76 66L74 76Z"),
		line("M72 48Q64 30 72 26M82 50Q92 34 86 28M18 58Q8 66 10 82"),
		fine("M32 56Q40 66 34 74M54 54Q62 60 58 72"),
	],
	goat: [
		line(legs([30, 40, 60, 68])),
		wall("M24 76L24 60Q40 52 62 58L70 40L80 42L90 54L80 58L74 54L70 76Z"),
		line("M72 40Q64 24 52 28M78 42Q76 26 66 24M24 62L14 52M84 58L82 68"),
	],
	reindeer: [
		line(legs([26, 36, 60, 70])),
		wall("M20 74L20 58Q40 50 60 56L70 40L80 40L92 54L82 58L76 54L72 74Z"),
		line(
			"M74 40Q62 22 68 6M68 22L56 16M66 14L74 6M80 40Q82 22 96 14M83 28L94 30M20 60L12 56",
		),
	],
} satisfies Record<string, Glyph>

export const TRIBAL_CAMP_GLYPHS = { glyphs: GLYPHS }
