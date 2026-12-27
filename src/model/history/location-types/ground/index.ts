import type {
	LocationGround,
	LocationGroundParams,
} from "@/model/history/location-types/ground/types"
import { POPULATION } from "@/model/society/population"

const NO_WATER = 0
const WATER = 1

function of({ world }: LocationGroundParams): LocationGround {
	const { mesh, locations, provinces, rivers } = world
	const { count, regionLocation, locationProvince, size } = locations
	const area = new Float64Array(count)
	const worth = new Float64Array(count)
	const homestead = new Int32Array(count).fill(-1)
	const summit = new Int32Array(count).fill(-1)
	const best = new Float64Array(count).fill(-1)
	for (let region = 0; region < mesh.numRegions; region++) {
		const location = regionLocation[region]
		if (location < 0) continue
		const habitability = POPULATION.regionHabitability({
			climateZone: world.climateZones[region],
			vegetation: world.vegetation[region],
			topography: world.topography[region],
			waterAccess:
				world.coastal[region] || rivers.drawn[region] ? WATER : NO_WATER,
		})
		area[location] += mesh.regionArea[region]
		worth[location] += habitability * mesh.regionArea[region]
		if (habitability > best[location]) {
			best[location] = habitability
			homestead[location] = region
		}
		if (
			summit[location] < 0 ||
			world.elevation_km[region] > world.elevation_km[summit[location]]
		)
			summit[location] = region
	}
	const provinceWorth = new Float64Array(provinces.count)
	const provinceSize = new Int32Array(provinces.count)
	for (let location = 0; location < count; location++) {
		provinceWorth[locationProvince[location]] += worth[location]
		provinceSize[locationProvince[location]] += size[location]
	}
	return {
		ruralShare: Float32Array.from(worth, (value, location) => {
			const province = locationProvince[location]
			return provinceWorth[province] > 0
				? value / provinceWorth[province]
				: size[location] / Math.max(1, provinceSize[province])
		}),
		quality: Float32Array.from(worth, (value, location) =>
			area[location] > 0 ? value / area[location] : 0,
		),
		homestead,
		summit,
	}
}

export const LOCATION_GROUND = { of }
