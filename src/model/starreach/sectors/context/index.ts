import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { BRANCH_OFFICE_FOOTPRINT } from "@/model/starreach/branch-offices/footprint"
import { COLONY } from "@/model/starreach/colonies"
import { ZONES } from "@/model/starreach/colonies/zones"
import type { ColonyContext, EmpireContext } from "@/model/starreach/conditions/types"
import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { STATIONS } from "@/model/starreach/territory/stations"
import type { ContextParams, EmpireParams } from "@/model/starreach/sectors/context/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { WORLD_DISTRICTS } from "@/model/starreach/worlds/districts"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"

function empireOf({ state, empire }: EmpireParams): EmpireContext {
	const base = EMPIRE_TYPES.context({
		species: state.species[empire]!,
		government: state.governments[empire]!,
		origin: state.empireTypes[empire]!.origin,
	})
	return {
		...base,
		monthlyIncome: state.stockpiles[empire]?.net ?? {},
		techs: state.techs[empire] ?? [],
		policyFlags: state.policies[empire]?.flags ?? [],
		ascensionPerks: state.traditions[empire]?.perks ?? [],
		traditions: state.traditions[empire]?.marks ?? [], // M46: has-tradition guards on colony rows (psi-corps)
		flags: state.flags[empire] ?? {}, // M50
		ownedPlanets: state.colonies.filter((colony) => colony.empire === empire).length, // M50: colonies, the planets the sector rules count
		yearsPassed: Math.floor(state.day / PROGRESSION.DAYS_PER_YEAR), // M50
	}
}

function of({ state, colony }: ContextParams): ColonyContext {
	const record = SECTOR_RECORDS.ofColony({ state, colony: colony.id })
	const pops = COLONY.totalPops({ groups: colony.groups })
	return {
		kind: "colony",
		empire: empireOf({ state, empire: colony.empire }),
		isCapital: SECTOR_RECORDS.coreOf({ state, empire: colony.empire })?.capital === colony.id,
		homeworld: state.worlds.bodies.homeEmpire[colony.body]! >= 0,
		capitalTier: colony.capitalTier,
		planetClass: state.worlds.bodies.classId[colony.body]!,
		climate: WORLD_DISTRICTS.climate({ classId: state.worlds.bodies.classId[colony.body]! }),
		districtSets: [WORLD_DISTRICTS.districtSet({ classId: state.worlds.bodies.classId[colony.body]! })].filter((set) => set !== "standard"),
		districts: colony.districts,
		unclearedBlockers: state.worlds.deposits.blockers[colony.body]!.length,
		zones: Object.values(colony.zones).filter((zone) => zone !== ""),
		buildings: colony.buildings.map((building) => building.id),
		features: state.worlds.features.features[colony.body] ?? [],
		deposits: state.worlds.deposits.deposits[colony.body] ?? [],
		systemResources: STATIONS.systemResources({ state, system: state.worlds.bodies.system[colony.body]! }),
		size: state.worlds.bodies.size[colony.body]!,
		designation: record?.designation ?? "",
		holdings: BRANCH_OFFICE_FOOTPRINT.holdings({ state, colony: colony.id }),
		modifiers: (record?.modifiers ?? []).map((modifier) => modifier.id),
		ownerModifiers: state.colonies
			.filter((other) => other.empire === colony.empire)
			.flatMap((other) => (SECTOR_RECORDS.ofColony({ state, colony: other.id })?.modifiers ?? []).map((modifier) => modifier.id)),
		hasSlaves: state.colonies.some((other) => other.empire === colony.empire && other.groups.some((group) => group.stratum === "slave")),
		constructing: colony.queue.some((item) => item.kind === "building"),
		popAmount: pops,
		freeHousing: COLONY.housing({ state, colony: colony.id }) - pops,
		freeAmenities: colony.stability.amenities - colony.stability.use,
		crime: colony.stability.crime,
		devastation: DEVASTATION.of({ state, colony: colony.id }),
		freeJobs: colony.report.openJobs,
		freeDistrictSlots: COLONY.freeSlots({ state, colony: colony.id }),
		freeBuildingSlots: ZONES.freeBuildingSlots({ colony }),
		openJobs: Object.entries(colony.report.capacity)
			.filter(([job, capacity]) => capacity > colony.report.filled[job as keyof typeof colony.report.filled])
			.map(([job]) => job),
	}
}

export const COLONY_CONTEXT = { of, empireOf }
