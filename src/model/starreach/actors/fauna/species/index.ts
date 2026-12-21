import { ACTOR_EMPIRES } from "@/model/starreach/actors/empire"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import type { ActorParams, CountryRef, EmpireOfParams } from "@/model/starreach/actors/fauna/species/types"
import { TABLES } from "@/model/starreach/tables"
import type { FaunaCountryRow } from "@/model/starreach/tables/types"

const COUNTRIES = new Map(TABLES.fauna().countries.map((row) => [row.id, row]))
const C = TABLES.actors().constants[0]
const MACHINE_ACTORS = new Set(["drone", "assimilator", "opus-sentinel"]) // M45b

function country({ country: id }: CountryRef): FaunaCountryRow {
	return COUNTRIES.get(id)!
}

function hostile({ country: id }: CountryRef): boolean {
	return country({ country: id }).hostile
}

function empireOf({ state, actor }: EmpireOfParams): number {
	const record = ACTOR_ROSTER.ofKind({ state, kind: "fauna" }).find((entry) => entry.type === actor && !state.wars.eliminated.includes(entry.empire))
	return record?.empire ?? -1
}

function actorFor({ state, country: id, system }: ActorParams): number {
	const actor = country({ country: id }).actor
	const known = empireOf({ state, actor })
	if (known >= 0) return known
	const machine = MACHINE_ACTORS.has(actor)
	const empire = ACTOR_EMPIRES.create({
		state,
		kind: "fauna",
		type: actor,
		system,
		archetype: machine ? "machine" : "biological",
		ethicWeights: { collective: 1 },
		civics: [],
		authority: machine ? "machine-mind" : "hive",
		techTier: C.marauderTechTier,
		resources: {},
		pops: 0,
		cluster: -1,
		personality: "",
	})
	ACTOR_EMPIRES.release({ state, empire })
	return empire
}

export const FAUNA_SPECIES = { country, hostile, empireOf, actorFor }
