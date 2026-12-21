import type { GameState } from "@/model/starreach/state/types"

export type UnrestMeans = {
	empires: number
	active: number
	meanProgress: number
	maxProgress: number
	started: number
	breakaways: number
	failed: number
	aborted: number
	approaches: Record<string, number>
	cooldowns: number
	belowStartShare: number
	tradeUpkeep: number
}

const START_STABILITY = 25

export function unrestMeans(state: GameState): UnrestMeans {
	const { active, records, cooldowns } = state.revolts
	const approaches: Record<string, number> = {}
	for (const revolt of active) approaches[revolt.approach] = (approaches[revolt.approach] ?? 0) + 1
	const progress = active.map((revolt) => revolt.progress)
	return {
		empires: state.galaxy.homes.length,
		active: active.length,
		meanProgress: progress.length === 0 ? 0 : progress.reduce((sum, value) => sum + value, 0) / progress.length,
		maxProgress: progress.length === 0 ? 0 : Math.max(...progress),
		started: records.length + active.length,
		breakaways: records.filter((record) => record.outcome === "breakaway").length,
		failed: records.filter((record) => record.outcome === "failed").length,
		aborted: records.filter((record) => record.outcome === "aborted").length,
		approaches,
		cooldowns: cooldowns.length,
		belowStartShare: state.colonies.length === 0 ? 0 : state.colonies.filter((colony) => colony.stability.value < START_STABILITY).length / state.colonies.length,
		tradeUpkeep: state.stockpiles.reduce((sum, stock) => sum + stock.unrestTradeUpkeep, 0),
	}
}

export function checkEmpireArrays(state: GameState): void {
	const count = state.galaxy.homes.length
	const lengths: Record<string, number> = {
		stockpiles: state.stockpiles.length,
		governments: state.governments.length,
		leaders: state.leaders.length,
		empireTypes: state.empireTypes.length,
		techs: state.techs.length,
		research: state.research.length,
		designs: state.designs.length,
		traditions: state.traditions.length,
		policies: state.policies.length,
		edicts: state.edicts.length,
		factions: state.factions.length,
		council: state.council.length,
		profiles: state.composition.profiles.length,
		marketInternal: state.market.internal.length,
		marketLedgers: state.market.ledgers.length,
		armyLedger: state.armies.ledger.length,
		personalities: state.relations.personalities.length,
		strength: state.relations.strength.length,
		contact: Math.sqrt(state.relations.contact.length),
		closed: Math.sqrt(state.relations.closed.length),
		distance: Math.sqrt(state.relations.distance.length),
		trust: Math.sqrt(state.relations.trust.length),
		opinions: Math.sqrt(state.relations.opinions.length),
		intel: Math.sqrt(state.espionage.intel.length),
		surveyed: state.knowledge.surveyed.length / state.galaxy.systemCount,
		colors: state.galaxy.empireColors.length / 3,
		names: state.galaxy.empireNames.length,
	}
	for (const [name, length] of Object.entries(lengths)) {
		if (length !== count) throw new Error(`${name} has ${length} rows for ${count} empires`)
	}
	for (const group of state.colonies.flatMap((colony) => colony.groups)) {
		if (state.species[group.speciesId] === undefined) throw new Error(`group species ${group.speciesId} is not registered`)
	}
	for (const colony of state.colonies) {
		if (colony.empire < 0 || colony.empire >= count) throw new Error(`colony ${colony.id} owner ${colony.empire} is out of range`)
	}
}
