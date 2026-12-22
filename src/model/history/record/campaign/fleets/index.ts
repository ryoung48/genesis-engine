import type {
	FleetFrame,
	FleetsAtParams,
	FleetTask,
	Leg,
	LegParams,
	TasksParams,
} from "@/model/history/record/campaign/fleets/types"
import { MARCH } from "@/model/history/record/campaign/march"
import type { WarSide } from "@/model/history/record/campaign/types"
import { STATE_CLOCK } from "@/model/history/sim/engine/state/clock"
import { VEC3 } from "@/model/shared/math/vec3"

const HOLD_MS = 30 * STATE_CLOCK.dayMs

function sideOf(attacked: boolean): WarSide {
	return attacked ? "attacker" : "defender"
}

function battles({ war, attacker }: TasksParams): FleetTask[] {
	return war.battles.flatMap((battle): FleetTask[] => {
		const simulated = battle.simulated
		if (!simulated) return []
		const initiative = sideOf(battle.attacker.countryId === attacker)
		const held = sideOf(initiative === "defender")
		const { naval, crossing } = simulated
		if (naval) {
			const ships = { attacker: 0, defender: 0 }
			ships[initiative] = naval.attackerShips - naval.attackerShipsLost
			ships[held] = naval.defenderShips - naval.defenderShipsLost
			const losses = { attacker: 0, defender: 0 }
			losses[initiative] = naval.attackerShipsLost
			losses[held] = naval.defenderShipsLost
			return [
				{
					kind: "battle",
					timeMs: battle.timeMs,
					endTimeMs: battle.timeMs + HOLD_MS,
					port: battle.locationProvinceId,
					initiative,
					winner:
						battle.attackerWon || naval.convoy?.through ? initiative : held,
					ships,
					losses,
					convoy: naval.convoy !== null,
				},
			]
		}
		if (!crossing) return []
		return [
			{
				kind: "escort",
				timeMs: battle.timeMs,
				endTimeMs: battle.timeMs,
				port: battle.attackerWon ? crossing.landing : crossing.embark,
				initiative,
				winner: initiative,
				ships: { attacker: null, defender: null },
				losses: { attacker: 0, defender: 0 },
				convoy: true,
			},
		]
	})
}

function sieges({ war, attacker }: TasksParams): FleetTask[] {
	return war.sieges.flatMap((siege) => {
		const initiative = sideOf(siege.besieger === attacker)
		const held = sideOf(initiative === "defender")
		const common = {
			port: siege.province,
			initiative,
			losses: { attacker: 0, defender: 0 },
		}
		const count = (besiegers: number | null, defenders: number | null) => {
			const ships: FleetTask["ships"] = { attacker: null, defender: null }
			ships[initiative] = besiegers
			ships[held] = defenders
			return ships
		}
		const list: FleetTask[] = []
		if (siege.crossing)
			list.push({
				...common,
				kind: "escort",
				timeMs: siege.timeMs,
				endTimeMs: siege.timeMs,
				port: siege.crossing.landing,
				winner: initiative,
				ships: count(siege.besiegerShips, null),
				convoy: true,
			})
		let closed: { timeMs: number; ships: number } | null =
			!siege.seaSupplied && siege.besiegerShips > 0
				? { timeMs: siege.timeMs, ships: siege.besiegerShips }
				: null
		const lift = (timeMs: number) => {
			if (closed)
				list.push({
					...common,
					kind: "blockade",
					timeMs: closed.timeMs,
					endTimeMs: timeMs,
					winner: initiative,
					ships: count(closed.ships, null),
					convoy: false,
				})
			closed = null
		}
		for (const beat of siege.beats) {
			if (beat.beat !== "blockade imposed" && beat.beat !== "blockade broken")
				continue
			const left = {
				besiegers: beat.besiegerShips - beat.besiegerShipsLost,
				defenders: beat.defenderShips - beat.defenderShipsLost,
			}
			const imposing = beat.beat === "blockade imposed"
			if (beat.outcome !== "uncontested") {
				const losses = { attacker: 0, defender: 0 }
				losses[initiative] = beat.besiegerShipsLost
				losses[held] = beat.defenderShipsLost
				list.push({
					...common,
					kind: "battle",
					timeMs: beat.timeMs,
					endTimeMs: beat.timeMs + HOLD_MS,
					initiative: imposing ? initiative : held,
					winner: beat.won === imposing ? initiative : held,
					ships: count(left.besiegers, left.defenders),
					losses,
					convoy: false,
				})
			}
			if (beat.effect === "supplied") lift(beat.timeMs)
			else if (beat.effect === "blockaded" || closed) {
				lift(beat.timeMs)
				closed = { timeMs: beat.timeMs, ships: left.besiegers }
			}
		}
		lift(siege.endTimeMs ?? Number.POSITIVE_INFINITY)
		return list
	})
}

