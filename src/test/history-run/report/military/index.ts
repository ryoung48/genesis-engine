import { ECONOMY } from "@/model/history/sim/engine/economy"
import { TREASURY_BUDGET } from "@/model/history/sim/engine/economy/treasury-budget"
import type { EconomyLookupParams } from "@/model/history/sim/engine/economy/types"
import { PEACE } from "@/model/history/sim/engine/events/peace"
import type { PeaceOutcome } from "@/model/history/sim/engine/events/peace/types"
import { TAX } from "@/model/history/sim/engine/events/tax"
import { MILITARY } from "@/model/history/sim/engine/military"
import { COMMITMENT } from "@/model/history/sim/engine/military/commitment"
import { RECRUITMENT } from "@/model/history/sim/engine/military/recruitment"
import { STATE } from "@/model/history/sim/engine/state"
import type { EngineNote } from "@/model/history/sim/engine/state/types"
import { GOVERNMENT_CATALOG } from "@/model/society/government"
import type { GovernmentFamily } from "@/model/society/types"
import type {
	AttachedTracker,
	AttachParams,
	BattleSample,
	DistanceBand,
	DistanceBandParams,
	ExhaustionFloorParams,
	FiscalProbe,
	LogMilitaryParams,
	MilitaryReport,
	MilitaryWindow,
	ObserveNoteParams,
	QuantileParams,
	RatioParams,
	SampleParams,
	SummarizeParams,
	TreasuryRole,
	WarEnding,
	WarEndingParams,
} from "@/test/history-run/report/military/types"

function family({ state, p }: EconomyLookupParams): GovernmentFamily {
	return GOVERNMENT_CATALOG.familyOfIndex(state.governmentType[p])
}

function targetStrength({ state, p }: EconomyLookupParams): number {
	const target = RECRUITMENT.realmTargets({ state, nation: p })
	return target.army
}

const FAMILIES: GovernmentFamily[] = [
	"monarchy",
	"tribal",
	"republic",
	"theocracy",
	"colonial",
]

const BANDS: DistanceBand[] = ["near", "mid", "far"]
const ROLES: TreasuryRole[] = ["vassal", "overlord", "free"]

const RELATION_NAMES = Object.fromEntries(
	Object.entries(STATE.rel).map(([name, value]) => [value, name]),
) as Record<string, string>

const LONG_PEACE_YEARS = 20

const FISCAL_PROBE: FiscalProbe = {
	surplus: ECONOMY.surplus,
	safe: ECONOMY.treasurySafe,
	maintenance: ({ state, p }) =>
		-TREASURY_BUDGET.get({ state, p }).stateMaintenance,
	leakage: ({ state, p }) => -TREASURY_BUDGET.get({ state, p }).treasuryLeakage,
}

function byFamily<T>(make: () => T): Record<GovernmentFamily, T> {
	return {
		monarchy: make(),
		tribal: make(),
		republic: make(),
		theocracy: make(),
		colonial: make(),
	}
}

function emptyWindow(): MilitaryWindow {
	return {
		sovereignYears: byFamily(() => 0),
		atWarYears: byFamily(() => 0),
		armyShare: byFamily<number[]>(() => []),
		armySize: byFamily<number[]>(() => []),
		deployed: byFamily<number[]>(() => []),
		strengthAfterWar: byFamily<number[]>(() => []),
		warStarts: byFamily(() => 0),
		rebellions: byFamily(() => 0),
		rebellionsByGoal: {
			independence: byFamily(() => 0),
			throne: byFamily(() => 0),
		},
		backingRepaid: { vassal: 0, alliance: 0, trusted: 0, disposition: 0 },
		backersViaOverlord: 0,
		backersOverlord: 0,
		backersDisloyalVassal: 0,
		tributeWithheld: 0,
		callsRefused: 0,
		dispositionAid: 0,
		dispositionAbandoned: 0,
		throneVassalFreed: 0,
		vassalsChained: 0,
		mixedGovernmentUnions: 0,
		unionsContinued: 0,
		claimCandidates: 0,
		claimsPressed: 0,
		firstTiePairs: {},
		lastTiePairs: {},
		dispositionPairs: {},
		vassalDispositionPairs: {},
		lastDispositionPairs: {},
		lastVassalDispositionPairs: {},
		vassalageEnded: 0,
		vassalageEndedByDisposition: {},
		vassalageEndedByCause: {},
		counterWars: 0,
		peacefulAnnexations: 0,
		provincesReleased: 0,
		cutOffJoined: 0,
		cutOffJoinedWars: 0,
		vassalSamples: 0,
		vassalPairs: 0,
		alliancesFormed: 0,
		alliancesEnded: 0,
		vassalsFormed: 0,
		invalidAlliances: 0,
		relationPairs: {},
		completed: [],
		battles: [],
		siegeStarts: 0,
		siegeEndings: [],
		repeatStrength: [],
		raids: byFamily(() => ({ count: 0, success: 0, loot: 0, atSafe: 0 })),
		fiscal: byFamily(() => ({
			revenue: 0,
			maintenance: 0,
			army: 0,
			leakage: 0,
			tributePaid: 0,
			tributeReceived: 0,
			indemnityPaid: 0,
			indemnityReceived: 0,
			unpaid: 0,
		})),
		treasury: byFamily(() => ({
			ratios: [] as number[],
			positiveYears: 0,
			negative: 0,
			aboveSafe: 0,
			aboveFiveSafe: 0,
			nonPositiveSurplus: 0,
			nonPositiveNegative: 0,
		})),
		treasuryByRole: Object.fromEntries(
			ROLES.map((role) => [
				role,
				{
					ratios: [] as number[],
					positiveYears: 0,
					negative: 0,
					aboveSafe: 0,
					aboveFiveSafe: 0,
					nonPositiveSurplus: 0,
					nonPositiveNegative: 0,
				},
			]),
		) as MilitaryWindow["treasuryByRole"],
		treasuryByBand: { near: [], mid: [], far: [] },
		warStartTreasury: [],
		sacks: [],
		firstBattleRealm: 0,
		firstBattleBelowExhaustion: 0,
		longPeaceRealm: 0,
		longPeaceNegative: 0,
		recoveryYears: [],
		recoveryCensored: 0,
	}
}

const WAR_OUTCOMES = [
	"annexation",
	"restoration",
	"cession",
	"indemnity",
	"bought peace",
	"white peace",
	"independence",
	"lapsed",
	"union",
] as const

