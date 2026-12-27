import { LOCATION_TYPES } from "@/model/history/location-types"
import type { LocationWorld } from "@/model/history/location-types/types"
import { TECH_LEVEL } from "@/model/society/tech-level"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"
import { displayYear, getWayOfLife } from "@/ui/genesis/shared/farming-display"
import type {
	FormStyles,
	LocationBase,
	LocationDisplay,
	LocationDisplayParams,
	LocationSiteSet,
	MeanSpacingParams,
	RankedSite,
} from "@/ui/genesis/shared/location-display/types"
import { SETTLEMENT_STYLES } from "@/ui/genesis/shared/settlement-styles"

const CAPITAL_RANK = 0
const CAPITAL_SCALE = 1.9

const STYLES: FormStyles = {
	metropolis: { kind: "town", scale: 2.1, reach: "world", rank: 1 },
	city: { kind: "town", scale: 1.75, reach: "world", rank: 1 },
	town: { kind: "town", scale: 1.5, reach: "world", rank: 1 },
	temple: { kind: "temple", scale: 1.8, reach: "province", rank: 2 },
	monastery: { kind: "monastery", scale: 1.8, reach: "province", rank: 2 },
	shrine: { kind: "shrine", scale: 1.8, reach: "province", rank: 2 },
	keep: { kind: "keep", scale: 1.5, reach: "province", rank: 2 },
	castle: { kind: "castle", scale: 1.8, reach: "province", rank: 2 },
	citadel: { kind: "citadel", scale: 2.1, reach: "province", rank: 2 },
	outpost: { kind: "outpost", scale: 1.5, reach: "province", rank: 2 },
	fort: { kind: "fort", scale: 1.8, reach: "province", rank: 2 },
	fortress: { kind: "fortress", scale: 2.1, reach: "province", rank: 2 },
	tribal_camp: { kind: "tribal_camp", scale: 1.5, reach: "province", rank: 2 },
	tribal_stronghold: {
		kind: "tribal_stronghold",
		scale: 1.8,
		reach: "province",
		rank: 2,
	},
	small_town: { kind: "small_town", scale: 1.1, reach: "province", rank: 3 },
	village: { kind: "village", scale: 0.8, reach: "location", rank: 4 },
	hamlet: { kind: "hamlet", scale: 0.6, reach: "location", rank: 5 },
	wild: { kind: "wild", scale: 0.7, reach: "location", rank: 6 },
}

const bases = new WeakMap<SerializedGenesisWorld, LocationBase | null>()

function createBase(world: SerializedGenesisWorld): LocationBase | null {
	const {
		provinces,
		locations,
		settlementRegions,
		holySites,
		religionTypes,
		religionFamilies,
		cultureTraditions,
	} = world
	if (
		!provinces ||
		!locations ||
		!settlementRegions ||
		!holySites ||
		!religionTypes ||
		!religionFamilies ||
		!cultureTraditions
	)
		return null
	const located: LocationWorld = {
		mesh: world.mesh,
		elevation_km: world.elevation_km,
		climateZones: world.climateZones,
		vegetation: world.vegetation,
		topography: world.topography,
		coastal: world.coastal,
		rivers: world.rivers,
		seed: world.params.seed,
		provinces,
		locations,
		settlementRegions,
		holySites,
		religionTypes,
		religionFamilies,
		cultureTraditions,
	}
	return {
		world: located,
		ground: LOCATION_TYPES.ground({ world: located }),
		elevation: world.elevation,
		stylesAt: (frame) =>
			SETTLEMENT_STYLES.byProvince({ world, frame, heritageByCulture: null }),
	}
}

function baseOf(world: SerializedGenesisWorld): LocationBase | null {
	const known = bases.get(world)
	if (known !== undefined) return known
	const base = createBase(world)
	bases.set(world, base)
	return base
}

function of({ world, frame }: LocationDisplayParams): LocationDisplay | null {
	const wayOfLife = getWayOfLife({
		world,
		year: displayYear({ world, timeMs: frame.timeMs }),
	})
	const base = baseOf(world)
	if (!base || !wayOfLife) return null
	return {
		...base,
		frame,
		types: LOCATION_TYPES.assign({
			world: base.world,
			ground: base.ground,
			frame,
			wayOfLife,
			leaderLevel: TECH_LEVEL.leaderOrDefault({
				target: world.params.targetTechLevel,
			}),
		}),
	}
}

function meanSpacing({ world, count }: MeanSpacingParams): number {
	const { regionArea } = world.mesh
	let land = 0
	let sphere = 0
	world.locations.regionLocation.forEach((location, region) => {
		sphere += regionArea[region]
		if (location >= 0) land += regionArea[region]
	})
	return Math.sqrt((4 * Math.PI * land) / sphere / Math.max(1, count))
}

function sites({
	world,
	frame,
	types,
	elevation,
	stylesAt,
}: LocationDisplay): LocationSiteSet {
	const { provinces, locations, settlementRegions, mesh } = world
	const capitals = new Set(
		Array.from(
			frame.nations.values(),
			({ capitalProvince }) => capitalProvince,
		),
	)
	const styleOf = stylesAt(frame)
	const ranked: RankedSite[] = []
	for (let location = 0; location < locations.count; location++) {
		const { form, type } = LOCATION_TYPES.entryOf({ types, location })
		const style = STYLES[form]
		if (!style) continue
		const province = locations.locationProvince[location]
		const region = types.site[location]
		const capital = type === "town" && capitals.has(province)
		ranked.push({
			location,
			province,
			region,
			icon: {
				kind: capital ? "capital" : style.kind,
				walled: types.walled[location] === 1,
				sacred: type === "town" && types.sacredTo[location] >= 0,
				style: styleOf(province),
				scale: capital ? Math.max(style.scale, CAPITAL_SCALE) : style.scale,
			},
			reach: style.reach,
			named:
				style.reach !== "location" && region === settlementRegions[province],
			rank: capital ? CAPITAL_RANK : style.rank,
			people: frame.provincePopulationUrban[province],
		})
	}
	ranked.sort((a, b) => a.rank - b.rank || b.people - a.people)
	return {
		r_xyz: mesh.r_xyz,
		elevation,
		spacing: {
			province: meanSpacing({ world, count: provinces.count }),
			location: meanSpacing({ world, count: locations.count }),
		},
		sites: ranked,
	}
}

export const LOCATION_DISPLAY = { of, sites }
