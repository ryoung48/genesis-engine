import type { TechLevelParams } from "@/model/society/tech-level/types"
import { ANCIENT_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/ancient"
import { INDUSTRIAL_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/industrial"
import { MODERN_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/modern"
import { STONE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/stone"
import type {
	Era,
	EraDrawings,
} from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"

/** The tech level from which each era builds. */
const STARTS: readonly [number, Era][] = [
	[0, "stone"],
	[1, "ancient"],
	[3, "traditional"],
	[5.4, "industrial"],
	[6.5, "modern"],
]

const DRAWINGS: Record<Era, EraDrawings> = {
	stone: STONE_GLYPHS.glyphs,
	ancient: ANCIENT_GLYPHS.glyphs,
	traditional: {},
	industrial: INDUSTRIAL_GLYPHS.glyphs,
	modern: MODERN_GLYPHS.glyphs,
}

function of({ techLevel }: TechLevelParams): Era {
	let era = STARTS[0][1]
	for (const [from, next] of STARTS) if (techLevel >= from) era = next
	return era
}

export const ERA_GLYPHS = { of, drawings: DRAWINGS }
