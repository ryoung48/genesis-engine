import { COMPONENTS } from "@/model/starreach/designs/components"
import { DESIGN_STATS } from "@/model/starreach/designs/stats"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierKey } from "@/model/starreach/modifiers/types"
import { TEXT } from "@/model/shared/text"
import type { Fleet, FleetRef } from "@/model/starreach/fleets/types"
import { SHIP_RANKS } from "@/model/starreach/combat/ranks"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import type { Ship } from "@/model/starreach/fleets/ships/types"
import { CELLS } from "@/model/starreach/panels/cells"
import { PARTS } from "@/model/starreach/panels/parts"
import { TABLES } from "@/model/starreach/tables"
import type { ClassParams, ShipGroup } from "./types"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { NAMES } from "@/model/starreach/names"

function composition(fleet: Fleet) {
	const counts = new Map<string, number>()
	for (const ship of fleet.ships)
		counts.set(ship.kind, (counts.get(ship.kind) ?? 0) + 1)
	return [...counts].map(([kind, count]) => ({ kind, count }))
}

function groups({ state, fleet }: FleetRef): ShipGroup[] {
	const { empire } = fleet
	const sets = new Map<string, Ship[]>()
	for (const ship of fleet.ships) {
		const key = ship.kind + "#" + ship.design
		const set = sets.get(key)
		if (set) set.push(ship)
		else sets.set(key, [ship])
	}
	return Array.from(sets, ([key, ships]) => {
		const first = ships[0]!
		const design = SHIPS.isCivilian(first.kind) ? undefined : state.designs[empire]?.designs[first.design]
		const ranks = SHIP_RANKS.RANKS.flatMap((row, rank) => {
			const count = ships.filter((ship) => ship.rank === rank).length
			return count ? [count + " " + row.name] : []
		})
		const upkeep = PARTS.amounts({ ...SHIPS.upkeepOf({ state, empire, ship: first }) })
		const kind = TEXT.titleCase(TEXT.words(first.kind))
		const actorClass = state.actors.classes.find((entry) => entry.empire === empire && entry.design === first.design)
		return {
			key,
			name: design === undefined ? kind : actorClass !== undefined ? TEXT.titleCase(actorClass.ship.replaceAll(/[-_]/g, " ")) : className({ empire, design: first.design }) + "-class " + kind,
			kind: first.kind,
			count: ships.length,
			condition: (["hull", "armor", "shield"] as const).flatMap((layer) => {
				const max = ships.reduce((sum, ship) => sum + ship.max[layer], 0)
				return max > 0 ? [{ layer, max, current: ships.reduce((sum, ship) => sum + ship.layers[layer], 0) }] : []
			}),
			stats: PARTS.lines([
				design !== undefined && ["Role", TEXT.words(design.role)],
				design !== undefined && ["Fleet power", CELLS.number(FLEET_POWER.ofShips({ state, empire, ships }))],
				design !== undefined && ["Damage per day", CELLS.number(design.stats.damagePerTick * COMPONENTS.TICKS_PER_DAY)],
				design !== undefined && design.stats.pointDefensePerTick > 0 && ["Point defense per day", CELLS.number(design.stats.pointDefensePerTick * COMPONENTS.TICKS_PER_DAY)],
				design !== undefined && ["Evasion", PARTS.percent(design.stats.evasion)],
				design !== undefined && ["Tracking", PARTS.percent(design.stats.tracking)],
				design !== undefined && ["Hold range", CELLS.number(design.stats.holdRange)],
				["Design speed", CELLS.number(SHIPS.speedFactors({ state, empire, ship: first, fleet: fleet.id }).base)],
				design !== undefined && ["Naval size", CELLS.number(design.stats.navalSize)],
				design !== undefined && ["Experience", ranks.join(", ")],
				upkeep !== "" && ["Upkeep per ship", upkeep],
			]),
			parts: design === undefined ? [] : PARTS.ofDesign({ design }),
		}
	})
}

