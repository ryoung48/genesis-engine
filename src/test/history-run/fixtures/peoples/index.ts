import { VEGETATION } from "@/model/climate/classification/vegetation"
import { CLASSIFICATION } from "@/model/geography/terrain/classification"
import { GRAPH_PARTITION } from "@/model/history/sim/graph-partition"
import type { ComputeLanguageAreasParams } from "@/model/history/sim/language-area/types"
import { TRAVEL_COST } from "@/model/history/sim/travel-cost"
import type { TravelEdges } from "@/model/history/sim/travel-cost/types"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import type { GenesisPartition } from "@/model/society/types"
import type {
	AreaLineParams,
	PeoplesLineParams,
	PeoplesProvinceSpec,
	RepeatParams,
} from "@/test/history-run/fixtures/peoples/types"
import { RELIGION_PLACEMENT_FIXTURE } from "@/test/history-run/fixtures/religion-placement"

function repeat({ count, spec }: RepeatParams): PeoplesProvinceSpec[] {
	return Array.from({ length: count }, () => spec)
}

function edges({ provinces, gapsAfter }: PeoplesLineParams): TravelEdges {
	const line = RELIGION_PLACEMENT_FIXTURE.line({
		provinces,
		gapsAfter,
		routes: [],
		leaderLevel: 3,
		seed: 1,
	})
	return TRAVEL_COST.cultureEdges({
		provinces: line.provinces,
		r_xyz: line.r_xyz,
		radiusKm: line.planetRadiusKm,
		topography: Uint8Array.from(provinces, (spec) =>
			CLASSIFICATION.genesisTopographyLabels.indexOf(spec.terrain),
		),
		vegetation: new Uint8Array(provinces.length).fill(
			VEGETATION.biomeLabels.indexOf("grasslands"),
		),
		coastal: line.coastal,
		riverVisible: line.riverVisible,
		wayOfLife: line.wayOfLife,
	})
}

const AREA_START_YEAR = 1000

function areaLine({
	provinces,
	gapsAfter,
	seaRoutes,
}: AreaLineParams): ComputeLanguageAreasParams {
	const line = RELIGION_PLACEMENT_FIXTURE.line({
		provinces: provinces.map(() => ({ kind: "farm" as const })),
		gapsAfter,
		routes: [],
		leaderLevel: 3,
		seed: 1,
	})
	const assignment = Int32Array.from(provinces, (spec) => spec.culture)
	const count = Math.max(...assignment) + 1
	const size = new Int32Array(count)
	for (const culture of assignment) size[culture]++
	const seeds = Int32Array.from({ length: count }, (_, culture) =>
		assignment.indexOf(culture),
	)
	const adjacency = GRAPH_PARTITION.partitionAdjacency({
		count,
		assignment,
		adjOffset: line.provinces.adjOffset,
		adjList: line.provinces.adjList,
	})
	const cultures = {
		assignment,
		seeds,
		count,
		size,
		...adjacency,
	} as GenesisPartition
	const heritageCount = Math.max(...provinces.map((spec) => spec.heritage)) + 1
	const heritages = {
		assignment: Int32Array.from(
			seeds,
			(province) => provinces[province].heritage,
		),
		count: heritageCount,
		colors: new Float32Array(heritageCount * 3).fill(0.5),
	} as GenesisPartition
	return {
		travel: {
			provinces: line.provinces,
			r_xyz: line.r_xyz,
			radiusKm: line.planetRadiusKm,
			topography: line.topography,
			vegetation: line.vegetation,
			coastal: line.coastal,
			riverVisible: line.riverVisible,
			wayOfLife: line.wayOfLife,
		},
		routes: seaRoutes.map(([from, to]) => ({
			fromProvince: from,
			toProvince: to,
			kind: TRANSPORT.ROUTE_SEA,
			pathRegions: [from, to],
		})),
		inhabited: new Uint8Array(provinces.length).fill(1),
		cultures,
		heritages,
		population: line.population.population,
		contactYear: Int32Array.from(provinces, (spec) => spec.contactYear),
		startYear: AREA_START_YEAR,
		seed: 5,
	}
}

export const PEOPLES_FIXTURE = {
	repeat,
	edges,
	areaLine,
	startYear: AREA_START_YEAR,
}
