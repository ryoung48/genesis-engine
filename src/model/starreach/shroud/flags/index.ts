import { COLONY } from "@/model/starreach/colonies"
import { FLAGS } from "@/model/starreach/flags"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SHROUD_ACCORDS } from "@/model/starreach/shroud/accords"
import { SHROUD_ATTUNEMENT } from "@/model/starreach/shroud/attunement"
import { SHROUD_AURAS } from "@/model/starreach/shroud/auras"
import type { EmpireRef } from "@/model/starreach/shroud/flags/types"
import { SHROUD_CONTACT } from "@/model/starreach/shroud/contact"
import { SHROUD_TRACKS } from "@/model/starreach/shroud/tracks"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.shroud()
const PREFIX = "shroud:"
const SUPERIOR_FLEET_RATIO = 1.5 // RELATIVE_POWER_SUPERIOR, common/defines/00_defines.txt:737
const CONTACTS = ["none", "in-progress", "completed"] as const

function raise({ ledger, name }: { ledger: Record<string, number>; name: string }): void {
	ledger[name] = 1
}

function claimTargets({ state, empire }: EmpireRef): number[] {
	const own = state.relations.strength[empire]!
	const owners = state.claims.filter((claim) => claim.claimant === empire && claim.owner !== empire && state.galaxy.systemOwner[claim.system] === claim.owner && own >= SUPERIOR_FLEET_RATIO * state.relations.strength[claim.owner]!).map((claim) => claim.owner)
	return [...new Set(owners)]
}

function terraforming({ state, empire }: EmpireRef): boolean {
	return state.terraform.projects.some((project) => project.empire === empire)
}

function contactOf({ state, empire, patron }: EmpireRef & { patron: string }): (typeof CONTACTS)[number] {
	return SHROUD_CONTACT.relation({ state, empire, patron })
}

function refresh({ state, empire }: EmpireRef): void {
	const ledger = FLAGS.of({ state, empire })
	for (const name of Object.keys(ledger)) if (name.startsWith(PREFIX)) delete ledger[name]
	const held = state.shroud[empire]!
	raise({ ledger, name: `${PREFIX}domain:${SHROUD_ATTUNEMENT.domain({ state, empire })}` })
	if (held.patron !== "") raise({ ledger, name: `${PREFIX}covenant:${held.patron}` })
	raise({ ledger, name: `${PREFIX}preferred:${SHROUD_TRACKS.preferred({ state, empire })}` })
	for (const row of TABLE.patrons) {
		const relation = contactOf({ state, empire, patron: row.id })
		raise({ ledger, name: `${PREFIX}contact:${row.id}:${relation}` })
		if (relation !== "none") raise({ ledger, name: `${PREFIX}contact:${row.id}:any` })
		if (row.category === "major" && row.passive.length > 0 && SHROUD_ATTUNEMENT.accords({ state, empire, patron: row.id }) >= row.passive.length) raise({ ledger, name: `${PREFIX}accords-full:${row.id}` })
	}
	for (const resource of TABLE.delve.stocks) ledger[`${PREFIX}stock:${resource}`] = (state.stockpiles[empire]!.resources as Record<string, number>)[resource] ?? 0
	ledger[`${PREFIX}pops`] = state.colonies.filter((colony) => colony.empire === empire).reduce((sum, colony) => sum + COLONY.totalPops({ groups: colony.groups }), 0)
	if (claimTargets({ state, empire }).length > 0) raise({ ledger, name: `${PREFIX}claim-target` })
	if (terraforming({ state, empire })) raise({ ledger, name: `${PREFIX}terraforming` })
	const covered = SHROUD_AURAS.systemsOf({ state, empire })
	if (covered.some((system) => state.galaxy.systemOwner[system]! >= 0 && RELATIONS.atWar({ state, a: empire, b: state.galaxy.systemOwner[system]! }))) raise({ ledger, name: `${PREFIX}aura-war` })
	if (covered.some((system) => state.colonies.some((colony) => colony.system === system && colony.empire === empire))) raise({ ledger, name: `${PREFIX}aura-colony` })
	if (Object.values(state.research[empire]!.areas).some((area) => area.current !== "")) raise({ ledger, name: `${PREFIX}researching` })
	const wanted = SHROUD_ACCORDS.targets({ state, empire })
	if (wanted.hindsight) raise({ ledger, name: `${PREFIX}hindsight-target` })
	if (wanted.transformation) raise({ ledger, name: `${PREFIX}transformation-target` })
	for (const tech of state.research[empire]!.options) raise({ ledger, name: `${PREFIX}option:${tech}` })
	for (const [name, until] of Object.entries(held.timed)) {
		if (state.day < until) ledger[name] = 1
		else {
			delete held.timed[name]
			delete ledger[name]
		}
	}
}

export const SHROUD_FLAGS = { refresh, claimTargets, terraforming, contactOf }
