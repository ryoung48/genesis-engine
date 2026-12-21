import { CONDITIONS } from "@/model/starreach/conditions"
import type { GalacticContext } from "@/model/starreach/conditions/types"
import { GALACTIC_FLAGS } from "@/model/starreach/diplomacy/community/flags"
import type { BreachRef, ContextRef, RankRef } from "@/model/starreach/diplomacy/community/galactic/types"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { SUBJECT_RECORDS } from "@/model/starreach/diplomacy/subjects/records"
import { OPINION } from "@/model/starreach/diplomacy/relations/opinion"
import { TABLES } from "@/model/starreach/tables"
import type { ResolutionRow } from "@/model/starreach/tables/types"

const ROWS = new Map<string, ResolutionRow>(TABLES.community().resolutions.map((row) => [row.id, row]))
const DAYS_PER_YEAR = 360
const NO_OFFICE = -1
const RELIC_SATRAPY = "relic-satrapy"
const NEUTRAL = TABLES.diplomacy().constants[0].opinionPoor
function rank({ state, empire }: RankRef): number {
	const place = state.community.ranking.indexOf(empire)
	return place < 0 ? state.community.members.length + 1 : place + 1
}

function denounced({ state, empire }: RankRef): boolean {
	return state.community.denounced.some((entry) => entry.empire === empire && entry.until > state.day)
}

function breachesOf({ state, empire, base }: BreachRef): string[] {
	const { community } = state
	if (community.immune === empire) return []
	return community.active.flatMap((entry) => {
		const row = ROWS.get(entry.id)
		return row !== undefined && row.hasBreach && CONDITIONS.evaluate({ predicate: row.breach, context: base }) ? [entry.id] : []
	})
}

function recorded({ state, empire }: RankRef): string[] {
	return state.community.breaches.find((entry) => entry.empire === empire)?.ids ?? []
}

function overlordView({ state, empire }: RankRef): Pick<GalacticContext, "overlordNeutral" | "overlordOnCouncil" | "overlordEmperor" | "overlordRank"> {
	const overlord = RELATIONS.sources({ state, empire, kind: "subject" })[0]
	if (overlord === undefined) return { overlordNeutral: false, overlordOnCouncil: false, overlordEmperor: false, overlordRank: 0 }
	const { community } = state
	return {
		overlordNeutral: OPINION.of({ state, holder: overlord, target: empire }) >= NEUTRAL,
		overlordOnCouncil: community.council.includes(overlord),
		overlordEmperor: community.emperor.empire === overlord,
		overlordRank: community.members.includes(overlord) ? rank({ state, empire: overlord }) : 0,
	}
}

function khanSatrapies({ state }: RankRef): number {
	const horde = state.actors.khan.record.empire
	return horde < 0 ? 0 : SUBJECT_RECORDS.ofOverlord({ state, overlord: horde }).filter((record) => record.preset === RELIC_SATRAPY).length
}

function crusadeRunning({ state }: { state: BreachRef["state"] }): boolean {
	return state.wars.active.some((war) => war.attackerGoal === "imperial-crusade")
}

function context({ state, empire, base }: ContextRef): GalacticContext {
	const { community } = state
	const held: GalacticContext = {
		...base.galactic,
		globalFlags: GALACTIC_FLAGS.list({ state }),
		denounced: denounced({ state, empire }),
		permanent: community.permanent.includes(empire),
		rank: community.members.includes(empire) ? rank({ state, empire }) : 0,
		yearsSinceCommunity: community.formed ? Math.floor((state.day - community.formedDay) / DAYS_PER_YEAR) : 0,
		councilSize: community.councilSize,
		breaches: recorded({ state, empire }),
		custodian: community.custodian.empire === empire,
		emperor: community.emperor.empire === empire,
		hasEmperor: community.emperor.empire !== NO_OFFICE,
		hasCustodian: community.custodian.empire !== NO_OFFICE,
		extended: community.custodian.empire === empire && community.custodian.extended,
		...overlordView({ state, empire }),
		khanSatrapies: khanSatrapies({ state, empire }),
		crusadeRunning: crusadeRunning({ state }),
		imperialAuthority: community.emperor.authority,
		contactFallen: state.actors.records.some((record) => (record.kind === "fallen" || record.kind === "awakened") && RELATIONS.hasContact({ state, a: empire, b: record.empire })),
	}
	return held
}

function world({ state }: { state: BreachRef["state"] }): GalacticContext {
	const base = CONDITIONS.empire({}).galactic
	const { community } = state
	return { ...base, globalFlags: GALACTIC_FLAGS.list({ state }), hasCustodian: community.custodian.empire !== NO_OFFICE, hasEmperor: community.emperor.empire !== NO_OFFICE, imperialAuthority: community.emperor.authority, crusadeRunning: crusadeRunning({ state }), councilSize: community.councilSize }
}

export const GALACTIC = { context, rank, denounced, world, breachesOf }
