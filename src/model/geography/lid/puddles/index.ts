import type { PuddlesParams } from "@/model/geography/lid/puddles/types"
import { SWELLS } from "@/model/geography/lid/swells"
import { SPREAD } from "@/model/shared/spread"

function find({ mesh, heightKm, fromKm2 }: PuddlesParams): number[] {
	return SPREAD.components({
		mesh,
		isMember: (r) => heightKm[r] <= 0,
		canConnect: () => true,
	}).cells.flatMap((cells) => {
		const areaKm2 =
			SWELLS.earthKm ** 2 *
			cells.reduce((sum, r) => sum + mesh.regionArea[r], 0)
		return areaKm2 < fromKm2 ? cells : []
	})
}

export const PUDDLES = { find }
