import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { wall, roof, line, fine, dark } = PARTS

/** Lost ships, lying in the shallows where they struck. */
const GLYPHS = {
	/** A hull heeled over on its side, its mast snapped. */
	hulk: [
		line("M46 66L28 20M28 20L34 30L31 33M19 34L48 24"),
		line("M62 72L90 48M78 58L80 68"),
		wall("M8 44L24 52L36 50L44 62L56 60L92 78L84 90L34 90Q14 74 8 44Z"),
		dark("M40 70L50 68L56 78L48 84L42 80Z"),
		fine("M18 60L36 67M24 72L38 79M60 70L80 80M58 84L74 86"),
		line("M4 90Q14 84 24 90T44 90T64 90T84 90T96 88"),
	],
	/** The bare ribs of a ship long since broken up. */
	ribs: [
		line("M14 88Q6 66 14 50M30 88Q20 56 32 36M48 88Q38 52 52 30"),
		line("M66 88Q58 58 70 40M80 88Q76 68 86 56"),
		wall("M10 88L16 80L82 80L94 72L90 88Z"),
		line("M4 90Q14 84 24 90T44 90T64 90T84 90T96 88"),
	],
	/** The bow of a ship that went down by the stern. */
	sunkBow: [
		line("M62 44L90 14M76 30L72 20"),
		wall("M24 90L40 52L74 30L70 62L62 90Z"),
		roof("M40 52L74 30L73 40L43 60Z"),
		dark("M50 70L56 66L58 74L52 76Z"),
		fine("M38 72L46 70M46 82L62 78"),
		line("M10 90Q20 84 30 90T50 90T70 90T90 90"),
	],
	/** The top of a mast, with what is left of its sail. */
	sunkMast: [
		line("M46 90L56 16M34 40L74 30"),
		wall("M38 42L70 34L66 58L58 52L52 66L48 56L40 62Z"),
		line("M20 90Q30 84 40 90T60 90T80 90"),
	],
	/** Rocks that break the water. */
	reef: [
		wall("M12 88L24 62L34 74L42 58L54 88Z"),
		wall("M56 88L66 70L76 76L86 88Z"),
		fine("M26 68L30 84M44 66L48 82M68 76L72 86"),
		line("M4 90Q14 84 24 90T44 90T64 90T84 90T96 88"),
	],
	/** Casks and planks adrift. */
	flotsam: [
		wall("M18 78Q30 68 42 78Q30 90 18 78Z"),
		line("M27 72L27 85M34 72L34 85"),
		wall("M52 68L86 60L88 66L54 74Z"),
		wall("M56 84L80 88L79 93L55 89Z"),
		line("M8 92Q14 88 20 92M42 92Q48 88 54 92"),
	],
} satisfies Record<string, Glyph>

export const SHIPWRECK_GLYPHS = { glyphs: GLYPHS }
