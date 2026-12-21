import type { CategoryRef, FederationRef, FlagRef, HasLawRef, LawRef, RuleRef, SettingRef, SuccessionPower } from "@/model/starreach/diplomacy/federations/laws/rules/types"
import { FEDERATION_PERKS } from "@/model/starreach/diplomacy/federations/perks"
import { TABLES } from "@/model/starreach/tables"
import type { FederationLawRow } from "@/model/starreach/tables/types"

const ROWS = new Map<string, FederationLawRow>(TABLES.federations().laws.map((row) => [row.id, row]))
const CENTRALIZATION = "centralization"
const FLEET_CONTRIBUTION = "fleet-contribution"
const POWER_TYPES: Record<string, SuccessionPower> = { strongest: "economy", tech: "tech", fleet: "fleet", "diplomatic-weight": "diplomatic-weight" } // common/federation_laws/14_succession_power.txt:22,99,195,278

function row({ id }: LawRef): FederationLawRow {
	const found = ROWS.get(id)
	if (found === undefined) throw new Error(`no federation law ${id}`)
	return found
}

function exists({ id }: LawRef): boolean {
	return ROWS.has(id)
}

function held({ federation, category }: CategoryRef): string | undefined {
	return federation.laws[category]
}

function has({ federation, law }: HasLawRef): boolean {
	return federation.laws[row({ id: law }).category] === law
}

function heldRow({ federation, category }: CategoryRef): FederationLawRow | undefined {
	const id = held({ federation, category })
	return id === undefined ? undefined : row({ id })
}

function rule({ federation, key }: RuleRef): string | undefined {
	return federation.rules[key]
}

function setting({ federation, name }: SettingRef): boolean {
	return federation.rules[`setting:${name}`] === "yes" || FEDERATION_PERKS.active({ federation }).some((perk) => perk.settings.includes(name))
}

function flagged({ federation, flag, day }: FlagRef): boolean {
	const until = federation.flags[flag]
	return until !== undefined && (until < 0 || until > day)
}

function cohesionGrowth({ federation }: FederationRef): number {
	return Object.values(federation.laws).reduce((sum, id) => sum + row({ id }).cohesionGrowth, 0)
}

function centralization({ federation }: FederationRef): number {
	return heldRow({ federation, category: CENTRALIZATION })?.unlocks ?? 0
}

function fleetLaw({ federation }: FederationRef): FederationLawRow | undefined {
	return heldRow({ federation, category: FLEET_CONTRIBUTION })
}

function fleetFactor({ federation }: FederationRef): number {
	return fleetLaw({ federation })?.fleetFactor ?? 0
}

function fleetCap({ federation }: FederationRef): number {
	return fleetLaw({ federation })?.fleetCap ?? 0
}

function successionType({ federation }: FederationRef): string | undefined {
	return federation.rules["succession-type"]
}

function successionPower({ federation }: FederationRef): SuccessionPower | null {
	return POWER_TYPES[federation.rules["succession-type"] ?? ""] ?? null
}

function votingEqual({ federation }: FederationRef): boolean {
	return setting({ federation, name: "equal-voting-power" })
}

export const LAW_RULES = { row, exists, held, has, heldRow, rule, setting, flagged, cohesionGrowth, centralization, fleetFactor, fleetCap, successionType, successionPower, votingEqual }