function tasks(params: TasksParams): FleetTask[] {
	return [...battles(params), ...sieges(params)].sort(
		(a, b) => a.timeMs - b.timeMs,
	)
}

function leg({ march, arriveMs, free, timeMs, geometry }: LegParams): Leg {
	const departMs = Math.min(
		arriveMs,
		Math.max(free, arriveMs - march.days * STATE_CLOCK.dayMs),
	)
	const share =
		arriveMs > departMs ? (timeMs - departMs) / (arriveMs - departMs) : 1
	const { position } = MARCH.locate({
		geometry,
		march,
		day: march.days * Math.max(0, Math.min(1, share)),
	})
	return { position, moving: share > 0 && share < 1 && march.days > 0 }
}

function at({
	war,
	attacker,
	side,
	nation,
	rebel,
	convoying,
	army,
	techLevel,
	timeMs,
	geometry,
}: FleetsAtParams): FleetFrame | null {
	const base = war.navies?.[side]
	if (!base) return null
	const list = tasks({ war, attacker }).filter((task) =>
		task.kind === "battle"
			? (task.ships[side] ?? 0) + task.losses[side] > 0
			: task.initiative === side,
	)
	const past = list.filter((task) => task.timeMs <= timeMs)
	const next = list[past.length] ?? null
	const ships =
		past.findLast((task) => task.ships[side] !== null)?.ships[side] ??
		base.ships
	const water = (cell: number) => VEC3.at({ xyz: geometry.mesh.r_xyz, cell })
	const offshore = (province: number) =>
		water(MARCH.harbour({ geometry, province }))
	const last = past.at(-1) ?? null
	const stand = last && last.winner === side ? last.port : base.port
	if (stand < 0) return null
	const fleet: FleetFrame = {
		warId: war.id,
		nation,
		side,
		state: "anchored",
		role: "none",
		position: offshore(stand),
		ships,
		losses: 0,
		site: -1,
		rebel,
	}
	const battle = past.findLast(
		(task) => task.kind === "battle" && timeMs < task.endTimeMs,
	)
	if (battle)
		return {
			...fleet,
			state: "fighting",
			role: battle.initiative === side ? "attacking" : "defending",
			position: offshore(battle.port),
			losses: battle.losses[side],
			site: battle.port,
		}
	if (ships < 1) return null
	const blockade = past.findLast(
		(task) => task.kind === "blockade" && timeMs < task.endTimeMs,
	)
	if (blockade)
		return {
			...fleet,
			state: "blockading",
			role: "attacking",
			position: offshore(blockade.port),
			site: blockade.port,
		}
	if (army?.afloat)
		return { ...fleet, state: "sailing", position: army.position }
	if (convoying && timeMs >= convoying.boardMs)
		return {
			...fleet,
			position: water(
				timeMs < convoying.landMs ? convoying.embark : convoying.landing,
			),
		}
	const goal = convoying
		? { cell: convoying.embark, arriveMs: convoying.boardMs }
		: next && !(next.convoy && next.initiative === side)
			? {
					cell: MARCH.harbour({ geometry, province: next.port }),
					arriveMs: next.timeMs,
				}
			: null
	const march =
		goal &&
		MARCH.voyage({
			geometry,
			from: MARCH.harbour({ geometry, province: stand }),
			to: goal.cell,
			techLevel,
		})
	if (!march) return fleet
	const { position, moving } = leg({
		march,
		arriveMs: goal.arriveMs,
		free: last ? Math.min(last.endTimeMs, timeMs) : war.events[0].timeMs,
		timeMs,
		geometry,
	})
	return { ...fleet, state: moving ? "sailing" : "anchored", position }
}

export const FLEETS = { at }
