import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COMBAT } from "@/model/starreach/combat"
import { COLONY } from "@/model/starreach/colonies"
import type { Colony } from "@/model/starreach/colonies/types"
import { FEDERATIONS } from "@/model/starreach/diplomacy/federations"
import { TABLES } from "@/model/starreach/tables"
import type { BodyRef, OwnRef, SideRef, TargetRef, TargetResult } from "@/model/starreach/apocalypse/types"

const CLASSES = new Map(TABLES.planetClasses().classes.map((row) => [row.id, row]))
const SHIELDED = "shielded"
const OCEAN = "oceanic"
const ARTIFICIAL = ["habitat", "ring-segment", "ecumenopolis", "machine", "hive", "ai-world"]
const STAR_PREFIX = "star-"
const TEST_FIRE = ["barren", "barren-cold", "frozen", "molten", "toxic", "dune", "jungle", "scrub", "temperate", "oceanic", "taiga", "glacial", "highland", "grassland", "garden", "relic", "tomb", "ring-segment", "habitat"]
const NO_PURGE_FLAG = "purge-not-allowed"

function classOf({ state, body }: BodyRef): string {
	return state.worlds.bodies.classId[body]!
}

function colonyOn({ state, body }: BodyRef): Colony | undefined {
	return state.colonies.find((colony) => colony.body === body)
}

function ownedBy({ state, body }: BodyRef): number {
	const colony = colonyOn({ state, body })
	if (colony !== undefined) return colony.empire
	return state.galaxy.systemOwner[state.worlds.bodies.system[body]!]!
}

function hostileTo({ state, empire, other }: SideRef): boolean {
	return other !== empire && (COMBAT.hostile({ state, a: empire, b: other }) || ACTOR_ROSTER.oneOf({ state, empire: other, kinds: ["crisis"] }))
}

function sameFederation({ state, empire, other }: SideRef): boolean {
	return FEDERATIONS.of({ state, empire })?.members.includes(other) === true
}

function habitable({ state, body }: BodyRef): boolean {
	const id = classOf({ state, body })
	return CLASSES.get(id)?.colonizable === true || ARTIFICIAL.includes(id)
}

function ownFits({ state, empire, row, body, owner, populated }: OwnRef): boolean {
	switch (row.target.own) {
		case "any":
			return true
		case "uninhabited":
			return !populated
		case "purge":
			return !populated || !state.policies[empire]!.flags.includes(NO_PURGE_FLAG)
		case "test": {
			const space = state.galaxy.systemOwner[state.worlds.bodies.system[body]!]!
			return !populated && (owner < 0 || owner === empire) && (space < 0 || space === empire) && TEST_FIRE.includes(classOf({ state, body }))
		}
		case "none":
			return false
	}
}

function classFits({ state, row, body }: TargetRef): boolean {
	const id = classOf({ state, body })
	const colony = colonyOn({ state, body })
	if (row.target.scope === "habitable") return habitable({ state, body })
	if (row.target.scope === "colonizable") return (CLASSES.get(id)?.colonizable === true || colony !== undefined) && !ARTIFICIAL.includes(id) && id !== OCEAN
	if (row.weapon === "smelter") return !ARTIFICIAL.includes(id) && (CLASSES.get(id)?.colonizable === true || id === "molten" || id === "volcanic")
	return true
}

function validate({ state, empire, row, body }: TargetRef): TargetResult {
	const id = classOf({ state, body })
	if (id === SHIELDED || id.startsWith(STAR_PREFIX)) return "invalid-target"
	const colony = colonyOn({ state, body })
	const populated = colony !== undefined && COLONY.totalPops({ groups: colony.groups }) > 0
	if (row.target.needsPops && !populated) return "invalid-target"
	if (!classFits({ state, empire, row, body })) return "invalid-target"
	const owner = ownedBy({ state, body })
	if (owner === empire || owner < 0) return ownFits({ state, empire, row, body, owner, populated }) ? null : "invalid-target"
	if (sameFederation({ state, empire, other: owner })) return "invalid-target"
	return hostileTo({ state, empire, other: owner }) ? null : "invalid-target"
}

export const PLANET_TARGETS = { validate, colonyOn, ownedBy, classOf }
