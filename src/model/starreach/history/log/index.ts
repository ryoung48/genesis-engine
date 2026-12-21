import { TEXT } from "@/model/shared/text"
import { EVENT_TEXT } from "@/model/starreach/events/text"
import { EVENT_WORK } from "@/model/starreach/events/work"
import { FLEETS } from "@/model/starreach/fleets"
import type {
	LogEntry,
	LogPage,
	LogRef,
	PageParams,
} from "@/model/starreach/history/log/types"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import { NAMES } from "@/model/starreach/names"
import { TABLES } from "@/model/starreach/tables"
import type { DiscoveryRow } from "./types"

const PAGE_SIZE = 200
const RELIC_KINDS = {
	found: "relic-found",
	activated: "relic-activated",
	taken: "relic-taken",
} as const

function wars({ state }: LogRef): LogEntry[] {
	const entries: LogEntry[] = []
	for (const war of state.wars.active) {
		entries.push({
			day: war.start,
			kind: "war-declared",
			empire: war.attacker,
			other: war.defender,
			ref: war.id,
			detail: war.casusBelli,
		})
	}
	for (const record of state.wars.records) {
		entries.push({
			day: record.start,
			kind: "war-declared",
			empire: record.attacker,
			other: record.defender,
			ref: record.id,
			detail: record.casusBelli,
		})
		entries.push({
			day: record.end,
			kind: "war-ended",
			empire: record.attacker,
			other: record.defender,
			ref: record.id,
			detail: `${record.outcome} ${record.how}`,
		})
	}
	return entries
}

function elsewhere({ state }: LogRef): LogEntry[] {
	const entries: LogEntry[] = []
	for (const record of state.revolts.records) {
		entries.push({
			day: record.end,
			kind: "revolt-ended",
			empire: record.empire,
			other: record.newEmpire,
			ref: record.colony,
			detail: record.outcome,
		})
	}
	for (const record of state.events.records) {
		entries.push({
			day: record.day,
			kind: "event-chain",
			empire: record.empire,
			other: record.other,
			ref: record.system,
			detail:
				record.kind === "archaeology" || record.kind === "anomaly"
					? (record.body < 0
							? NAMES.system({ state, system: record.system })
							: NAMES.body({ state, body: record.body })) +
						" · " +
						record.text.join(" / ")
					: EVENT_TEXT.recap({ lines: record.text }),
		})
	}
	for (const record of state.relics.records) {
		entries.push({
			day: record.day,
			kind: RELIC_KINDS[record.kind],
			empire: record.empire,
			other: record.other,
			ref: -1,
			detail: record.relic,
		})
	}
	for (const record of state.community.history) {
		entries.push({
			day: record.day,
			kind: "resolution",
			empire: record.proposer,
			other: -1,
			ref: -1,
			detail: `${TEXT.capitalize(TEXT.words(record.id))}: ${record.outcome}`,
		})
	}
	for (const record of state.actors.records) {
		if (record.awakenedDay >= 0)
			entries.push({
				day: record.awakenedDay,
				kind: "awakening",
				empire: record.empire,
				other: -1,
				ref: -1,
				detail: record.type,
			})
	}
	const { crisis } = state.actors
	if (crisis.empire >= 0 && crisis.spawnDay >= 0)
		entries.push({
			day: crisis.spawnDay,
			kind: "crisis",
			empire: crisis.empire,
			other: -1,
			ref: -1,
			detail: crisis.type,
		})
	const { winner } = state.score
	if (winner !== null)
		entries.push({
			day: Math.round(winner.years * PROGRESSION.DAYS_PER_YEAR),
			kind: "victory",
			empire: winner.empire,
			other: -1,
			ref: -1,
			detail: `${winner.crisis} ${Math.round(winner.score)}`,
		})
	return entries
}

function all({ state }: LogRef): LogEntry[] {
	const recorded: LogEntry[] = state.history.events.map((event) => ({
		...event,
	}))
	return [...recorded, ...wars({ state }), ...elsewhere({ state })].sort(
		(a, b) => a.day - b.day,
	)
}

function page({ entries, before, limit }: PageParams): LogPage {
	const older = entries.filter((entry) => entry.day < before)
	let start = Math.max(0, older.length - limit)
	while (start > 0 && older[start - 1]!.day === older[start]!.day) start--
	const shown = older.slice(start)
	return { entries: shown.reverse(), total: entries.length, more: start > 0 }
}

function discoveries({ state }: LogRef): DiscoveryRow[] {
	const rows: DiscoveryRow[] = []
	for (const chain of state.events.chains) {
		if (chain.kind !== "anomaly" && chain.kind !== "archaeology") continue
		const dig = chain.kind === "archaeology"
		const leader = state.leaders[chain.empire]?.roster.find(
			(entry) => entry.id === chain.leader,
		)
		const fleet = FLEETS.find({ state, id: chain.ship })
		const active =
			fleet && FLEETS.arrived({ fleet, system: chain.system }) && leader
		const rate = !active
			? 0
			: dig
				? EVENT_WORK.excavation({ state, chain }).speed
				: EVENT_WORK.anomalyRate({ state, chain, leader: active })
		const phase = TABLES.eventRules().constants[0].digDays
		const fraction = dig
			? chain.timer
				? 1 - chain.timer / phase
				: 0
			: chain.progress
		rows.push({
			id: chain.id,
			empire: chain.empire,
			kind: chain.kind,
			location:
				chain.body < 0
					? NAMES.system({ state, system: chain.system })
					: NAMES.body({ state, body: chain.body }),
			level: chain.level,
			chapter: chain.step + 1,
			stages: chain.stages,
			clues: chain.clues,
			scientist: leader?.name ?? "",
			status: !fleet
				? "Queued"
				: !active
					? "Traveling"
					: !rate
						? "Paused"
						: dig
							? "Excavating"
							: "Researching",
			days: state.events.work[chain.id]?.days ?? 0,
			percent: Math.floor(100 * fraction),
			remaining:
				rate > 0
					? Math.ceil((dig ? chain.timer : 1 - fraction) / rate - 1e-9)
					: -1,
			rewards: chain.lines,
		})
	}
	return rows.sort(
		(a, b) =>
			Number(!a.scientist) - Number(!b.scientist) ||
			b.days - a.days ||
			a.id - b.id,
	)
}

export const HISTORY_LOG = { discoveries, PAGE_SIZE, all, page }