const NO_VICTOR_OUTCOMES: readonly string[] = ["white peace", "lapsed"]

function quantile({ values, q }: QuantileParams): number {
	if (values.length === 0) return Number.NaN
	const sorted = [...values].sort((a, b) => a - b)
	const position = (sorted.length - 1) * q
	const lo = Math.floor(position)
	const hi = Math.ceil(position)
	return sorted[lo] + (sorted[hi] - sorted[lo]) * (position - lo)
}

function median(values: number[]): number {
	return quantile({ values, q: 0.5 })
}

function p90(values: number[]): number {
	return quantile({ values, q: 0.9 })
}

function ratio({ count, total }: RatioParams): number {
	return count / Math.max(1, total)
}

function share(flags: boolean[]): number {
	return flags.filter(Boolean).length / Math.max(1, flags.length)
}

function distanceBand({ engine, nation }: DistanceBandParams): DistanceBand {
	let weighted = 0
	let total = 0
	for (const p of STATE.getNationProvinces({ state: engine, root: nation })) {
		if (engine.desolate[p]) continue
		const output = ECONOMY.provinceOutput({ state: engine, p })
		weighted +=
			output * ECONOMY.travelDays({ state: engine, capital: nation, p })
		total += output
	}
	const days = total > 0 ? weighted / total : 0
	if (days < 30) return "near"
	return days < 90 ? "mid" : "far"
}

function exhaustionFloor({
	engine,
	nation,
	probe,
}: ExhaustionFloorParams): number {
	return -0.5 * Math.max(0, probe.surplus({ state: engine, p: nation }))
}

function observeBattle({ engine, tracker, note }: ObserveNoteParams): void {
	const data = note.data
	const warIdx = data.war as number
	const war = engine.wars[warIdx]
	const window = tracker.window
	const attackerArmy = data.attackerArmy as number
	const defenderArmy = data.defenderArmy as number
	const effectiveDefense =
		defenderArmy * ((data.terrainDefense as number | undefined) ?? 1.2)
	const attackerWon = data.winner === data.attacker
	const sample: BattleSample = {
		kind: data.kind as string,
		attackerWon,
		attackerLossPct: data.attackerLosses as number,
		defenderLossPct: data.defenderLosses as number,
		weakerWon:
			attackerArmy === effectiveDefense
				? null
				: attackerArmy < effectiveDefense
					? attackerWon
					: !attackerWon,
		result: (data.result as string | undefined) ?? "n/a",
		initial: (data.initialResult as string | undefined) ?? "n/a",
		routed: (data.result as string | undefined) === "rout",
		shortfall: (data.loserShortfall as number | undefined) ?? 0,
		topography: (data.topography as string | undefined) ?? "n/a",
		vegetation: (data.vegetation as string | undefined) ?? "n/a",
		water: (data.waterTarget as boolean | undefined) ?? false,
		techLevel: Math.floor(
			ECONOMY.realmTechLevel({ state: engine, p: data.attacker as number }),
		),
		casualties:
			(attackerArmy * (data.attackerLosses as number)) / 100 +
			(defenderArmy * (data.defenderLosses as number)) / 100,
	}
	window.battles.push(sample)
	if (!tracker.warGovernment.has(warIdx)) return
	tracker.warBattles.set(warIdx, (tracker.warBattles.get(warIdx) ?? 0) + 1)
	const strength = data.attacker === war.attacker ? attackerArmy : defenderArmy
	const previous = tracker.lastStrength.get(warIdx)
	if (previous !== undefined && previous > 0)
		window.repeatStrength.push(strength / previous)
	tracker.lastStrength.set(warIdx, strength)
	if (
		attackerWon &&
		data.province === war.defender &&
		data.attacker === war.attacker
	) {
		const loserRevenue = ECONOMY.revenue({ state: engine, p: war.defender })
		if (loserRevenue > 0)
			window.sacks.push((data.plunder as number) / loserRevenue)
	}
	if (tracker.firstBattle.has(warIdx)) return
	tracker.firstBattle.add(warIdx)
	for (const nation of [war.attacker, war.defender]) {
		window.firstBattleRealm++
		if (
			engine.treasuryCurrent[nation] <
			exhaustionFloor({ engine, nation, probe: tracker.probe })
		)
			window.firstBattleBelowExhaustion++
	}
}

function warEnding({ engine, note }: WarEndingParams): WarEnding {
	const data = note.data
	const war = engine.wars[data.war as number]
	if (data.reason === "enforced") return "capital"
	if (data.reason === "both exhausted") return "exhaustion"
	if (
		["no target", "no troops", "not sovereign"].includes(data.reason as string)
	)
		return "stalled"
	if (
		MILITARY.exhausted({ state: engine, nation: war.attacker }) ||
		MILITARY.exhausted({ state: engine, nation: war.defender })
	)
		return "exhaustion"
	return "settlement"
}

