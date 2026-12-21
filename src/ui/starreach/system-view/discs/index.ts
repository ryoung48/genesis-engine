import { TABLES } from "@/model/starreach/tables"
import { uiStarreach } from "@/ui/components/tokens"
import type { DiscPlan, PlanParams } from "./types"

const CLASSES = new Map(
	TABLES.planetClasses().classes.map((row) => [row.id, row]),
)

function isStar(classId: string): boolean {
	return CLASSES.get(classId)?.isStar === true
}

function plan({ classId, size, ring }: PlanParams): DiscPlan {
	const star = isStar(classId)
	const kind = star
		? "star"
		: classId === "gas-giant"
			? "gas-giant"
			: CLASSES.get(classId)?.isAsteroid
				? "asteroid"
				: "planet"
	const { disc, scene, planetClass } = uiStarreach
	const scale =
		classId === "star-brown-dwarf" ? disc.dwarfScale : disc.entityScale[kind]
	const radius = Math.max(
		disc.minimumRadius,
		((disc.referenceRadius * scale) / disc.entityScale.planet) *
			((size || disc.referenceSize) / disc.referenceSize),
	)
	const colors: Record<string, string> = star
		? scene.starFamilyColors
		: planetClass
	return {
		kind,
		radius,
		center:
			colors[classId] ??
			(star ? scene.starColor : uiStarreach.map.unclaimedColor),
		ring: ring > 0 && !star,
	}
}

export const DISCS = { plan, isStar }
