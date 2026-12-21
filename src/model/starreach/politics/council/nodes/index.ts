import { EMPIRE_TYPES } from "@/model/starreach/empire-types"
import { POOL } from "@/model/starreach/leaders/pool"
import { PROGRESSION } from "@/model/starreach/leaders/progression"
import type { Leader } from "@/model/starreach/leaders/types"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { NodeLeaderParams, NodeLevelParams, NodePositionParams, NodeRestoreParams, NodeSeatParams } from "@/model/starreach/politics/council/nodes/types"
import type { EmpireRef } from "@/model/starreach/politics/council/types"
import { STATE } from "@/model/starreach/state"
import { TABLES } from "@/model/starreach/tables"
import type { CouncilSeatRow } from "@/model/starreach/tables/types"
import { TEXT } from "@/model/shared/text"

const SEATS = TABLES.council().councilors.filter((row) => row.node)
const SEAT_BY_ID = new Map(SEATS.map((row) => [row.id, row]))
const NODE_BASIC_TRAITS = 1
const NODE_PREFIX = "gestalt-"
const BONUS_KEY = "restored-node-skill"

function gestalt({ state, empire }: EmpireRef): boolean {
	return EMPIRE_TYPES.gestalt({ empireType: state.empireTypes[empire]! })
}

function holder({ state, empire, row }: NodeSeatParams): Leader | undefined {
	return state.leaders[empire]?.roster.find((leader) => leader.isNode && leader.council === row.id)
}

function create({ state, empire, row }: NodeSeatParams): Leader {
	const candidate = POOL.draw({ state, empire, class: row.classes[0]!, rng: STATE.rng({ state }) })
	const leader = POOL.enlist({
		state,
		empire,
		candidate: {
			...candidate,
			name: `${TEXT.titleCase(row.id.slice(NODE_PREFIX.length))} Node`,
			birthDay: state.day,
			traits: [row.nodeSubclass, ...candidate.traits.slice(0, NODE_BASIC_TRAITS)],
			pendingNegative: 0,
		},
		isHeir: false,
	})
	leader.isNode = true
	leader.council = row.id
	return leader
}

function ensure({ state, empire }: EmpireRef): void {
	if (state.leaders[empire] === undefined || !gestalt({ state, empire })) return
	let added = false
	for (const row of SEATS) {
		if (holder({ state, empire, row }) !== undefined) continue
		create({ state, empire, row })
		added = true
	}
	if (added) MODIFIERS.invalidate()
}

function bonusSkill({ state, empire }: EmpireRef): number {
	return Math.max(0, Math.round(MODIFIERS.of({ state, scope: { kind: "empire", empire } })[BONUS_KEY] ?? 0))
}

function setLevel({ leader, level }: NodeLevelParams): void {
	leader.level = level
	leader.xp = level > 1 ? PROGRESSION.XP_THRESHOLDS[level - 2]! : 0
	leader.offer = []
}

function restore({ state, empire, position }: NodePositionParams): void {
	const row = SEAT_BY_ID.get(position)
	if (row === undefined) return
	const old = holder({ state, empire, row })
	const level = Math.min(old?.level ?? 1, 1 + bonusSkill({ state, empire }))
	const leaders = state.leaders[empire]!
	if (old !== undefined) leaders.roster = leaders.roster.filter((leader) => leader !== old)
	setLevel({ leader: create({ state, empire, row }), level })
	MODIFIERS.invalidate()
}

function launch({ state, empire, row }: NodeRestoreParams): void {
	for (const position of row.restores) restore({ state, empire, position })
}

function negative({ leader }: NodeLeaderParams): boolean {
	return leader.traits.some((id) => PROGRESSION.TRAIT_BY_ID.get(id)?.tier === "negative")
}

function worthRestoring({ state, empire, row }: NodeRestoreParams): boolean {
	return row.restores.some((position) => {
		const seat = SEAT_BY_ID.get(position)
		const node = seat === undefined ? undefined : holder({ state, empire, row: seat })
		return node !== undefined && negative({ leader: node })
	})
}

export const COUNCIL_NODES = { ensure, launch, worthRestoring, holder, seats: SEATS as readonly CouncilSeatRow[] }