function observeNote({ engine, tracker, note }: ObserveNoteParams): void {
	const window = tracker.window
	const data = note.data
	if (note.tag === "war started") {
		if (note.time < engine.time) return
		const attacker = data.attacker as number
		const defender = data.defender as number
		const government = family({ state: engine, p: attacker })
		tracker.warGovernment.set(data.war as number, government)
		const startedWar = engine.wars[data.war as number]
		if (startedWar.goal === "claim") window.claimsPressed++
		const crown = STATE.warSides({ war: startedWar }).crown
		tracker.warInVassal.set(
			data.war as number,
			crown >= 0 &&
				STATE.diplomaticOverlord({ state: engine, nation: crown }) >= 0,
		)
		window.warStarts[government]++
		if (
			tracker.vassalageEnded.some(
				(ended) =>
					ended.time === note.time &&
					ended.data.overlord === attacker &&
					ended.data.vassal === defender,
			)
		)
			window.counterWars++
		for (const nation of [attacker, defender]) {
			tracker.recovering.delete(nation)
			const surplus = tracker.probe.surplus({ state: engine, p: nation })
			const safe = tracker.probe.safe({ state: engine, p: nation })
			if (surplus <= 0 || safe <= 0) continue
			window.warStartTreasury.push({
				government: family({ state: engine, p: nation }),
				band: distanceBand({ engine, nation }),
				inSurplus: engine.treasuryCurrent[nation] / surplus,
				inSafe: engine.treasuryCurrent[nation] / safe,
			})
		}
	} else if (note.tag === "rebellion") {
		if (note.time < engine.time) return
		const government = family({
			state: engine,
			p: data.overlord as number,
		})
		window.rebellions[government]++
		window.rebellionsByGoal[data.goal === "throne" ? "throne" : "independence"][
			government
		]++
	} else if (note.tag === "backing repaid") {
		window.backingRepaid[data.pact as keyof typeof window.backingRepaid]++
	} else if (note.tag === "rebels backed") {
		if (data.via === "overlord") window.backersViaOverlord++
		if (
			data.backer ===
			STATE.diplomaticOverlord({ state: engine, nation: data.crown as number })
		)
			window.backersOverlord++
		if (
			STATE.diplomaticOverlord({
				state: engine,
				nation: data.backer as number,
			}) === data.crown
		)
			window.backersDisloyalVassal++
	} else if (note.tag === "personal union continued") {
		window.unionsContinued++
	} else if (note.tag === "succession") {
		if ((data.foreignClaimant as number) >= 0) window.claimCandidates++
	} else if (note.tag === "tribute withheld") {
		window.tributeWithheld++
	} else if (note.tag === "alliance formed") {
		window.alliancesFormed++
	} else if (note.tag === "alliance ended") {
		window.alliancesEnded++
	} else if (note.tag === "vassalized") {
		window.vassalsFormed++
	} else if (note.tag === "call refused") {
		window.callsRefused++
	} else if (note.tag === "disposition changed") {
		if (data.cause === "aid") window.dispositionAid++
		if (data.cause === "abandoned") window.dispositionAbandoned++
	} else if (note.tag === "peaceful annexation") {
		window.peacefulAnnexations++
	} else if (note.tag === "province released") {
		window.provincesReleased++
	} else if (note.tag === "vassalage ended") {
		window.vassalageEnded++
		const cause = typeof data.cause === "string" ? data.cause : "structural"
		window.vassalageEndedByCause[cause] =
			(window.vassalageEndedByCause[cause] ?? 0) + 1
		if (typeof data.disposition === "string") {
			const level = data.disposition
			window.vassalageEndedByDisposition[level] =
				(window.vassalageEndedByDisposition[level] ?? 0) + 1
		}
		if (data.cause === "regime change") window.throneVassalFreed++
		tracker.vassalageEnded = tracker.vassalageEnded.filter(
			(ended) => ended.time === note.time,
		)
		tracker.vassalageEnded.push(note)
	} else if (note.tag === "siege started") {
		window.siegeStarts++
	} else if (note.tag === "siege ended") {
		window.siegeEndings.push({
			outcome: data.outcome as string,
			phases: data.phases as number,
		})
	} else if (note.tag === "battle") {
		observeBattle({ engine, tracker, note })
	} else if (note.tag === "raid") {
		const raider = data.raider as number
		const raids = window.raids[family({ state: engine, p: raider })]
		raids.count++
		if (!data.success) return
		raids.success++
		raids.loot += data.loot as number
		const safe = tracker.probe.safe({ state: engine, p: raider })
		if (safe > 0 && engine.treasuryCurrent[raider] >= safe * (1 - 1e-9))
			raids.atSafe++
	} else if (note.tag === "war ended") {
		const warIdx = data.war as number
		const war = engine.wars[warIdx]
		for (const nation of [war.attacker, war.defender]) {
			if (!STATE.isSovereign({ state: engine, p: nation })) continue
			const government = family({ state: engine, p: nation })
			const max = targetStrength({ state: engine, p: nation })
			if (max > 0)
				window.strengthAfterWar[government].push(
					MILITARY.armySize({ state: engine, nation }) / max,
				)
			if (
				government !== "monarchy" &&
				engine.treasuryCurrent[nation] <
					tracker.probe.safe({ state: engine, p: nation })
			)
				tracker.recovering.set(nation, note.time)
		}
		const government = tracker.warGovernment.get(warIdx)
		if (government === undefined) return
		window.cutOffJoined += data.joined as number
		if ((data.joined as number) > 0) window.cutOffJoinedWars++
		window.completed.push({
			years: (note.time - war.startTime) / STATE.yearMs,
			government,
			attackerWon: data.winner === war.attacker,
			ending: warEnding({ engine, note }),
			outcome: data.outcome as PeaceOutcome,
			payment: data.payment as number,
			goal: war.goal,
			backers: war.backers.length,
			inVassal: tracker.warInVassal.get(warIdx) ?? false,
			rebelIndependent:
				war.goal === "independence" && data.winner === war.defender,
			battles: tracker.warBattles.get(warIdx) ?? 0,
			score: data.score as number,
			capitalHeld: (data.capital as number) > 0,
			enforced: data.reason === "enforced",
			reason: data.reason as string,
			defenderIndemnity:
				data.outcome === "cession" && data.payer === war.defender,
			attackerIndemnity:
				data.outcome === "cession" && data.payer === war.attacker,
		})
		tracker.warGovernment.delete(warIdx)
		tracker.warInVassal.delete(warIdx)
		tracker.warBattles.delete(warIdx)
		tracker.lastStrength.delete(warIdx)
	}
}

function attach({ engine, probe, initialTies }: AttachParams): AttachedTracker {
	const tracker = {
		probe,
		warGovernment: new Map(),
		warInVassal: new Map(),
		warBattles: new Map(),
		lastStrength: new Map(),
		firstBattle: new Set<number>(),
		vassalageEnded: [] as EngineNote[],
		recovering: new Map(),
		peaceYears: new Map(),
		window: emptyWindow(),
	}
	for (const kind of ["alliance", "vassal", "union", "war"] as const)
		tracker.window.firstTiePairs[kind] = initialTies.snapshot.ties[kind].pairs
	const events = engine.events
	const push = events.push.bind(events)
	events.push = (...notes) => {
		for (const note of notes) observeNote({ engine, tracker, note })
		return push(...notes)
	}
	const runTax = TAX.runTax
	TAX.runTax = (params) => {
		const { state, nation } = params
		const sovereign = STATE.isSovereign({ state, p: nation })
		const overlord = STATE.diplomaticOverlord({ state, nation })
		const receivers = state.indemnities
			.filter(
				(entry) =>
					entry.payer === nation &&
					entry.until > state.time &&
					STATE.isSovereign({ state, p: entry.receiver }),
			)
			.map((entry) => entry.receiver)
		const nominal = 0
		runTax(params)
		if (!sovereign) return
		const budget = TREASURY_BUDGET.get({ state, p: nation })
		const fiscal = tracker.window.fiscal[family({ state, p: nation })]
		fiscal.revenue += budget.taxes
		fiscal.maintenance += probe.maintenance({ state, p: nation })
		fiscal.army -= budget.armyExpenses
		fiscal.leakage += probe.leakage({ state, p: nation })
		fiscal.unpaid += nominal
		if (budget.tribute < 0) {
			fiscal.tributePaid -= budget.tribute
			tracker.window.fiscal[family({ state, p: overlord })].tributeReceived -=
				budget.tribute
		}
		if (budget.indemnity < 0) {
			fiscal.indemnityPaid -= budget.indemnity
			for (const receiver of receivers)
				tracker.window.fiscal[
					family({ state, p: receiver })
				].indemnityReceived += PEACE.indemnityShare * budget.taxes
		}
	}
	return {
		tracker,
		detach: () => {
			TAX.runTax = runTax
			events.push = push
		},
	}
}

