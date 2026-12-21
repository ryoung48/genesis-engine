import type { WarDetail, WarList, WarLookup, WarSummary, WarSummaryRef } from "@/model/starreach/war/summary/types"

const WAR_SUMMARY_MAX = 300

function detailOf({ state, war }: WarLookup): WarDetail | null {
	const active = state.wars.active.find((entry) => entry.id === war)
	if (active !== undefined) {
		return {
			id: active.id,
			attacker: active.attacker,
			defender: active.defender,
			casusBelli: active.casusBelli,
			attackerGoal: active.attackerGoal,
			defenderGoal: active.defenderGoal,
			start: active.start,
			end: -1,
			members: active.participants.map((participant) => ({ empire: participant.empire, side: participant.side })),
			battles: active.battles,
			samples: active.samples,
			outcome: "active",
			how: "ongoing",
			systemsTransferred: 0,
			systemsReturned: 0,
			coloniesTransferred: 0,
			subjugated: false,
			released: false,
		}
	}
	return state.wars.records.find((record) => record.id === war) ?? null
}

function summarize({ detail }: { detail: WarDetail }): WarSummary {
	let peak = 0
	for (const sample of detail.samples) peak = Math.max(peak, sample.attackers, sample.defenders)
	return {
		id: detail.id,
		attacker: detail.attacker,
		defender: detail.defender,
		casusBelli: detail.casusBelli,
		start: detail.start,
		end: detail.end,
		outcome: detail.outcome,
		how: detail.how,
		members: detail.members.length,
		battles: detail.battles.length,
		peakExhaustion: peak,
	}
}

function list({ state }: WarSummaryRef): WarList {
	const ids = [...state.wars.active.map((war) => war.id), ...state.wars.records.map((record) => record.id)]
	const newest = ids.sort((a, b) => b - a)
	const details = newest.slice(0, WAR_SUMMARY_MAX).map((id) => detailOf({ state, war: id })!)
	return { summaries: details.map((detail) => summarize({ detail })), total: ids.length }
}

export const WAR_SUMMARY = { WAR_SUMMARY_MAX, list, detail: detailOf }
