import type { AtomsParams, ColonyRef, FootprintRef, HostSumParams, ScaleParams, SlotsParams } from "@/model/starreach/branch-offices/footprint/types"
import type { BranchOffice } from "@/model/starreach/branch-offices/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { JobId, ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { TABLES } from "@/model/starreach/tables"
import type { BranchOfficeAtom, BranchOfficeEntry } from "@/model/starreach/tables/types"

const TABLE = TABLES.branchOffices()
const C = TABLE.constants[0]
const ROWS = new Map(TABLE.buildings.map((row) => [row.id, row]))
const SLOTS = new Map(TABLE.capitalSlots.map((row) => [row.id, row.slots]))
const TIERS = TABLES.economy().capitalTiers
const SYNDICATE_CIVIC = "criminal-heritage"
const MEGACORP_AUTHORITY = "corporate"
const CAPITAL_TRADER = "job-slots:capital-trader"
const PERCENT = 100

function megacorp({ state, empire }: FootprintRef): boolean {
	return state.governments[empire]?.authority === MEGACORP_AUTHORITY
}

function syndicate({ state, empire }: FootprintRef): boolean {
	const government = state.governments[empire]
	return government?.authority === MEGACORP_AUTHORITY && government.civics.includes(SYNDICATE_CIVIC)
}

function atom({ state, office, atoms }: AtomsParams): boolean {
	const government = state.governments[office.owner]!
	return atoms.every((entry: BranchOfficeAtom) => {
		if (entry.kind === "civic") return entry.civics.some((civic) => government.civics.includes(civic))
		if (entry.kind === "civic-or-charter") return state.community.emperor.charter === office.owner || entry.civics.some((civic) => government.civics.includes(civic))
		if (entry.kind === "syndicate") return syndicate({ state, empire: office.owner }) === entry.value
		if (entry.kind === "legit") return office.legal === entry.value
		if (entry.kind === "illegal") return !office.legal === entry.value
		if (entry.kind !== "origin") return false
		return (state.empireTypes[office.owner]!.origin === entry.origin) === entry.value
	})
}

function scale({ office, scaled }: ScaleParams): number {
	return scaled ? 1 + office.value / PERCENT : 1
}

function ofOwner({ state, empire }: FootprintRef): BranchOffice[] {
	return state.branchOffices.offices.filter((office) => office.owner === empire)
}

function ofHost({ state, colony }: ColonyRef): BranchOffice[] {
	return state.branchOffices.offices.filter((office) => office.colony === colony)
}

function holdings({ state, colony }: ColonyRef): string[] {
	return ofHost({ state, colony }).filter((office) => office.building !== "" && office.buildLeft <= 0).map((office) => office.building)
}

function slots({ state, colony }: SlotsParams): number {
	const tier = state.colonies[colony]!.capitalTier
	return Math.min(C.maxSlots, C.baseSlots + (SLOTS.get(TIERS[tier]?.id ?? "") ?? 0))
}

function income({ state, empire }: FootprintRef): number {
	let total = 0
	for (const office of ofOwner({ state, empire })) total += office.value
	return total
}

function size({ state, empire }: FootprintRef): number {
	const count = ofOwner({ state, empire }).length
	if (count === 0) return 0
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
	return C.empireSizePerOffice * count * Math.max(0, 1 + (mods["branch-office-empire-size"] ?? 0))
}

function addTo({ sum, entry, mult }: { sum: Record<string, number>; entry: BranchOfficeEntry; mult: number }): void {
	sum[entry.key] = (sum[entry.key] ?? 0) + entry.value * mult
}

function hostSum({ state, office, building }: HostSumParams): Record<string, number> {
	const sum: Record<string, number> = {}
	const holding = 1 + (MODIFIERS.of({ state, scope: { kind: "empire", empire: office.owner } })["branch-office-holding-crime"] ?? 0)
	for (const entry of building.hostModifiers) if (atom({ state, office, atoms: entry.needs })) addTo({ sum, entry, mult: scale({ office, scaled: entry.scaled }) })
	for (const entry of building.crime) if (atom({ state, office, atoms: entry.needs })) sum.crime = (sum.crime ?? 0) + entry.amount * (entry.holdingScaled ? holding : 1)
	for (const entry of building.crimeFloor) if (atom({ state, office, atoms: entry.needs })) sum["crime-floor"] = Math.max(sum["crime-floor"] ?? 0, entry.amount)
	return sum
}

function hostModifiers({ state, colony }: ColonyRef): ModifierSet {
	const sum: Record<string, number> = {}
	for (const office of ofHost({ state, colony })) {
		if (!office.legal) sum.crime = (sum.crime ?? 0) + C.criminalHostCrime
		const building = ROWS.get(office.building)
		if (building === undefined || office.buildLeft > 0) continue
		for (const [key, value] of Object.entries(hostSum({ state, office, building }))) {
			sum[key] = key === "crime-floor" ? Math.max(sum[key] ?? 0, value) : (sum[key] ?? 0) + value
		}
	}
	return sum as ModifierSet
}

function ownerModifiers({ state, empire }: FootprintRef): ModifierSet {
	const sum: Record<string, number> = {}
	for (const office of ofOwner({ state, empire })) {
		const building = ROWS.get(office.building)
		if (building === undefined || office.buildLeft > 0) continue
		for (const entry of building.ownerModifiers) {
			if (entry.key !== CAPITAL_TRADER && atom({ state, office, atoms: entry.needs })) addTo({ sum, entry, mult: scale({ office, scaled: entry.scaled }) })
		}
	}
	return sum as ModifierSet
}

function capitalTrader({ state, empire }: FootprintRef): number {
	let total = 0
	for (const office of ofOwner({ state, empire })) {
		const building = ROWS.get(office.building)
		if (building === undefined || office.buildLeft > 0) continue
		for (const entry of building.ownerModifiers) if (entry.key === CAPITAL_TRADER && atom({ state, office, atoms: entry.needs })) total += entry.value
	}
	return total
}

function jobs({ state, colony }: SlotsParams): Partial<Record<JobId, number>> {
	const found: Partial<Record<JobId, number>> = {}
	for (const id of holdings({ state, colony })) {
		const building = ROWS.get(id)
		if (building === undefined) continue
		for (const [job, amount] of Object.entries(building.jobs)) found[job as JobId] = (found[job as JobId] ?? 0) + amount
	}
	const entry = state.colonies[colony]!
	if (entry.capitalTier > 0 && state.galaxy.homes[entry.empire] === entry.system) found.trader = (found.trader ?? 0) + capitalTrader({ state, empire: entry.empire })
	return found
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (state.branchOffices.offices.length === 0) return {}
	if (scope.kind === "colony") return hostModifiers({ state, colony: scope.colony })
	if (scope.kind === "empire") return ownerModifiers({ state, empire: scope.empire })
	return {}
}

export const BRANCH_OFFICE_FOOTPRINT = { megacorp, syndicate, atom, slots, ofOwner, ofHost, holdings, income, size, jobs, hostModifiers, ownerModifiers, modifierSource, ROWS }