function sample({ engine, tracker, relations }: SampleParams): void {
	const window = tracker.window
	for (let nation = 0; nation < engine.P; nation++) {
		if (
			engine.desolate[nation] ||
			engine.stateless[nation] ||
			!STATE.isSovereign({ state: engine, p: nation })
		)
			continue
		const government = family({ state: engine, p: nation })
		const population = STATE.getNationPopulation({
			state: engine,
			root: nation,
		})
		const army = MILITARY.armySize({ state: engine, nation })
		const atWar = MILITARY.atWar({ state: engine, nation })
		window.sovereignYears[government]++
		window.armySize[government].push(army)
		if (population > 0) window.armyShare[government].push(army / population)
		if (atWar) {
			window.atWarYears[government]++
			let deployed = 0
			for (const war of COMMITMENT.warsOf({ state: engine, nation }))
				deployed += COMMITMENT.soldiers({ state: engine, nation, war })
			window.deployed[government].push(deployed)
		}
		const treasury = engine.treasuryCurrent[nation]
		const surplus = tracker.probe.surplus({ state: engine, p: nation })
		const safe = tracker.probe.safe({ state: engine, p: nation })
		const totals = window.treasury[government]
		const role: TreasuryRole =
			STATE.diplomaticOverlord({ state: engine, nation }) >= 0
				? "vassal"
				: [...engine.relationColumns[nation]].some(
							(other) =>
								STATE.diplomaticOverlord({ state: engine, nation: other }) ===
								nation,
						)
					? "overlord"
					: "free"
		const roleTotals = window.treasuryByRole[role]
		if (surplus > 0 && safe > 0) {
			totals.positiveYears++
			roleTotals.positiveYears++
			totals.ratios.push(treasury / safe)
			roleTotals.ratios.push(treasury / safe)
			if (treasury < 0) totals.negative++
			if (treasury < 0) roleTotals.negative++
			if (treasury > safe) totals.aboveSafe++
			if (treasury > 5 * safe) totals.aboveFiveSafe++
			window.treasuryByBand[distanceBand({ engine, nation })].push(
				treasury / safe,
			)
		} else {
			totals.nonPositiveSurplus++
			if (treasury < 0) totals.nonPositiveNegative++
		}
		const peace = atWar ? 0 : (tracker.peaceYears.get(nation) ?? 0) + 1
		tracker.peaceYears.set(nation, peace)
		if (peace >= LONG_PEACE_YEARS && government === "monarchy") {
			window.longPeaceRealm++
			if (treasury < 0) window.longPeaceNegative++
		}
	}
	for (const [nation, since] of tracker.recovering) {
		if (
			!STATE.isSovereign({ state: engine, p: nation }) ||
			engine.provinceWars[nation].length > 0
		) {
			window.recoveryCensored++
			tracker.recovering.delete(nation)
		} else if (
			engine.treasuryCurrent[nation] >=
			tracker.probe.safe({ state: engine, p: nation }) * (1 - 1e-9)
		) {
			window.recoveryYears.push((engine.time - since) / STATE.yearMs)
			tracker.recovering.delete(nation)
		}
	}
	if (!relations) return
	window.vassalSamples++
	for (const kind of ["alliance", "vassal", "union", "war"] as const) {
		const pairs = relations.snapshot.ties[kind].pairs
		window.lastTiePairs[kind] = pairs
	}
	window.invalidAlliances += relations.invalidAlliances
	window.mixedGovernmentUnions += relations.mixedGovernmentUnions
	const beforeDispositions = { ...window.dispositionPairs }
	const beforeVassalDispositions = { ...window.vassalDispositionPairs }
	for (let nation = 0; nation < engine.P; nation++) {
		if (
			engine.desolate[nation] ||
			!STATE.isSovereign({ state: engine, p: nation })
		)
			continue
		for (const other of engine.relationColumns[nation])
			if (STATE.diplomaticOverlord({ state: engine, nation }) === other) {
				window.vassalPairs++
				const level = STATE.getDisposition({
					state: engine,
					a: nation,
					b: other,
				})
				window.vassalDispositionPairs[level] =
					(window.vassalDispositionPairs[level] ?? 0) + 1
				if (STATE.diplomaticOverlord({ state: engine, nation: other }) >= 0)
					window.vassalsChained++
			}
		for (const other of STATE.getNationNeighbors({ state: engine, nation })) {
			if (other < nation) continue
			const disposition = STATE.getDisposition({
				state: engine,
				a: nation,
				b: other,
			})
			window.dispositionPairs[disposition] =
				(window.dispositionPairs[disposition] ?? 0) + 1
			const name =
				RELATION_NAMES[
					STATE.getRelation({ state: engine, a: nation, b: other })
				]
			window.relationPairs[name] = (window.relationPairs[name] ?? 0) + 1
		}
	}
	window.lastDispositionPairs = Object.fromEntries(
		Object.entries(window.dispositionPairs).map(([level, count]) => [
			level,
			count - (beforeDispositions[level] ?? 0),
		]),
	)
	window.lastVassalDispositionPairs = Object.fromEntries(
		Object.entries(window.vassalDispositionPairs).map(([level, count]) => [
			level,
			count - (beforeVassalDispositions[level] ?? 0),
		]),
	)
}