function leader({ state, fleet }: FleetRef) {
	return state.leaders[fleet.empire]?.roster.find(
		(candidate) =>
			candidate.assignment.kind === "fleet" && candidate.assignment.id === fleet.id,
	)
}

function commander(ref: FleetRef) {
	return leader(ref)?.name ?? "none"
}

function className({ empire, design }: ClassParams): string {
	const { familyStarts, familyEnds } = TABLES.leaderText()
	const seed = Math.imul(empire + 1, 73856093) ^ Math.imul(design + 1, 19349663)
	const start = familyStarts[(seed >>> 0) % familyStarts.length]!
	const end = familyEnds[(Math.imul(seed, 83492791) >>> 8) % familyEnds.length]!
	return start + end
}

function project({ state, fleet }: FleetRef) {
	return state.territory.projects.find((order) => order.ship === fleet.id)
}

function workPercent(ref: FleetRef): number {
	const { fleet } = ref
	if (fleet.inbound > 0 || fleet.travelLeft > 0 || fleet.jump.windup > 0) return -1
	if (fleet.role === "survey") {
		const assignment = KNOWLEDGE.assignment(ref)
		if(assignment?.kind==="archaeology") return Math.floor(100*(1-assignment.timer/TABLES.eventRules().constants[0].digDays))
		if (assignment?.kind === "anomaly")
			return Math.floor(100 * assignment.progress)
		if (!KNOWLEDGE.scientist(ref)) return -1
	}
	if (fleet.role === "survey" && fleet.surveyProgress > 0)
		return Math.min(
			100,
			Math.floor((100 * fleet.surveyProgress) / KNOWLEDGE.SURVEY_PROGRESS),
		)
	if (fleet.role !== "construction" || fleet.route.length) return -1
	const work = project(ref)
	if (!work || work.system !== fleet.system || !(work.totalDays > 0)) return -1
	return Math.max(
		0,
		Math.min(
			100,
			Math.floor((100 * (work.totalDays - work.remaining)) / work.totalDays),
		),
	)
}

function speeds(ref: FleetRef) {
	const { state, fleet } = ref
	const { empire } = fleet
	const sources = (key: ModifierKey) => [
		...MODIFIERS.explain({ state, scope: { kind: "empire", empire }, key }),
		...MODIFIERS.explain({ state, scope: { kind: "fleet", fleet: fleet.id }, key }),
	]
	const factors = (ship: FleetRef["fleet"]["ships"][number]) =>
		SHIPS.speedFactors({ state, empire, ship, fleet: fleet.id })
	let ship = fleet.ships[0]!
	let slow = factors(ship)
	for (const candidate of fleet.ships.slice(1)) {
		const next = factors(candidate)
		if (next.speed < slow.speed) {
			ship = candidate
			slow = next
		}
	}
	const components = []
	let hull = slow.base
	if (SHIPS.isCivilian(ship.kind)) {
		hull = SHIPS.CIVILIAN[ship.kind].speed
		if (hull > 0 && hull !== slow.base) components.push({ source: "Thrusters", value: slow.base / hull - 1 })
	} else {
		const design = state.designs[empire]!.designs[ship.design]!
		hull = COMPONENTS.hull({ id: design.hull }).speed
		const thruster = COMPONENTS.utility({ id: design.thruster })
		const computer = COMPONENTS.computer({ id: design.computer })
		if (thruster.value) components.push({ source: TEXT.words(design.thruster), value: thruster.value })
		if (computer.speed) components.push({ source: TEXT.words(design.computer), value: computer.speed })
		for (const id of DESIGN_STATS.componentIds(design)) {
			const value = COMPONENTS.utility({ id }).speed
			if (value) components.push({ source: TEXT.words(id), value })
		}
	}
	const system = TRAVEL.starFactor({ state, system: fleet.system })
	const speed = slow.speed * system
	const rate = KNOWLEDGE.rate(ref)
	return {
		ship: ship.kind, hull, components, base: slow.base,
		modifiers: slow.keys.flatMap(sources),
		cloak: slow.cloaked, system, speed, limited: slow.multiplier < 0.1,
		perDay: speed * TRAVEL.MOVEMENT.speedScale,
		survey: fleet.ships.some((item) => item.kind === "survey") ? {
			base: TRAVEL.MOVEMENT.surveySpeedMult,
			rate, days: rate > 0 ? Math.ceil(KNOWLEDGE.SURVEY_PROGRESS / rate) : null,
			work: KNOWLEDGE.SURVEY_PROGRESS, modifiers: sources("survey-speed"),
		} : null,
	}
}

