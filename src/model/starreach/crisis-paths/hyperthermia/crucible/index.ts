import type { CrucibleEmpireRef, CrucibleOwnerRef, CrucibleRef, CrucibleSiteRef, CrucibleWarRef, RewardRef, RewardRow } from "@/model/starreach/crisis-paths/hyperthermia/crucible/types"
import { CONDITIONS } from "@/model/starreach/conditions"
import { FLAGS } from "@/model/starreach/flags"
import { MEGASTRUCTURE_OVERCLOCKS } from "@/model/starreach/megastructures/overclocks"
import type { MegaSite } from "@/model/starreach/megastructures/types"
import { SITUATION } from "@/model/starreach/situations"
import type { Predicate } from "@/model/starreach/tables/types"
import { WAR_RECORDS } from "@/model/starreach/war/records"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"

const PREFIX = "galactic-crucible-"
const CRISIS_STAGE = "galactic-crucible-4" // events/infernals_crisis_events.txt:891 is_megastructure_type = galactic_crucible_4
const PEACEFUL_STAGE = "galactic-crucible-5" // :875, :962 galactic_crucible_5
const RUINED_STAGE = "galactic-crucible-ruined" // common/megastructures/22_galactic_crucible.txt:343
const ONGOING = "Hyperthermia_ongoing" // events/infernals_crisis_events.txt:832
const STOP_FLAG = "crisis_conduit_stop" // events/infernals_crisis_events.txt:903, 1010; the modifier is only read by the perk holder (infernals.2000, .2004) and removed by infernals.1000
const DISCOVERED_DAYS = 180 // :1019
const DISCOVERED_FLAG = "discovered_crucible" // :1018
const NOTICE_DELAY_DAYS = 1 // :1021 infernals.1053 days = 1
const COUNTER_FLAG = "hyperthermia_counter" // :591
const MAIN_TYPE = "situation-galactic-hyperthermia"
const WINNER_REWARDS: RewardRow[] = [ // :917-936 option a: tier 5 alloys and unity, tier 3 dark matter (scripted_variables/00_scripted_variables.txt:62-70, 119-121)
	{ resource: "alloys", mult: 48, min: 700, max: 30000 },
	{ resource: "unity", mult: 48, min: 700, max: 2000000 },
	{ resource: "dark-flux", mult: 18, min: 250, max: 5000 },
]
const FASCINATION_REWARDS: RewardRow[] = [{ resource: "unity", mult: 12, min: 150, max: 100000 }] // :1060-1064 infernals.1053 option b: tier 2 unity (00_scripted_variables.txt:110-112)
const INFERNAL: Predicate = { op: "species-class", value: "infernal" }
const XENOPHILE: Predicate = { op: "or", args: [{ op: "has-ethic", value: "open" }, { op: "has-ethic", value: "fanatic-open" }] } as Predicate
const PACIFIST: Predicate = { op: "or", args: [{ op: "has-ethic", value: "peaceful" }, { op: "has-ethic", value: "fanatic-peaceful" }] } as Predicate

function holds({ state, empire, predicate }: { state: CrucibleRef["state"]; empire: number; predicate: Predicate }): boolean {
	return CONDITIONS.evaluate({ predicate, context: SITUATION.context({ state, empire }) })
}

function reward({ state, empire, rows }: RewardRef): void {
	const ops = rows.map((row) => ({ op: "add-monthly-resource", name: row.resource, amount: row.mult, scaled: false, days: 0, floor: row.min, cap: row.max, guard: { op: "const", value: true }, group: 0, branch: 0, weight: 0, target: false }))
	SITUATION.run({ state, ops: ops as never, empire, scale: 1, handlers: SITUATION.handlers({}) })
}

function siteOf({ state, record }: CrucibleRef): MegaSite | undefined {
	const known = state.megastructures.sites.find((entry) => entry.id === record.hyper.crucible)
	if (known !== undefined) return known
	const built = state.megastructures.sites.find((entry) => entry.empire === record.empire && entry.stage.startsWith(PREFIX) && entry.stage !== RUINED_STAGE)
	if (built !== undefined) record.hyper.crucible = built.id
	return built
}

function endCrisis({ state }: Pick<CrucibleRef, "state">): void {
	for (const ledger of state.flags) if (ledger !== undefined) delete ledger[ONGOING]
	for (const situation of state.situations.active) {
		if (situation.type === MAIN_TYPE && situation.flags.includes(COUNTER_FLAG) && situation.ending === "running") situation.ending = "abort"
	}
}

function destroyed({ state, record }: CrucibleRef): void {
	if (!state.wars.eliminated.includes(record.empire) || record.hyper.ended !== "" || record.level < 5) return
	record.hyper.ended = "stopped"
	endCrisis({ state })
	for (const situation of state.situations.active) if (situation.empire === record.empire && situation.ending === "running") situation.ending = "destroy"
}

function ownsCaptured({ state, record, empire }: CrucibleEmpireRef): MegaSite | undefined {
	const site = state.megastructures.sites.find((entry) => entry.id === record.hyper.crucible)
	if (site === undefined || site.empire !== empire || empire === record.empire) return undefined
	return site.stage.startsWith(PREFIX) && site.stage !== RUINED_STAGE && site.stage !== PEACEFUL_STAGE ? site : undefined
}

