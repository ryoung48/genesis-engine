import { FLAGS } from "@/model/starreach/flags"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SITUATION } from "@/model/starreach/situations"
import { SITUATION_STARTS } from "@/model/starreach/situations/starts"
import type { EmpireRef, RecordRef, StateRef } from "@/model/starreach/situations/paperclips/types"

const TYPE = "situation-paperclips"
const CIVIC = "machine-obsessional-directive"
const QUOTA_FLAG = "paperclips_once_again"
const FAILED_FLAG = "failed_paperclip_quota"
const PENALTY_FLAG = "paperclip_failure_active"
const GOODS = "consumer-goods"
const UNITY = "unity"
const FIRST_QUOTA = 6000 // scripted_variables/07_scripted_variables_machine_age.txt:39 (@paperclip_quota_ensign, the reference game)
const QUOTA_SCALING = 1.2 // scripted_variables/07_scripted_variables_machine_age.txt:45 (@paperclip_scaling_factor)
const RESTART_DAYS = 30 // events/machine_age_events_2.txt:cyber.5005 and cyber.5006 `after` (cyber.5000 days = 30)
const UNITY_DIVISOR = 3 // events/machine_age_events_2.txt:cyber.5005 option a (paperclips_reward|DIVISOR|3|)
const FAILURE_UNITY = -0.5 // static_modifiers/22_static_modifiers_machine_age.txt:956-960 (country_unity_produces_mult; the influence half has no mapped modifier)

function holds({ state, empire }: EmpireRef): boolean {
	return state.governments[empire]!.civics.includes(CIVIC)
}

function quotaOf({ state, empire }: EmpireRef): number {
	const flags = FLAGS.of({ state, empire })
	flags[QUOTA_FLAG] ??= FIRST_QUOTA
	return flags[QUOTA_FLAG]
}

function running({ state, empire }: EmpireRef): boolean {
	return state.situations.active.some((entry) => entry.type === TYPE && entry.empire === empire)
}

function lastEnd({ state, empire }: EmpireRef): number {
	return state.situations.records.filter((entry) => entry.type === TYPE && entry.empire === empire).reduce((day, entry) => Math.max(day, entry.end), -RESTART_DAYS)
}

function settle({ state, record }: RecordRef): void {
	const flags = FLAGS.of({ state, empire: record.empire })
	const stock = state.stockpiles[record.empire]!.resources
	const quota = quotaOf({ state, empire: record.empire })
	if (stock[GOODS] > quota) {
		stock[UNITY] += stock[GOODS] / UNITY_DIVISOR
		stock[GOODS] = 0
		flags[PENALTY_FLAG] = 0
	} else {
		flags[FAILED_FLAG] = 1
		flags[PENALTY_FLAG] = 1
		flags[QUOTA_FLAG] = Math.floor(quota / QUOTA_SCALING)
	}
	MODIFIERS.invalidate()
}

function month({ state }: StateRef): void {
	for (const record of state.situations.records) if (record.type === TYPE && record.outcome === "fail" && record.end === state.day) settle({ state, record })
	for (let empire = 0; empire < state.galaxy.homes.length; empire++) {
		if (!SITUATION_STARTS.playing({ state, empire }) || !holds({ state, empire }) || running({ state, empire })) continue
		if (state.day - lastEnd({ state, empire }) < RESTART_DAYS) continue
		quotaOf({ state, empire })
		SITUATION.start({ state, type: TYPE, empire, target: -1 })
	}
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "empire" || (state.flags[scope.empire]?.[PENALTY_FLAG] ?? 0) === 0) return {}
	return { "unity-output": FAILURE_UNITY } as ModifierSet
}

export const PAPERCLIPS = { month, modifierSource, quotaOf }
