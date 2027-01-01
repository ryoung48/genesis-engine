import type { Era } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type { Glyph } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"

const { wall, roof, line, fine } = PARTS

/** A merchant galley: one square sail, a bank of oars and a high curling stern. */
const GALLEY: Glyph = [
	line("M100 30L100 140M100 36L42 132M100 36L160 128"),
	roof("M52 50L148 50Q164 82 150 112Q100 100 52 112Q66 82 52 50Z"),
	fine("M76 53Q88 80 78 106M100 53Q112 80 102 104M124 53Q136 80 126 106"),
	roof("M100 30L122 35L100 40Z"),
	wall(
		"M18 104Q2 108 10 90Q20 82 26 96Q24 130 46 136L162 136L194 150L164 158Q152 176 120 178L70 178Q26 168 18 104Z",
	),
	line(
		"M34 150L164 150M56 166L36 196M76 168L58 198M96 168L80 198M116 168L102 198M136 168L124 196",
	),
]

/** A steamer with two funnels, and a mast fore and aft. */
const STEAMER: Glyph = [
	line("M38 48L38 130M166 58L166 130M38 52L166 62M38 52L8 136M166 62L194 136"),
	wall("M56 112L150 112L150 136L56 136Z"),
	roof("M68 112L72 66L94 66L94 112ZM108 112L112 68L134 68L134 112Z"),
	line(
		"M72 78L94 78M112 80L134 80M68 124L78 124M92 124L102 124M116 124L126 124",
	),
	fine(
		"M83 60q-6 -18 12 -18q6 -18 24 -8q18 0 14 16M123 62q2 -14 18 -10q14 -8 24 4",
	),
	wall("M8 136L196 136L178 178L34 178Z"),
	line(
		"M18 152L190 152M40 165L46 165M70 165L76 165M100 165L106 165M130 165L136 165M160 165L166 165",
	),
]

/** A container ship, stacked high, with its bridge at the stern. */
const CONTAINER: Glyph = [
	line("M30 60L30 44M186 128L186 106"),
	wall("M14 134L14 60L46 60L46 134Z"),
	line("M20 72L40 72M20 84L40 84"),
	roof("M54 112L166 112L166 134L54 134Z"),
	wall("M60 90L152 90L152 112L60 112Z"),
	roof("M74 68L130 68L130 90L74 90Z"),
	line(
		"M82 112L82 134M110 112L110 134M138 112L138 134M90 90L90 112M122 90L122 112M102 68L102 90",
	),
	wall("M6 134L196 134L182 178L28 178Z"),
	line("M14 156L190 156"),
]

/** What sails the sea routes of an era in place of each style's own ship. */
const SHIPS = {
	ancient: GALLEY,
	industrial: STEAMER,
	modern: CONTAINER,
} satisfies Partial<Record<Era, Glyph>>

export const ERA_SHIPS = { ships: SHIPS }
