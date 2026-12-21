import { TOXIFY } from "@/model/starreach/frontiers/toxify"
import { SITUATION } from "@/model/starreach/situations"
import { CONDITIONS } from "@/model/starreach/conditions"
import type { ResourceId } from "@/model/starreach/economy/types"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { COLONY_CONTEXT } from "@/model/starreach/sectors/context"
import type { ColonyRef, DecisionParams, DecisionResult, RowRef, StabilizesParams } from "@/model/starreach/sectors/decisions/types"
import { SECTOR_RECORDS } from "@/model/starreach/sectors/records"
import { TABLES } from "@/model/starreach/tables"
import type { DecisionRow } from "@/model/starreach/tables/types"
import type { StepParams } from "@/model/starreach/tick/registry/types"
import { WORLDS } from "@/model/starreach/worlds"

const TABLE = TABLES.decisions()
const ROWS = new Map(TABLE.decisions.map((row) => [row.id, row]))
const EFFECTS = new Map(TABLE.modifiers.map((row) => [row.id, TABLES.sumModifiers(row.modifiers)]))

function costOf({ state, colony, row }: RowRef): Record<string, number> {
	const context = COLONY_CONTEXT.of({ state, colony })
	return row.cost.find((tier) => CONDITIONS.evaluate({ predicate: tier.when, context }))?.resources ?? {}
}

function enactDays({ state, colony, row }: RowRef): number {
	return Math.max(0, CONDITIONS.weight({ weight: row.enactDays, context: COLONY_CONTEXT.of({ state, colony }) }))
}

function converts({ row }: Pick<RowRef, "row">): boolean {
	return row.effect.some((effect) => effect.op === "change-class")
}

function converting({ state, colony }: ColonyRef): boolean {
	return state.terraform.projects.some((project) => project.body === colony.body) || SECTOR_RECORDS.ofColony({ state, colony: colony.id })!.conversions.length > 0
}

function available({ state, colony }: ColonyRef): DecisionRow[] {
	const context = COLONY_CONTEXT.of({ state, colony })
	return TABLE.decisions.filter((row) => CONDITIONS.evaluate({ predicate: row.potential, context }))
}

function validate({ state, command }: DecisionParams): DecisionResult {
	const stock = state.stockpiles[command.empire]
	if (stock === undefined) return { accepted: false, reason: "invalid-empire" }
	const colony = state.colonies[command.colony]
	if (colony === undefined || colony.empire !== command.empire) return { accepted: false, reason: "unknown-colony" }
	const row = ROWS.get(command.decision)
	if (row === undefined) return { accepted: false, reason: "unknown-decision" }
	const context = COLONY_CONTEXT.of({ state, colony })
	if (!CONDITIONS.evaluate({ predicate: row.potential, context })) return { accepted: false, reason: "not-available" }
	if (!CONDITIONS.evaluate({ predicate: row.allow, context })) return { accepted: false, reason: "not-allowed" }
	if (row.effect.some((effect) => effect.op === "start-situation" && state.situations.active.some((entry) => entry.type === effect.situation && entry.target === colony.id))) return { accepted: false, reason: "not-allowed" }
	if (converts({ row }) && converting({ state, colony })) return { accepted: false, reason: "converting" }
	const cost = costOf({ state, colony, row })
	for (const [resource, amount] of Object.entries(cost)) {
		if (stock.resources[resource as ResourceId] < amount) return { accepted: false, reason: "unaffordable" }
	}
	return { accepted: true }
}

function apply({ state, command }: DecisionParams): void {
	const colony = state.colonies[command.colony]!
	const row = ROWS.get(command.decision)!
	const stock = state.stockpiles[command.empire]!
	for (const [resource, amount] of Object.entries(costOf({ state, colony, row }))) stock.resources[resource as ResourceId] -= amount
	const record = SECTOR_RECORDS.ofColony({ state, colony: command.colony })!
	for (const effect of row.effect) {
		if (effect.op === "set-capital") {
			colony.capitalTier = effect.tier
			continue
		}
		if (effect.op === "start-situation") {
			SITUATION.start({ state, type: effect.situation, empire: command.empire, target: command.colony })
			TOXIFY.start({ state, colony })
			continue
		}
		if (effect.op === "change-class") {
			record.conversions.push({ to: effect.to, due: state.day + enactDays({ state, colony, row }) })
			continue
		}
		record.modifiers = record.modifiers.filter((active) => active.id !== effect.modifier)
		if (effect.op === "add-modifier") {
			record.modifiers.push({ id: effect.modifier, expires: effect.days < 0 ? -1 : state.day + effect.days })
		}
	}
}

function month({ state }: StepParams): void {
	state.sectors.colonies.forEach((record, index) => {
		record.modifiers = record.modifiers.filter((active) => active.expires < 0 || active.expires > state.day)
		const due = record.conversions.filter((conversion) => conversion.due <= state.day)
		record.conversions = record.conversions.filter((conversion) => conversion.due > state.day)
		for (const conversion of due) {
			WORLDS.changeClass({ state, body: state.colonies[index]!.body, to: conversion.to, clearBlockers: false, rerollDeposits: false })
		}
	})
}

function activeIds({ state, colony }: ColonyRef): string[] {
	const ids = (SECTOR_RECORDS.ofColony({ state, colony: colony.id })?.modifiers ?? []).map((active) => active.id)
	const penalElsewhere = state.colonies.some(
		(other) => other.id !== colony.id && other.empire === colony.empire && SECTOR_RECORDS.ofColony({ state, colony: other.id })?.modifiers.some((active) => active.id === PENAL_COLONY),
	)
	return penalElsewhere ? [...ids, PENAL_OTHER_PLANETS] : ids
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (scope.kind !== "colony") return {}
	const colony = state.colonies[scope.colony]
	if (colony === undefined) return {}
	const total: Record<string, number> = {}
	for (const id of activeIds({ state, colony })) {
		for (const [key, value] of Object.entries(EFFECTS.get(id) ?? {})) total[key] = (total[key] ?? 0) + value
	}
	return total as ModifierSet
}

const PENAL_COLONY = "penal-colony"
const PENAL_OTHER_PLANETS = "penal-colony-other-planets"
const STABILITY_KEYS = ["stability", "happiness", "amenities"] as const

function stabilizes({ row }: StabilizesParams): boolean {
	return !row.effect.some((effect) => effect.op === "set-capital") && row.effect.some(
		(effect) =>
			effect.op === "add-modifier" &&
			STABILITY_KEYS.some((key) => (EFFECTS.get(effect.modifier)?.[key] ?? 0) > 0),
	)
}

export const DECISIONS = { available, costOf, stabilizes, validate, apply, month, modifierSource }