function summarize({ tracker }: SummarizeParams): MilitaryReport {
	const window = tracker.window
	const report: MilitaryReport = {}
	const armySizes = FAMILIES.flatMap(
		(government) => window.armySize[government],
	)
	for (const [name, q] of [
		["p10", 0.1],
		["p25", 0.25],
		["p50", 0.5],
		["p75", 0.75],
		["p90", 0.9],
		["max", 1],
	] as const)
		report[`armySize.${name}`] = quantile({ values: armySizes, q })
	for (const government of FAMILIES) {
		const years = window.sovereignYears[government]
		const sovereigns = years / 100
		report[`sovereignYears.${government}`] = years
		report[`activeWarShare.${government}`] =
			window.atWarYears[government] / Math.max(1, years)
		report[`armyShare.p50.${government}`] = median(window.armyShare[government])
		report[`armyShare.p90.${government}`] = p90(window.armyShare[government])
		report[`armySize.p50.${government}`] = median(window.armySize[government])
		report[`armySize.p90.${government}`] = p90(window.armySize[government])
		report[`deployed.p50.${government}`] = median(window.deployed[government])
		report[`deployed.p90.${government}`] = p90(window.deployed[government])
		report[`strengthAfterWar.p50.${government}`] = median(
			window.strengthAfterWar[government],
		)
		report[`warStarts.n.${government}`] = window.warStarts[government]
		report[`warStarts.perSovereign.${government}`] =
			window.warStarts[government] / Math.max(1e-9, sovereigns)
		report[`rebellions.n.${government}`] = window.rebellions[government]
		for (const goal of ["independence", "throne"] as const)
			report[`rebellions.${goal}.n.${government}`] =
				window.rebellionsByGoal[goal][government]
		report[`rebellions.perSovereign.${government}`] =
			window.rebellions[government] / Math.max(1e-9, sovereigns)
		const raids = window.raids[government]
		report[`raids.n.${government}`] = raids.count
		report[`raids.successShare.${government}`] =
			raids.success / Math.max(1, raids.count)
		report[`raids.lootPerSuccess.${government}`] =
			raids.loot / Math.max(1, raids.success)
		report[`raids.atSafeShare.${government}`] =
			raids.atSafe / Math.max(1, raids.success)
		const fiscal = window.fiscal[government]
		const revenue = Math.max(1e-12, fiscal.revenue)
		report[`fiscal.revenue.${government}`] = fiscal.revenue
		report[`fiscal.maintenanceShare.${government}`] =
			fiscal.maintenance / revenue
		report[`fiscal.armyShare.${government}`] = fiscal.army / revenue
		report[`fiscal.leakageShare.${government}`] = fiscal.leakage / revenue
		report[`fiscal.unpaidShare.${government}`] = fiscal.unpaid / revenue
		report[`fiscal.tributePaidShare.${government}`] =
			fiscal.tributePaid / revenue
		report[`fiscal.tributeReceivedShare.${government}`] =
			fiscal.tributeReceived / revenue
		report[`fiscal.indemnityPaidShare.${government}`] =
			fiscal.indemnityPaid / revenue
		report[`fiscal.indemnityReceivedShare.${government}`] =
			fiscal.indemnityReceived / revenue
		report[`fiscal.netShare.${government}`] =
			(fiscal.revenue -
				fiscal.maintenance -
				fiscal.army -
				fiscal.leakage -
				fiscal.tributePaid +
				fiscal.tributeReceived -
				fiscal.indemnityPaid +
				fiscal.indemnityReceived) /
			revenue
		const treasury = window.treasury[government]
		const positive = Math.max(1, treasury.positiveYears)
		report[`treasury.ratio.p50.${government}`] = median(treasury.ratios)
		report[`treasury.negativeShare.${government}`] =
			treasury.negative / positive
		report[`treasury.aboveSafeShare.${government}`] =
			treasury.aboveSafe / positive
		report[`treasury.aboveFiveSafeShare.${government}`] =
			treasury.aboveFiveSafe / positive
		report[`treasury.nonPositiveSurplusYears.${government}`] =
			treasury.nonPositiveSurplus
		report[`treasury.nonPositiveNegativeShare.${government}`] =
			treasury.nonPositiveNegative / Math.max(1, treasury.nonPositiveSurplus)
		const starts = window.warStartTreasury.filter(
			(start) => start.government === government,
		)
		report[`warStartTreasury.inSurplus.p50.${government}`] = median(
			starts.map((start) => start.inSurplus),
		)
		report[`warStartTreasury.inSafe.p50.${government}`] = median(
			starts.map((start) => start.inSafe),
		)
	}
	for (const role of ROLES) {
		const totals = window.treasuryByRole[role]
		report[`treasury.ratio.p50.role.${role}`] = median(totals.ratios)
		report[`treasury.negativeShare.role.${role}`] =
			totals.negative / Math.max(1, totals.positiveYears)
		report[`treasury.roleYears.${role}`] = totals.positiveYears
	}
	report["fiscal.tributeImbalance"] = Math.abs(
		FAMILIES.reduce(
			(sum, t) =>
				sum + window.fiscal[t].tributePaid - window.fiscal[t].tributeReceived,
			0,
		),
	)
	for (const band of BANDS) {
		report[`treasury.ratio.p50.${band}`] = median(window.treasuryByBand[band])
		report[`treasury.bandYears.${band}`] = window.treasuryByBand[band].length
		const starts = window.warStartTreasury.filter(
			(start) => start.band === band,
		)
		report[`warStartTreasury.inSafe.p50.${band}`] = median(
			starts.map((start) => start.inSafe),
		)
	}
	const totalSovereigns =
		FAMILIES.reduce((sum, t) => sum + window.sovereignYears[t], 0) / 100
	report["vassalageEnded.n"] = window.vassalageEnded
	for (const [cause, count] of Object.entries(window.vassalageEndedByCause))
		report[`vassalage.ended.cause.${cause}`] = count
	report["alliances.invalid"] = window.invalidAlliances
	const sovereignYears = Math.max(1, totalSovereigns * 100)
	report["ties.alliance.formed.perSovereignYear"] =
		window.alliancesFormed / sovereignYears
	report["ties.alliance.ended.perSovereignYear"] =
		window.alliancesEnded / sovereignYears
	report["ties.vassal.formed.perSovereignYear"] =
		window.vassalsFormed / sovereignYears
	const vassalTiesEnded = Math.max(
		0,
		(window.firstTiePairs.vassal ?? 0) +
			window.vassalsFormed -
			(window.lastTiePairs.vassal ?? 0),
	)
	report["ties.vassal.ended.perSovereignYear"] =
		vassalTiesEnded / sovereignYears
	report["vassalage.ended.implicit.n"] = Math.max(
		0,
		vassalTiesEnded - window.vassalageEnded,
	)
	report["vassalageEnded.perVassal"] =
		window.vassalageEnded /
		Math.max(1e-9, window.vassalPairs / Math.max(1, window.vassalSamples))
	report["counterWars.n"] = window.counterWars
	report["peacefulAnnexations.n"] = window.peacefulAnnexations
	report["provincesReleased.n"] = window.provincesReleased
	report["wars.cutOffJoined.n"] = window.cutOffJoined
	report["wars.cutOffJoined.wars"] = window.cutOffJoinedWars
	const relationTotal = Object.values(window.relationPairs).reduce(
		(sum, count) => sum + count,
		0,
	)
	for (const [name, count] of Object.entries(window.relationPairs))
		report[`relationShare.${name}`] = count / Math.max(1, relationTotal)
	report["warStarts.n"] = FAMILIES.reduce(
		(sum, t) => sum + window.warStarts[t],
		0,
	)
	report["warStarts.perSovereign"] =
		report["warStarts.n"] / Math.max(1e-9, totalSovereigns)
	const completed = window.completed
	const monarchyLed = completed.filter((war) => war.government === "monarchy")
	report["wars.completed.n"] = completed.length
	report["wars.years.p50"] = median(completed.map((war) => war.years))
	report["wars.years.p90"] = p90(completed.map((war) => war.years))
	report["wars.monarchy.completed.n"] = monarchyLed.length
	report["wars.monarchy.years.p50"] = median(
		monarchyLed.map((war) => war.years),
	)
	report["wars.monarchy.years.p90"] = p90(monarchyLed.map((war) => war.years))
	report["wars.attackerWinShare"] = share(
		completed.map((war) => war.attackerWon),
	)
	for (const ending of ["capital", "settlement", "stalled", "exhaustion"]) {
		report[`wars.ending.${ending}`] = share(
			completed.map((war) => war.ending === ending),
		)
		report[`wars.monarchy.ending.${ending}`] = share(
			monarchyLed.map((war) => war.ending === ending),
		)
		const years = completed
			.filter((war) => war.ending === ending)
			.map((war) => war.years)
		report[`wars.years.ending.${ending}.p50`] = median(years)
		report[`wars.years.ending.${ending}.p90`] = p90(years)
	}
	report["wars.years.p25"] = quantile({
		values: completed.map((war) => war.years),
		q: 0.25,
	})
	report["wars.years.p75"] = quantile({
		values: completed.map((war) => war.years),
		q: 0.75,
	})
	for (const outcome of WAR_OUTCOMES)
		report[`wars.outcome.${outcome}`] = share(
			completed.map((war) => war.outcome === outcome),
		)
	const nonRebel = completed.filter(
		(war) => !STATE.isRebelGoal({ goal: war.goal }),
	)
	for (const side of ["attacker", "defender", "none"] as const)
		for (const outcome of WAR_OUTCOMES)
			report[`wars.side.${side}.${outcome}`] = nonRebel.filter(
				(war) =>
					war.outcome === outcome &&
					(NO_VICTOR_OUTCOMES.includes(outcome)
						? "none"
						: war.attackerWon
							? "attacker"
							: "defender") === side,
			).length
	for (const goal of ["conquest", "independence", "throne", "claim"]) {
		const scores = completed
			.filter((war) => war.goal === goal)
			.map((war) => war.score)
		for (const [name, q] of [
			["p10", 0.1],
			["p50", 0.5],
			["p90", 0.9],
		] as const)
			report[`wars.score.${goal}.${name}`] = quantile({ values: scores, q })
	}
	for (const reason of [
		"enforced",
		"defended",
		"both exhausted",
		"offensive spent",
		"offensive repelled",
		"peace bought",
		"negotiated",
		"no target",
		"no troops",
		"not sovereign",
		"claim lapsed",
	])
		report[`wars.reason.${reason}`] = share(
			completed.map((war) => war.reason === reason),
		)
	for (const [name, q] of [
		["p10", 0.1],
		["p50", 0.5],
		["p90", 0.9],
	] as const)
		report[`wars.score.negotiated.${name}`] = quantile({
			values: completed
				.filter((war) => war.reason === "negotiated")
				.map((war) => war.score),
			q,
		})
	report["wars.outcome.cession.defenderIndemnity"] = share(
		completed.map((war) => war.defenderIndemnity),
	)
	report["wars.outcome.cession.attackerIndemnity"] = share(
		completed.map((war) => war.attackerIndemnity),
	)
	const capitalHeld = completed.filter((war) => war.capitalHeld)
	report["wars.capitalHeldShare"] = ratio({
		count: capitalHeld.length,
		total: completed.length,
	})
	report["wars.capitalHeld.enforcedShare"] = share(
		capitalHeld.map((war) => war.enforced),
	)
	for (const government of FAMILIES) {
		const wars = completed.filter((war) => war.government === government)
		report[`wars.outcome.bought peace.${government}`] = share(
			wars.map((war) => war.outcome === "bought peace"),
		)
	}
	report["wars.indemnityPerCentury"] = FAMILIES.reduce(
		(sum, government) => sum + window.fiscal[government].indemnityPaid,
		0,
	)
	report["wars.boughtPeacePerCentury"] = completed.reduce(
		(sum, war) => sum + (war.outcome === "bought peace" ? war.payment : 0),
		0,
	)
	const rebelWars = completed.filter((war) => war.goal === "independence")
	const allRebelWars = completed.filter((war) =>
		STATE.isRebelGoal({ goal: war.goal }),
	)
	const throneWars = completed.filter((war) => war.goal === "throne")
	report["rebelWars.completed.n"] = rebelWars.length
	report["rebelWars.independent.n"] = rebelWars.filter(
		(war) => war.rebelIndependent,
	).length
	report["rebelWars.successShare"] = ratio({
		count: report["rebelWars.independent.n"],
		total: rebelWars.length,
	})
	report["throneWars.completed.n"] = throneWars.length
	for (const [outcome, name] of [
		["regime change", "regimeChange"],
		["submission", "submission"],
		["cession", "cession"],
	] as const)
		report[`throneWars.${name}.n`] = throneWars.filter(
			(war) => war.outcome === outcome,
		).length
	const rebelWon = (war: (typeof allRebelWars)[number]) =>
		war.outcome === "independence" ||
		war.outcome === "regime change" ||
		(war.outcome === "cession" && war.goal === "throne")
	const rebelOutcomes = [...new Set(allRebelWars.map((war) => war.outcome))]
	for (const side of ["rebels", "loyalists", "none"] as const)
		for (const outcome of rebelOutcomes)
			report[`rebellions.side.${side}.${outcome}`] = allRebelWars.filter(
				(war) =>
					war.outcome === outcome &&
					(NO_VICTOR_OUTCOMES.includes(outcome)
						? "none"
						: rebelWon(war)
							? "rebels"
							: "loyalists") === side,
			).length
	report["rebelWars.backed.share"] = share(
		allRebelWars.map((war) => war.backers > 0),
	)
	report["backers.perBackedWar"] =
		allRebelWars.reduce((sum, war) => sum + war.backers, 0) /
		Math.max(1, allRebelWars.filter((war) => war.backers > 0).length)
	for (const backed of [true, false]) {
		const wars = allRebelWars.filter((war) => war.backers > 0 === backed)
		report[`rebelWars.successShare.${backed ? "backed" : "unbacked"}`] = share(
			wars.map(
				(war) =>
					war.outcome === "independence" ||
					war.outcome === "regime change" ||
					(war.outcome === "cession" && war.goal === "throne"),
			),
		)
	}
	report["rebelWars.inVassal.n"] = allRebelWars.filter(
		(war) => war.inVassal,
	).length
	for (const [name, q] of [
		["p25", 0.25],
		["p50", 0.5],
		["p75", 0.75],
		["p90", 0.9],
	] as const)
		report[`rebelWars.years.${name}`] = quantile({
			values: allRebelWars.map((war) => war.years),
			q,
		})
	report["backers.viaOverlord.n"] = window.backersViaOverlord
	report["backers.overlord.n"] = window.backersOverlord
	report["backers.disloyalVassal.n"] = window.backersDisloyalVassal
	report["throneWars.vassalFreed.n"] = window.throneVassalFreed
	report["unions.mixedGovernment.n"] =
		window.mixedGovernmentUnions / Math.max(1, window.vassalSamples)
	report["unions.continued.n"] = window.unionsContinued
	report["claims.candidates.n"] = window.claimCandidates
	report["claims.pressed.n"] = window.claimsPressed
	const claimWars = completed.filter((war) => war.goal === "claim")
	report["claimWars.completed.n"] = claimWars.length
	report["claimWars.union.n"] = claimWars.filter(
		(war) => war.outcome === "union",
	).length
	report["claimWars.lapsed.n"] = claimWars.filter(
		(war) => war.outcome === "lapsed",
	).length
	report["claimWars.years.mean"] =
		claimWars.reduce((sum, war) => sum + war.years, 0) /
		Math.max(1, claimWars.length)
	report["claimWars.years.max"] = Math.max(
		0,
		...claimWars.map((war) => war.years),
	)
	for (const [pact, count] of Object.entries(window.backingRepaid))
		report[`backing.repaid.${pact}.n`] = count
	report["tribute.withheld.n"] = window.tributeWithheld
	report["calls.refused.n"] = window.callsRefused
	report["disposition.aid.n"] = window.dispositionAid
	report["disposition.abandoned.n"] = window.dispositionAbandoned
	report["vassals.chained.n"] =
		window.vassalsChained / Math.max(1, window.vassalSamples)
	for (const [level, count] of Object.entries(
		window.vassalageEndedByDisposition,
	))
		report[`vassalage.ended.perVassalYear.${level.toLowerCase()}`] =
			count / Math.max(1, window.vassalDispositionPairs[level] ?? 0)
	const dispositionTotal = Object.values(window.dispositionPairs).reduce(
		(sum, n) => sum + n,
		0,
	)
	for (const [level, count] of Object.entries(window.dispositionPairs))
		report[`dispositions.${level.toLowerCase()}.share`] =
			count / Math.max(1, dispositionTotal)
	const horizonDispositionTotal = Object.values(
		window.lastDispositionPairs,
	).reduce((sum, n) => sum + n, 0)
	for (const [level, count] of Object.entries(window.lastDispositionPairs))
		report[`dispositions.${level.toLowerCase()}.horizon.share`] =
			count / Math.max(1, horizonDispositionTotal)
	const vassalDispositionTotal = Object.values(
		window.vassalDispositionPairs,
	).reduce((sum, n) => sum + n, 0)
	for (const [level, count] of Object.entries(window.vassalDispositionPairs))
		report[`vassals.disposition.${level.toLowerCase()}.share`] =
			count / Math.max(1, vassalDispositionTotal)
	const horizonVassalDispositionTotal = Object.values(
		window.lastVassalDispositionPairs,
	).reduce((sum, n) => sum + n, 0)
	for (const [level, count] of Object.entries(
		window.lastVassalDispositionPairs,
	))
		report[`vassals.disposition.${level.toLowerCase()}.horizon.share`] =
			count / Math.max(1, horizonVassalDispositionTotal)
	const battles = window.battles
	report["battles.n"] = battles.length
	for (const kind of ["open", "ambush", "river crossing"])
		report[`battles.kind.${kind}`] = battles.filter(
			(battle) => battle.kind === kind,
		).length
	report["battles.kind.siege"] = window.siegeStarts
	report["sieges.n"] = window.siegeStarts
	report["sieges.completed.n"] = window.siegeEndings.length
	report["sieges.phases.p50"] = median(
		window.siegeEndings.map((siege) => siege.phases),
	)
	report["sieges.phases.p90"] = p90(
		window.siegeEndings.map((siege) => siege.phases),
	)
	report["sieges.phases.p99"] = quantile({
		values: window.siegeEndings.map((siege) => siege.phases),
		q: 0.99,
	})
	for (const outcome of [
		"surrendered",
		"starved out",
		"betrayed",
		"stormed",
		"relieved",
		"lifted",
	])
		report[`sieges.outcome.${outcome}`] = window.siegeEndings.filter(
			(siege) => siege.outcome === outcome,
		).length
	report["battles.perCompletedWar"] =
		battles.length / Math.max(1, completed.length)
	for (const [name, q] of [
		["p25", 0.25],
		["p50", 0.5],
		["p75", 0.75],
		["p90", 0.9],
		["max", 1],
	] as const)
		report[`wars.battles.${name}`] = quantile({
			values: completed.map((war) => war.battles),
			q,
		})
	report["wars.battles.noneShare"] = share(
		completed.map((war) => war.battles === 0),
	)
	report["battles.attackerWinShare"] = share(
		battles.map((battle) => battle.attackerWon),
	)
	report["battles.attackerLossPct.p50"] = median(
		battles.map((battle) => battle.attackerLossPct),
	)
	report["battles.defenderLossPct.p50"] = median(
		battles.map((battle) => battle.defenderLossPct),
	)
	report["battles.casualties"] = battles.reduce(
		(sum, battle) => sum + battle.casualties,
		0,
	)
	const uneven = battles.filter((battle) => battle.weakerWon !== null)
	report["battles.weaker.n"] = uneven.length
	report["battles.weaker.wins"] = uneven.filter(
		(battle) => battle.weakerWon,
	).length
	report["battles.weakerWinShare"] = ratio({
		count: report["battles.weaker.wins"],
		total: uneven.length,
	})
	report["battles.repeatStrength.p50"] = median(window.repeatStrength)
	report["battles.waterTargets"] = battles.filter(
		(battle) => battle.water,
	).length
	for (const result of [
		"inconclusive",
		"normal",
		"decisive",
		"rout",
		"uncontested",
	]) {
		report[`battles.result.${result}`] = share(
			battles.map((battle) => battle.result === result),
		)
		const initial = battles.filter((battle) => battle.initial === result)
		if (initial.length > 0)
			report[`battles.routShare.initial.${result}`] = share(
				initial.map((battle) => battle.routed),
			)
	}
	const contested = battles.filter((battle) => battle.result !== "uncontested")
	report["battles.routShare"] = share(contested.map((battle) => battle.routed))
	for (const [label, lo, hi] of [
		["none", 0, 1e-9],
		["low", 1e-9, 0.25],
		["high", 0.25, 2],
	] as const) {
		const band = contested.filter(
			(battle) => battle.shortfall >= lo && battle.shortfall < hi,
		)
		report[`battles.routShare.shortfall.${label}`] = share(
			band.map((battle) => battle.routed),
		)
	}
	const terrains = new Set(battles.map((battle) => battle.topography))
	for (const topography of terrains) {
		const group = battles.filter((battle) => battle.topography === topography)
		report[`battles.byTopography.${topography}.n`] = group.length
		report[`battles.byTopography.${topography}.attackerWinShare`] = share(
			group.map((battle) => battle.attackerWon),
		)
	}
	const vegetations = new Set(battles.map((battle) => battle.vegetation))
	for (const vegetation of vegetations) {
		const group = battles.filter((battle) => battle.vegetation === vegetation)
		report[`battles.byVegetation.${vegetation}.n`] = group.length
		report[`battles.byVegetation.${vegetation}.attackerWinShare`] = share(
			group.map((battle) => battle.attackerWon),
		)
	}
	const levels = new Set(battles.map((battle) => battle.techLevel))
	for (const level of levels) {
		const group = battles.filter((battle) => battle.techLevel === level)
		report[`battles.byTechLevel.${level}.n`] = group.length
		report[`battles.byTechLevel.${level}.attackerWinShare`] = share(
			group.map((battle) => battle.attackerWon),
		)
	}
	report["sacks.n"] = window.sacks.length
	report["sacks.inRevenue.p50"] = median(window.sacks)
	report["firstBattle.monarchy.n"] = window.firstBattleRealm
	report["firstBattle.paidBelowExhaustionShare"] = ratio({
		count: window.firstBattleBelowExhaustion,
		total: window.firstBattleRealm,
	})
	report["longPeace.monarchy.n"] = window.longPeaceRealm
	report["longPeace.paidNegativeShare"] = ratio({
		count: window.longPeaceNegative,
		total: window.longPeaceRealm,
	})
	report["recovery.n"] = window.recoveryYears.length
	report["recovery.years.p50"] = median(window.recoveryYears)
	report["recovery.censored"] = window.recoveryCensored
	tracker.window = emptyWindow()
	tracker.window.firstTiePairs = window.lastTiePairs
	return report
}