function details(ref: FleetRef) {
	const { state, fleet } = ref
	const work = project(ref)
	const progress = workPercent(ref)
	const assignment =
		fleet.role === "survey" ? KNOWLEDGE.assignment(ref) : undefined
	const params = { state, empire: fleet.empire, system: fleet.system }
	const surveying =
		fleet.role === "survey" &&
		fleet.holding &&
		!assignment &&
		!KNOWLEDGE.isSurveyed(params)
	const target =
		assignment?.system === fleet.system
			? assignment.body
			: surveying
				? fleet.focus >= 0 ? fleet.focus : KNOWLEDGE.target(params)
				: work &&
						work.system === fleet.system &&
						work.body >= 0 &&
						work.kind !== "outpost"
					? work.body
					: -1
	const condition = (["hull", "armor", "shield"] as const).flatMap((layer) => {
		const max = fleet.ships.reduce((sum, ship) => sum + ship.max[layer], 0)
		if (max <= 0) return []
		const current = fleet.ships.reduce(
			(sum, ship) => sum + ship.layers[layer],
			0,
		)
		return [{ layer, percent: Math.round((100 * current) / max) }]
	})
	let status = "Idle"
	if (state.combat.fought.includes(fleet.id)) status = "In combat"
	else if (fleet.jump.windup > 0)
		status = "Jump in " + fleet.jump.windup + " days"
	else if (fleet.travelLeft > 0)
		status = fleet.flight ? "Traveling to system exit" : "Charging drive"
	else if (fleet.inbound > 0)
		status = "Approaching target · " + fleet.inbound + " days left"
	else if (work)
		status =
			work.kind === "colony"
				? "Colonizing"
				: "Building " +
					TEXT.words(work.kind) +
					" · " +
					work.remaining +
					" days left"
	else if (fleet.role === "survey" && !KNOWLEDGE.scientist(ref))
		status = "Needs scientist"
	else if(assignment?.kind==="archaeology") status=progress<0?"Traveling to dig site":"Excavating "+(assignment.step+1)+"/"+assignment.stages+" · "+progress+"% to next roll"
	else if (assignment?.kind === "anomaly")
		status =
			progress < 0
				? "Traveling to anomaly"
				: "Researching anomaly " + progress + "%"
	else if (surveying)
		status =
			"Surveying body " +
			(KNOWLEDGE.partial(params).length + 1) +
			" of " +
			state.worlds.systems.bodyCount[fleet.system] +
			" (" +
			Math.max(0, progress) +
			"%)"
	else if (fleet.holding) status = "Holding position"
	else if (fleet.route.length) status = "Preparing to depart"
	const destination =
		fleet.jump.windup > 0 ? fleet.jump.target : fleet.route.at(-1)?.system
	return {
		status,
		progress,
		target,
		condition,
		commander: commander(ref),
		composition: composition(fleet),
		groups: groups(ref),
		destination:
			destination === undefined
				? ""
				: NAMES.system({ state, system: destination }),
	}
}

export const FLEET_INFO = {
	composition,
	commander,
	leader,
	project,
	details,
	speeds,
	workPercent,
}
