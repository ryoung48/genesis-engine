import type {
	LandShare,
	LandShareParams,
} from "@/model/society/farming/land-share/types"

function of({ population, wayOfLife, provinces }: LandShareParams): LandShare {
	const share = { forage: 0, farm: 0, herd: 0, people: 0 }
	for (const province of provinces) {
		const people = population.population[province]
		if (!(people > 0)) continue
		share.people += people
		share.forage += people * wayOfLife.forage[province]
		share.farm += people * wayOfLife.farm[province]
		share.herd += people * wayOfLife.herd[province]
	}
	return share
}

/** Herders this large a part of a people make it pastoral. */
const pastoralFrom = 0.4

export const LAND_SHARE = { of, pastoralFrom }
