import type {
	IconPart,
	Parts,
} from "@/ui/genesis/renderer/settlement-icons/architecture/types"
import type { RankMarks } from "@/ui/genesis/renderer/settlement-icons/eras/types"
import { SHAPES } from "@/ui/genesis/renderer/settlement-icons/shapes"
import type { Era } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"

const { box, taper } = SHAPES

const body = (path: string): IconPart => ({ path, fill: "paper" })
const roof = (path: string): IconPart => ({ path, fill: "roof" })
const line = (path: string): IconPart => ({ path, fill: "none" })

const TEMPLE: Parts = [
	body(box({ x: 24, top: 70, w: 52, base: 78 })),
	body(box({ x: 29, top: 46, w: 42, base: 70 })),
	roof("M22 46L50 26L78 46Z"),
	line("M36 50L36 68M45 50L45 68M55 50L55 68M64 50L64 68"),
]
const STEPPED: Parts = [
	body(taper({ x: 20, top: 58, w: 60, base: 78, inset: 6 })),
	body(taper({ x: 30, top: 40, w: 40, base: 58, inset: 5 })),
	body(box({ x: 40, top: 22, w: 20, base: 40 })),
	roof("M36 22L50 10L64 22Z"),
	line("M46 78L48 40M54 78L52 40"),
]
const SIDE_HOUSES: Parts = [
	body("M6 78L6 62L16 52L26 62L26 78Z"),
	body("M74 78L74 62L84 52L94 62L94 78Z"),
]

const ANCIENT: RankMarks = {
	town: TEMPLE,
	city: [...SIDE_HOUSES, ...TEMPLE],
	capital: [...SIDE_HOUSES, ...STEPPED],
}

const chimney = (x: number, top: number): Parts => [
	body(taper({ x, top, w: 12, base: 78, inset: 2 })),
	line(`M${x + 4} ${top - 3}q-2 -8 4 -7q2 -7 7 -2q6 0 3 7`),
]

/** What rises behind the old town of each rank. */
const INDUSTRIAL: RankMarks = {
	town: chimney(74, 28),
	city: [...chimney(8, 30), ...chimney(76, 20)],
	capital: [...chimney(4, 24), ...chimney(17, 36), ...chimney(80, 20)],
}

const block = (x: number, top: number, w: number): Parts => [
	body(box({ x, top, w, base: 78 })),
	line(
		Array.from(
			{ length: Math.floor((70 - top) / 10) },
			(_, k) =>
				`M${x + 4} ${top + 8 + 10 * k}L${x + w - 4} ${top + 8 + 10 * k}`,
		).join(""),
	),
]

const MODERN: RankMarks = {
	town: block(72, 28, 20),
	city: [...block(6, 30, 20), ...block(72, 14, 20)],
	capital: [...block(3, 22, 18), ...block(22, 38, 14), ...block(74, 6, 20)],
}

/** Marks that take the place of a style's own. */
const REPLACED: Partial<Record<Era, RankMarks>> = { ancient: ANCIENT }
/** Buildings that stand behind a style's own mark, which is drawn smaller before them. */
const BEHIND: Partial<Record<Era, RankMarks>> = {
	industrial: INDUSTRIAL,
	modern: MODERN,
}

export const ERA_MARKS = { replaced: REPLACED, behind: BEHIND }