function weights({ state, empire }: { state: CrucibleRef["state"]; empire: number }): [number, number] {
	const infernal = holds({ state, empire, predicate: INFERNAL })
	return [infernal ? 1 : 0, infernal ? 2 : 1] // infernals.1052 ai_chance: option a factor 0 for non-infernals, option b factor 2 for infernals, base 1 (:947-950, :975-980)
}

function convert({ state, site, owner }: Pick<CrucibleOwnerRef, "state" | "site" | "owner">): void {
	site.empire = owner
	site.stage = PEACEFUL_STAGE
	MEGASTRUCTURE_OVERCLOCKS.settle({ state, site })
}

function ruin({ state, site }: Pick<CrucibleSiteRef, "state" | "site">): void {
	site.stage = RUINED_STAGE
	site.empire = -1
	MEGASTRUCTURE_OVERCLOCKS.settle({ state, site })
}

function resolve({ state, record, empire }: CrucibleEmpireRef): void { // events/infernals_crisis_events.txt:871-1005 infernals.1052
	const site = ownsCaptured({ state, record, empire })
	if (site === undefined) return
	record.hyper.halted = true
	if (site.stage === CRISIS_STAGE) endCrisis({ state })
	if (!holds({ state, empire, predicate: { op: "has-ascension-perk", value: "galactic-hyperthermia" } as Predicate })) FLAGS.raise({ state, empire, flag: STOP_FLAG })
	const [destroy, use] = weights({ state, empire })
	if (destroy >= use) {
		reward({ state, empire, rows: WINNER_REWARDS })
		ruin({ state, site })
	} else convert({ state, site, owner: empire })
}

function captured({ state, record, site, owner }: CrucibleOwnerRef): void { // infernals.10530 (new owner, on_megastructure_change_owner)
	site.empire = owner
	if (owner === record.empire) { // infernals.1054: the builder takes it back
		record.hyper.halted = false
		record.hyper.stopped = false
		delete FLAGS.of({ state, empire: owner })[STOP_FLAG]
		return
	}
	if (site.stage === PEACEFUL_STAGE || WAR_RECORDS.warsOf({ state, empire: owner }).length === 0) return
	record.hyper.halted = true
	if (!holds({ state, empire: owner, predicate: { op: "has-ascension-perk", value: "galactic-hyperthermia" } as Predicate })) FLAGS.raise({ state, empire: owner, flag: STOP_FLAG })
	if (FLAGS.value({ state, empire: owner, flag: DISCOVERED_FLAG }) > state.day || !RELATIONS.atWar({ state, a: owner, b: record.empire })) return
	FLAGS.of({ state, empire: owner })[DISCOVERED_FLAG] = state.day + DISCOVERED_DAYS // timed flag (:1019)
	record.hyper.notices.push({ empire: owner, day: state.day + NOTICE_DELAY_DAYS })
}

function notice({ state, record, empire }: CrucibleEmpireRef): void { // infernals.1053
	if (!RELATIONS.atWar({ state, a: empire, b: record.empire })) return
	const fascinated = holds({ state, empire, predicate: { op: "and", args: [INFERNAL, { op: "not", arg: XENOPHILE }, { op: "not", arg: PACIFIST }] } as Predicate })
	if (fascinated) reward({ state, empire, rows: FASCINATION_REWARDS })
}

function winner({ war }: Pick<CrucibleWarRef, "war">): number {
	return war.outcome === "defenders-won" ? war.defender : war.attacker
}

function warsEnded({ state, record }: CrucibleRef): void { // infernals.1051 on_war_ended, this = loser, from = main winner
	const since = record.hyper.warsDay
	record.hyper.warsDay = state.day
	for (const war of state.wars.records.filter((entry) => entry.end > since && entry.end <= state.day)) {
		const from = winner({ war })
		const involved = war.members.some((entry) => entry.empire === record.empire) || WAR_RECORDS.warsOf({ state, empire: from }).some((entry) => WAR_RECORDS.participant({ war: entry, empire: record.empire }) !== undefined)
		if (!involved) continue
		const empires = new Set(war.members.map((entry) => entry.empire))
		for (const active of WAR_RECORDS.warsOf({ state, empire: from })) for (const member of active.participants) empires.add(member.empire)
		for (const empire of [...empires].sort((a, b) => a - b)) if (empire !== record.empire) resolve({ state, record, empire })
	}
}

function watch({ state, record }: CrucibleRef): void {
	const site = siteOf({ state, record })
	if (site === undefined) return
	const owner = state.galaxy.systemOwner[site.system]!
	if (site.stage.startsWith(PREFIX) && site.stage !== RUINED_STAGE && owner >= 0 && owner !== site.empire) captured({ state, record, site, owner })
	const due = record.hyper.notices.filter((entry) => entry.day <= state.day)
	record.hyper.notices = record.hyper.notices.filter((entry) => entry.day > state.day)
	for (const entry of due) notice({ state, record, empire: entry.empire })
	warsEnded({ state, record })
}

export const HYPERTHERMIA_CRUCIBLE = { watch, destroyed }
