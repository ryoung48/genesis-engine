import { FORAGER_LIMIT } from "@/model/history/sim/forager-limit"
import type {
	ForagerLand,
	ForagerLandParams,
	LandChangeParams,
	RealmLand,
} from "@/model/history/sim/nations/placement/forager-land/types"
import { PLACEMENT_FRONTIER } from "@/model/history/sim/nations/placement/frontier"

function track({
	provinces,
	agrarian,
	leaderLevel,
}: ForagerLandParams): ForagerLand {
	const areaKm2 = FORAGER_LIMIT.provinceAreas({ provinces })
	const realms = new Map<number, RealmLand>()
	const farms = (province: number) =>
		PLACEMENT_FRONTIER.capitalEligible({ agrarian, province })
	const changed = ({
		nation,
		provinces: members,
		sign,
	}: LandChangeParams): RealmLand => {
		const land = realms.get(nation)
		let foragerKm2 = land?.foragerKm2 ?? 0
		let agrarianKm2 = land?.agrarianKm2 ?? 0
		for (const province of members)
			if (farms(province)) agrarianKm2 += sign * areaKm2[province]
			else foragerKm2 += sign * areaKm2[province]
		return { foragerKm2, agrarianKm2 }
	}
	return {
		claim: (params) => {
			realms.set(params.nation, changed({ ...params, sign: 1 }))
		},
		release: (params) => {
			realms.set(params.nation, changed({ ...params, sign: -1 }))
		},
		fitsWith: (params) =>
			params.provinces.every(farms) ||
			FORAGER_LIMIT.allows({
				...changed({ ...params, sign: 1 }),
				leaderLevel,
			}),
		fitsWithout: (params) =>
			FORAGER_LIMIT.allows({
				...changed({ ...params, sign: -1 }),
				leaderLevel,
			}),
	}
}

export const PLACEMENT_FORAGER_LAND = { track }