const LOG_GROUPS: [string, string[]][] = [
	[
		"army",
		[
			"armyShare.p50",
			"armyShare.p90",
			"armySize.p50",
			"deployed.p50",
			"strengthAfterWar.p50",
		],
	],
	[
		"conflict",
		[
			"warStarts.perSovereign",
			"rebellions.perSovereign",
			"activeWarShare",
			"raids.n",
			"raids.successShare",
		],
	],
	[
		"fiscal",
		[
			"fiscal.maintenanceShare",
			"fiscal.armyShare",
			"fiscal.leakageShare",
			"fiscal.netShare",
			"treasury.ratio.p50",
			"treasury.negativeShare",
			"treasury.aboveFiveSafeShare",
		],
	],
]

const LOG_TOTALS = [
	"warStarts.n",
	"wars.completed.n",
	"wars.years.p50",
	"wars.years.p90",
	"wars.monarchy.years.p50",
	"wars.attackerWinShare",
	"wars.ending.stalled",
	"wars.ending.exhaustion",
	"rebelWars.successShare",
	"battles.n",
	"battles.kind.open",
	"battles.kind.ambush",
	"battles.kind.river crossing",
	"sieges.n",
	"sieges.completed.n",
	"sieges.phases.p50",
	"sieges.phases.p90",
	"sieges.phases.p99",
	"battles.attackerWinShare",
	"battles.weakerWinShare",
	"battles.routShare",
	"vassalageEnded.n",
	"counterWars.n",
	"peacefulAnnexations.n",
	"firstBattle.paidBelowExhaustionShare",
	"longPeace.paidNegativeShare",
	"recovery.years.p50",
]

function format(value: number | undefined): string {
	if (value === undefined || Number.isNaN(value)) return "-"
	if (Math.abs(value) >= 1000) return value.toFixed(0)
	if (Math.abs(value) >= 10) return value.toFixed(1)
	if (Math.abs(value) >= 0.01 || value === 0) return value.toFixed(3)
	return value.toExponential(2)
}

function log({ reports, log: write }: LogMilitaryParams): void {
	for (const [group, keys] of LOG_GROUPS) {
		write(`${group} by government (monarchy/tribal/republic)`)
		for (const { from, to, military } of reports)
			write(
				`${`${from}-${to}`.padEnd(11)} ${keys
					.map(
						(key) =>
							`${key}=${FAMILIES.map((t) => format(military[`${key}.${t}`])).join("/")}`,
					)
					.join("  ")}`,
			)
	}
	write("military totals")
	for (const { from, to, military } of reports)
		write(
			`${`${from}-${to}`.padEnd(11)} ${LOG_TOTALS.map((key) => `${key}=${format(military[key])}`).join("  ")}`,
		)
}

export const MILITARY_REPORT = {
	fiscalProbe: FISCAL_PROBE,
	attach,
	sample,
	summarize,
	log,
}
