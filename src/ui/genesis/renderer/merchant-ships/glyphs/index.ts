import type {
	BattenedSail,
	SquareSail,
} from "@/ui/genesis/renderer/merchant-ships/glyphs/types"
import { PARTS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/parts"
import type {
	Glyph,
	GlyphPart,
} from "@/ui/genesis/renderer/settlement-sprawl/glyphs/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const { wall, roof, line, fine } = PARTS

const square = ({ x, top, w, h, belly }: SquareSail): GlyphPart =>
	roof(
		`M${x} ${top}L${x + w} ${top}Q${x + w + 2 * belly} ${top + h * 0.5} ${x + w + belly * 0.4} ${top + h}Q${x + w / 2 + belly} ${top + h - belly} ${x + belly * 0.4} ${top + h}Q${x + 1.4 * belly} ${top + h * 0.5} ${x} ${top}Z`,
	)

/** The cloths that a square sail is sewn from. */
const seams = ({ x, top, w, h, belly }: SquareSail): GlyphPart =>
	fine(
		[0.25, 0.5, 0.75]
			.map((share) => {
				const at = x + w * share
				return `M${at} ${top + 3}Q${at + 1.7 * belly} ${top + h * 0.5} ${at + belly * 0.6} ${top + h - belly * 0.7}`
			})
			.join(""),
	)

const battened = ({
	x,
	top,
	w,
	h,
	belly,
	battens,
}: BattenedSail): GlyphPart[] => [
	roof(
		`M${x + 0.22 * w} ${top}Q${x + 0.7 * w} ${top - belly} ${x + w} ${top + 0.14 * h}Q${x + w + belly} ${top + 0.6 * h} ${x + w} ${top + h}L${x} ${top + h}Q${x - 0.02 * w} ${top + 0.5 * h} ${x + 0.22 * w} ${top}Z`,
	),
	line(
		Array.from({ length: battens }, (_, k) => {
			const share = (k + 1) / (battens + 1)
			const y = top + h * share
			const left = x + 0.22 * w * (1 - share) ** 2
			return `M${left + 2} ${y}L${x + w + belly * 0.45} ${y + 0.08 * h * (1 - share)}`
		}).join(""),
	),
]

const SEA = fine(
	"M2 187Q12 180 22 187M28 192Q40 185 52 192M150 192Q162 185 174 192M178 187Q188 180 198 187",
)

const GABLED = [
	{ x: 84, top: 30, w: 44, h: 22, belly: 5 },
	{ x: 72, top: 60, w: 62, h: 54, belly: 9 },
	{ x: 140, top: 66, w: 32, h: 42, belly: 6 },
]
const CORBITA = { x: 56, top: 42, w: 78, h: 64, belly: 9 }
const LODYA = [
	{ x: 44, top: 46, w: 46, h: 68, belly: 7 },
	{ x: 112, top: 32, w: 52, h: 80, belly: 8 },
]
const MAT_BOAT = { x: 74, top: 32, w: 60, h: 76, belly: 7 }
const MTEPE = { x: 66, top: 26, w: 70, h: 92, belly: 7 }
const BARGE = { x: 92, top: 30, w: 66, h: 76, belly: 9 }
const REED = { x: 62, top: 26, w: 76, h: 74, belly: 8 }
const KNARR = { x: 56, top: 26, w: 82, h: 84, belly: 10 }
const FERRY = { x: 62, top: 38, w: 62, h: 62, belly: 8 }

/** Ocean-going merchant ships of each style, bow to the right, floating on the line at 184 of a drawing 200 wide. */
const SHIPS: Record<SettlementStyle, Glyph> = {
	// A carrack, with three masts and high castles.
	gabled: [
		line("M46 46L46 140M102 14L102 140M154 52L154 140M168 128L196 98"),
		line("M102 24L40 126M102 24L154 128M154 62L192 102"),
		...GABLED.flatMap((sail) => [square(sail), seams(sail)]),
		roof("M28 108L62 54Q72 82 60 112Q46 102 28 108Z"),
		roof("M102 14L122 18L102 23ZM154 52L168 55L154 60Z"),
		wall(
			"M10 100L48 104L50 134L140 136L144 114L184 108Q182 150 158 178Q100 190 44 178Q16 150 10 100Z",
		),
		line(
			"M13 117L49 120M143 126L181 121M20 142Q100 156 174 142M30 162Q100 174 166 162",
		),
		fine(
			"M20 104L21 116M30 105L31 117M40 106L41 118M154 115L155 124M166 113L167 122M68 144L68 150M90 146L90 152M112 146L112 152M134 145L134 151",
		),
	],
	// A round grain ship, with a swan's neck at the stern and a small sail over the bow.
	mediterranean: [
		line("M94 20L94 140M150 136L178 78"),
		line("M94 30L36 130M94 30L154 132"),
		square(CORBITA),
		seams(CORBITA),
		roof("M78 40L94 22L110 40Z"),
		square({ x: 158, top: 80, w: 30, h: 28, belly: 4 }),
		wall("M36 132L36 110L66 110L66 134Z"),
		roof("M30 112L51 98L72 112Z"),
		wall(
			"M34 84Q18 74 12 90Q8 104 20 110Q26 136 44 138L146 138Q172 136 186 114L194 118Q186 166 148 180Q100 188 56 180Q12 166 10 116Q2 92 14 80Q28 70 38 82Z",
		),
		line("M22 142Q100 158 184 140M32 162Q100 174 168 162M40 134L22 190"),
		fine(
			"M46 118L46 128M56 118L56 128M70 138L70 148M90 138L90 150M110 138L110 150M130 138L130 148M60 78Q94 84 138 78",
		),
	],
	// A northern sea boat, with two sails and a plank cabin.
	onion: [
		line("M68 28L68 140M138 14L138 140"),
		line("M68 36L22 124M138 22L90 130M138 22L184 122"),
		...LODYA.flatMap((sail) => [square(sail), seams(sail)]),
		roof("M138 14L158 18L138 23Z"),
		wall("M84 140L84 120L116 120L116 140Z"),
		roof("M78 122L90 106L110 106L122 122Z"),
		wall(
			"M8 106Q14 132 36 138L164 138Q184 132 192 104L198 110Q194 160 160 180Q100 188 40 180Q6 160 2 110Z",
		),
		line(
			"M10 128Q34 152 100 152Q166 152 190 128M20 152Q46 168 100 168Q154 168 180 152M95 138L95 128L105 128L105 138",
		),
		fine(
			"M40 139L38 150M62 139L61 152M126 139L126 152M148 139L149 150M52 154L51 166M78 154L78 168M116 154L116 168M144 154L145 166",
		),
	],
	// A great dhow, with two long yards and a carved stern.
	domed: [
		line("M76 40L84 140M142 34L138 140M170 130L198 110"),
		roof("M10 112L96 10Q110 72 82 124Q46 106 10 112Z"),
		roof("M94 112L172 20Q184 76 158 122Q128 106 94 112Z"),
		fine(
			"M30 106L86 32M50 106L94 46M68 112L98 64M112 106L164 40M130 108L170 54M146 114L174 74",
		),
		wall(
			"M6 104L46 108L52 134L150 136L192 116Q184 158 154 180Q100 188 48 180Q24 168 20 146Z",
		),
		roof("M4 92L46 96L48 108L8 105Z"),
		line("M12 120L48 122M20 146Q100 158 182 138M34 164Q100 174 168 162"),
		fine(
			"M16 108L18 118M26 109L28 119M36 110L38 120M70 142L70 148M92 143L92 149M114 143L114 149M136 142L136 148",
		),
	],
	// A sewn river trader, with a patched sail over mat cabins.
	mudbrick: [
		line("M100 20L100 140M34 90L14 190"),
		line("M100 28L46 126M100 28L160 126"),
		square(MAT_BOAT),
		seams(MAT_BOAT),
		fine("M78 58L142 58M80 82L140 82"),
		roof("M30 140L30 122Q52 96 76 122L76 140Z"),
		roof("M124 140L124 124Q144 102 166 124L166 140Z"),
		line(
			"M42 112L42 140M53 109L53 140M64 112L64 140M135 114L135 140M145 112L145 140M155 114L155 140",
		),
		wall(
			"M2 110Q20 138 52 140L148 140Q180 138 198 106Q196 154 158 178Q100 188 42 178Q6 156 2 110Z",
		),
		line("M14 140Q50 158 100 158Q150 158 188 138"),
		fine(
			"M30 148L38 160M46 152L54 164M62 155L70 167M78 156L86 168M94 157L102 169M110 157L118 169M126 156L134 168M142 154L150 166M158 150L166 162",
		),
	],
	// A sewn ship, with a tall mat sail and a long raking prow.
	thatched: [
		line("M102 12L102 140M30 96L10 190"),
		line("M102 18L36 128M102 18L172 122"),
		square(MTEPE),
		fine(
			"M78 30L86 114M92 30L102 112M106 30L118 112M122 30L132 114M72 46L144 46M76 66L150 66M78 86L150 86",
		),
		roof("M28 138L34 114L68 114L76 138Z"),
		fine("M38 116L36 136M48 116L48 136M58 116L60 136"),
		wall(
			"M10 112Q22 138 48 140L140 140Q170 132 198 84Q196 146 160 178Q100 188 48 178Q14 156 10 112Z",
		),
		line("M20 144Q60 158 104 158Q156 156 188 126"),
		fine(
			"M40 150L40 158M56 154L56 162M72 156L72 164M88 157L88 165M104 157L104 165M120 156L120 164M136 153L136 161M152 148L152 156",
		),
		wall("M181 118a5 5 0 1 1 -0.1 0Z"),
	],
	// An ocean junk, with four battened sails and a high stern.
	pagoda: [
		line("M28 54L28 120M66 22L66 130M118 8L118 136M166 42L170 130"),
		...battened({ x: 8, top: 60, w: 32, h: 44, belly: 4, battens: 3 }),
		...battened({ x: 42, top: 30, w: 44, h: 84, belly: 6, battens: 5 }),
		...battened({ x: 90, top: 18, w: 54, h: 102, belly: 7, battens: 6 }),
		...battened({ x: 150, top: 52, w: 34, h: 58, belly: 5, battens: 4 }),
		roof("M118 8L136 11L118 16Z"),
		wall(
			"M4 104L44 110L50 132L154 134L160 118L192 110Q190 152 164 180L46 180Q16 158 4 104Z",
		),
		line(
			"M9 120L47 124M157 130L188 126M20 148Q100 158 182 146M34 166Q100 174 172 164",
		),
		fine(
			"M16 108L18 119M26 110L28 121M36 111L38 122M66 142L74 142M88 144L96 144M110 144L118 144M132 143L140 143",
		),
	],
	// A three-masted trader, with tall narrow sails and jars on deck.
	indic: [
		line("M52 18L52 140M98 8L98 140M144 18L144 140M172 132L196 104"),
		square({ x: 32, top: 26, w: 32, h: 84, belly: 5 }),
		square({ x: 78, top: 16, w: 34, h: 94, belly: 6 }),
		square({ x: 124, top: 26, w: 32, h: 84, belly: 5 }),
		fine(
			"M42 30Q50 68 46 104M54 30Q62 68 58 104M88 20Q98 62 94 104M100 20Q110 62 106 104M134 30Q142 68 138 104M146 30Q154 68 150 104",
		),
		roof("M98 8L116 11L98 16Z"),
		wall("M12 128L12 104L44 104L44 134Z"),
		roof("M4 106L16 90L44 90L54 106Z"),
		wall(
			"M66 140Q58 126 66 122L74 122Q82 126 74 140ZM86 140Q78 126 86 122L94 122Q102 126 94 140ZM106 140Q98 126 106 122L114 122Q122 126 114 140Z",
		),
		wall(
			"M6 118Q16 136 38 138L152 138Q176 134 194 108Q194 152 158 180Q100 188 44 180Q10 158 6 118Z",
		),
		line(
			"M14 144Q100 160 186 138M30 164Q100 174 170 162M28 110L28 126M30 142L14 192",
		),
		wall("M166 150a6 5 0 1 1 -0.1 0Z"),
	],
	// An outrigger ship, with canted sails on tripod masts.
	stilted: [
		line(
			"M60 34L50 140M60 34L74 140M132 24L120 140M132 24L148 140M170 130L196 96",
		),
		roof("M14 66L84 28L96 88L28 122Z"),
		roof("M84 58L160 12L176 78L102 116Z"),
		roof("M176 104L196 92L198 116L184 126Z"),
		fine(
			"M32 57L45 113M49 48L62 104M66 38L79 96M103 47L120 106M122 35L139 96M141 24L158 87",
		),
		wall("M78 140L78 122L112 122L112 140Z"),
		roof("M68 124Q90 118 82 108L108 108Q102 118 122 124Z"),
		wall(
			"M4 96Q14 132 44 138L156 138Q184 130 196 92Q200 148 160 174Q100 182 42 174Q2 150 4 96Z",
		),
		line(
			"M14 140Q60 154 100 154Q140 154 186 138M22 186L178 186M26 192L174 192M52 156L44 192M84 158L80 192M116 158L120 192M148 156L156 192",
		),
		fine(
			"M30 148L36 160M58 154L64 166M90 156L96 168M126 155L132 167M158 149L164 161",
		),
	],
	// A broad barge, with felt tents on deck and one great sail.
	yurt: [
		line("M122 14L122 140M30 92L10 190"),
		line("M122 22L72 128M122 22L180 130"),
		square(BARGE),
		seams(BARGE),
		roof("M122 14L146 20L122 28Z"),
		wall("M22 138L22 118L62 118L62 138Z"),
		roof("M16 120Q20 94 42 90Q64 94 68 120Z"),
		wall("M74 138L74 122L104 122L104 138Z"),
		roof("M69 124Q73 104 89 101Q105 104 109 124Z"),
		line(
			"M37 138L37 124L47 124L47 138M84 138L84 127L94 127L94 138M20 110Q42 102 64 110",
		),
		wall("M6 120L18 138L176 138L194 112Q194 156 168 178L36 178Q10 158 6 120Z"),
		line("M14 150L188 148M26 166L178 166"),
		fine(
			"M40 138L40 150M70 138L70 150M100 138L100 150M130 138L130 149M160 138L160 148M54 151L54 166M86 151L86 166M118 151L118 166M150 150L150 166",
		),
	],
	// A great ship of bundled reeds, with a two-legged mast and a reed cabin.
	pyramid: [
		line("M78 14L62 142M122 14L138 142M70 14L130 14M30 94L12 190"),
		line("M100 16L24 120M100 16L178 120"),
		square(REED),
		fine(
			"M70 44L148 44M74 62L152 62M74 80L150 80M84 30L94 94M100 30L112 92M116 30L128 94",
		),
		wall("M72 142L72 118L128 118L128 142Z"),
		roof("M64 120Q100 98 136 120Z"),
		wall(
			"M10 66Q8 120 44 142L156 142Q192 120 188 60L198 70Q206 152 158 178Q100 186 42 178Q-6 152 2 74Z",
		),
		line(
			"M24 130L14 146M42 142L36 174M62 144L60 180M82 144L81 182M102 144L102 182M122 144L123 182M142 144L145 179M162 138L172 168M178 126L190 142",
		),
		fine(
			"M30 158Q100 168 172 158M82 120L82 140M94 120L94 140M106 120L106 140M118 120L118 140",
		),
	],
	// A great carved canoe, with two mat sails and bales amidships.
	lodge: [
		line("M70 24L72 142M128 24L126 142"),
		square({ x: 44, top: 36, w: 46, h: 76, belly: 6 }),
		square({ x: 104, top: 36, w: 46, h: 76, belly: 6 }),
		fine(
			"M46 56L98 56M48 76L100 76M48 94L98 94M106 56L158 56M108 76L160 76M108 94L158 94",
		),
		wall("M84 142L84 126L100 126L100 142ZM100 142L100 130L116 130L116 142Z"),
		line("M30 120L18 190M48 124L38 190M158 124L166 190"),
		wall(
			"M8 92L24 100Q28 138 54 142L146 142Q172 136 176 92L194 72L198 88Q196 154 158 178Q100 186 42 178Q8 158 8 92Z",
		),
		line("M22 138Q60 156 100 156Q150 156 184 130M176 104L192 96"),
		fine(
			"M40 160L50 168L60 160L70 170L80 162L90 172L100 162L110 172L120 162L130 170L140 160L150 168L160 158",
		),
		wall("M182 112a5 5 0 1 1 -0.1 0Z"),
	],
	// A knarr, deep and broad, with a striped sail and cargo amidships.
	norse: [
		line("M98 10L98 140"),
		line("M98 18L18 112M98 18L184 110"),
		square(KNARR),
		line(
			"M70 28Q86 68 76 106M84 28Q100 68 92 102M98 28Q114 68 108 102M112 28Q128 68 124 104M126 28Q142 68 138 108",
		),
		wall("M66 140L66 124L84 124L84 140ZM84 140L84 128L100 128L100 140Z"),
		roof("M104 140Q106 122 118 122Q130 122 132 140Z"),
		wall(
			"M4 78Q-2 62 14 62Q20 70 14 78Q16 128 50 138L150 138Q182 128 184 74Q182 58 192 54Q202 60 194 72Q204 148 158 178Q100 188 42 178Q-4 150 4 78Z",
		),
		line(
			"M14 122Q40 154 100 154Q160 154 188 120M24 148Q52 170 100 170Q148 170 178 146M34 130L20 190",
		),
		fine("M60 156L62 164M84 158L85 167M110 158L110 168M136 156L134 165"),
	],
	// A licensed sea trader, with two mat sails, a topsail and a slanting sail aft.
	japanese: [
		line("M30 62L30 124M92 10L92 138M148 32L148 138M170 130L198 100"),
		roof("M8 112L48 48Q56 84 42 114Q26 106 8 112Z"),
		square({ x: 78, top: 14, w: 34, h: 20, belly: 4 }),
		...battened({ x: 62, top: 42, w: 56, h: 78, belly: 6, battens: 5 }),
		...battened({ x: 130, top: 42, w: 40, h: 74, belly: 5, battens: 5 }),
		wall("M12 124L12 108L50 108L50 128Z"),
		roof("M2 110Q16 106 22 94L42 94Q48 106 62 110Z"),
		wall(
			"M6 116L52 122L56 136L152 136L160 122L194 112Q188 156 160 180L48 180Q20 160 6 116Z",
		),
		line("M14 136L54 140M160 134L188 128M28 156Q100 164 178 152"),
		fine(
			"M62 138L62 147M74 138L74 148M86 138L86 148M98 138L98 148M110 138L110 148M122 138L122 148M134 138L134 148M146 138L146 147M22 110L22 122M32 110L32 123M42 110L42 124",
		),
	],
	// A two-storeyed lake ship, with prayer flags from its mast.
	tibetan: [
		line("M94 12L94 120M94 14Q44 54 12 112M94 14Q146 50 186 104"),
		roof(
			"M78 28L68 36L82 42ZM58 46L48 56L62 62ZM40 66L31 78L45 82ZM24 88L16 100L30 104ZM114 30L126 38L112 46ZM136 48L147 57L133 63ZM156 68L166 78L152 82ZM172 86L181 97L167 102Z",
		),
		square(FERRY),
		seams(FERRY),
		wall("M38 138L38 110L136 110L136 138Z"),
		roof("M26 112Q40 108 48 98L126 98Q134 108 148 112Z"),
		line(
			"M52 138L52 122L62 122L62 138M76 122L76 130L86 130L86 122ZM100 122L100 130L110 130L110 122ZM122 138L122 114",
		),
		wall(
			"M8 96Q2 84 16 82Q24 88 18 98L26 138L166 138L182 92Q180 78 192 76Q200 84 192 94Q194 154 164 178L36 178Q10 156 8 96Z",
		),
		line("M18 150L184 148M28 165L176 164"),
		fine(
			"M46 139L46 150M74 139L74 150M102 139L102 149M130 139L130 149M158 139L158 148M60 151L60 164M88 151L88 164M116 150L116 164M144 150L144 164",
		),
	],
	// A voyaging double canoe, with a house between two crab-claw sails.
	polynesian: [
		line("M62 142L54 30M140 142L146 40"),
		roof("M66 136Q-6 88 20 10Q52 64 100 24Q108 88 66 136Z"),
		roof("M144 136Q92 96 108 36Q134 76 180 42Q190 98 144 136Z"),
		fine(
			"M62 124Q24 82 24 30M66 124Q56 84 54 54M70 122Q92 84 94 38M140 124Q114 90 114 54M144 124Q138 94 140 70M148 122Q172 90 174 56",
		),
		wall("M82 146L82 128L120 128L120 146Z"),
		roof("M74 130Q101 104 128 130Z"),
		wall(
			"M4 112Q24 146 60 146L140 146Q176 146 196 108Q194 148 158 162L42 162Q10 150 4 112Z",
		),
		wall(
			"M12 142Q34 164 62 164L138 164Q168 164 190 140Q186 174 154 184L46 184Q18 176 12 142Z",
		),
		line("M30 148L30 162M170 148L170 162"),
		fine(
			"M44 172L52 178L60 172L68 178L76 172L84 178L92 172L100 178L108 172L116 178L124 172L132 178L140 172L148 178",
		),
	],
}

export const MERCHANT_GLYPHS = { ships: SHIPS, sea: SEA }
