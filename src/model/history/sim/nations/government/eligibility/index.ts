import type {
	AssignmentEligibilityParams,
	FamilyEligibilityParams,
	SeatEligibilityParams,
	TypeEligibilityParams,
} from "@/model/history/sim/nations/government/eligibility/types"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { GOVERNMENT_TABLES } from "@/model/society/government/tables"

function allowsFamily({
	realm,
	family,
	techLevel,
}: FamilyEligibilityParams): boolean {
	return (
		techLevel >= PREMODERN_TECH ||
		realm.size <= PREMODERN_MAX_PROVINCES ||
		(family !== "republic" && family !== "theocracy")
	)
}

function allowsType({
	realm,
	type,
	techLevel,
}: TypeEligibilityParams): boolean {
	const entry = GOVERNMENT_CATALOG.entries[type]
	return (
		realm.size >= entry.minProvinces &&
		realm.size <= entry.maxProvinces &&
		allowsFamily({ realm, family: entry.family, techLevel })
	)
}

function allowsSeat({
	realm,
	type,
	techLevel,
	colony,
}: SeatEligibilityParams): boolean {
	return colony
		? allowsType({ realm, type, techLevel })
		: allowsCapitalType({ realm, type, techLevel })
}

function allowsCapitalType({
	realm,
	type,
	techLevel,
}: TypeEligibilityParams): boolean {
	return (
		techLevel >= Math.fround(GOVERNMENT_TABLES.minimumCapitalTechLevel[type]) &&
		allowsType({ realm, type, techLevel })
	)
}

function allowsAssignment({
	realm,
	type,
	techLevel,
	constraints,
}: AssignmentEligibilityParams): boolean {
	if (!constraints) return allowsType({ realm, type, techLevel })
	const family = GOVERNMENT_CATALOG.entries[type].family
	if (constraints.forcedTribal[realm.nation])
		return (
			family === "tribal" &&
			allowsType({
				realm,
				type,
				techLevel: constraints.techLevel[realm.capital],
			})
		)
	const capitalTechLevel = constraints.techLevel[realm.capital]
	if (
		family === "tribal" &&
		(constraints.colonizers[realm.nation] || capitalTechLevel >= TRIBAL_CEILING)
	)
		return false
	if (
		family !== "tribal" &&
		!constraints.colonizers[realm.nation] &&
		capitalTechLevel < TRIBAL_FLOOR
	)
		return false
	return allowsCapitalType({ realm, type, techLevel: capitalTechLevel })
}

const TRIBAL_FLOOR = 1.33

const TRIBAL_CEILING = 4

const PREMODERN_TECH = 5

const PREMODERN_MAX_PROVINCES = 40

export const GOVERNMENT_ELIGIBILITY = {
	allowsSeat,
	allowsCapitalType,
	allowsAssignment,
	tribalFloor: TRIBAL_FLOOR,
	tribalCeiling: TRIBAL_CEILING,
}
