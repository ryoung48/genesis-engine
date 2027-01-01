import type { TechLevelParams } from "@/model/society/tech-level/types"
import { ANCIENT_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/ancient"
import { INDUSTRIAL_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/industrial"
import { MODERN_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/modern"
import { STONE_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/stone"
import type {
	BuildingParams,
	Era,
	EraDrawings,
} from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import type { HouseKind } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"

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

/** Buildings that an era has not invented yet, and what stands in their place. */
const STAND_INS: Partial<Record<Era, Partial<Record<HouseKind, HouseKind>>>> = {
	stone: {
		theatre: "arena",
		bathhouse: "long",
		university: "keep",
		park: "abbey",
		shipyard: "skiff",
		greatTemple: "cathedral",
	},
	ancient: { windmill: "gable", greatTemple: "cathedral" },
}

/** All that industry changes far from any town. Its factories and blocks of flats stay in the towns. */
const RENEWED: ReadonlySet<HouseKind> = new Set(["gable", "gableLeft", "skiff"])

/** The era that a building between the towns shows. */
const inCountry = ({ era, kind }: BuildingParams): Era =>
	(era === "industrial" || era === "modern") && !RENEWED.has(kind)
		? "traditional"
		: era

const builtAs = ({ era, kind }: BuildingParams): HouseKind =>
	STAND_INS[era]?.[kind] ?? kind

function of({ techLevel }: TechLevelParams): Era {
	let era = STARTS[0][1]
	for (const [from, next] of STARTS) if (techLevel >= from) era = next
	return era
}

export const ERA_GLYPHS = { of, builtAs, inCountry, drawings: DRAWINGS }
