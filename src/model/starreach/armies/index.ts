import { GROUND_COMBAT } from "@/model/starreach/armies/ground-combat"
import { BOMBARDMENT } from "@/model/starreach/armies/bombardment"
import type { Bombarded } from "@/model/starreach/armies/bombardment/types"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { ORBIT } from "@/model/starreach/armies/orbit"
import { ROSTER } from "@/model/starreach/armies/roster"
import type { ModsCache } from "@/model/starreach/armies/roster/types"
import type {
	Army,
	ArmyParams,
	ArmyResult,
	ArmyStep,
	BuildParams,
	CarriedParams,
	ColonyArmiesParams,
	CostParams,
	DefendersParams,
	DefenseTargetParams,
	EmpireLedger,
	InvadeParams,
	InvasionParams,
	LandParams,
	Occupation,
	PowerParams,
	RecruitCost,
	RecruitOrder,
	ReleaseParams,
	RestingParams,
	SpawnDefenseParams,
	TransportParams,
} from "@/model/starreach/armies/types"
import { COLONY } from "@/model/starreach/colonies"
import { RELIC } from "@/model/starreach/relics"
import { PREREQUISITES } from "@/model/starreach/colonies/prerequisites"
import { COMBAT } from "@/model/starreach/combat"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { FLEETS } from "@/model/starreach/fleets"
import { SHIPS } from "@/model/starreach/fleets/ships"
import type { Fleet } from "@/model/starreach/fleets/types"
import type { StepParams, DomainRegistration } from "@/model/starreach/tick/registry/types"
import { TABLES } from "@/model/starreach/tables"

const TABLE = TABLES.armies()
const CONSTANTS = TABLE.constants[0]
const POPS_PER_JOB = TABLES.economy().constants[0].popsPerJob
const RECRUIT_QUEUE_LIMIT = 5

function holderOf({ state, colony }: ColonyArmiesParams): number {
	const entry = COLONY.of({ state, colony })
	return entry.occupier === COLONY.NO_OCCUPIER ? entry.empire : entry.occupier
}

function costOf({ state, empire, army }: CostParams): RecruitCost {
	const row = ROSTER.row({ kind: army })
	const mult = ROSTER.costMult({ state, empire })
	return { minerals: (row.cost.minerals ?? 0) * mult, upkeepEnergy: (row.upkeep.energy ?? 0) * mult }
}

function defenseTarget({ state, colony }: DefenseTargetParams): number {
	const entry = COLONY.of({ state, colony })
	const mods = COLONY.modifiers({ state, colony })
	const soldiers = entry.report.filled.soldier / POPS_PER_JOB
	return Math.max(0, Math.floor(COLONY.capital({ state, colony }).defenseArmies + soldiers + (mods["defense-armies"] ?? 0)))
}

function at({ state, colony }: ColonyArmiesParams): Army[] {
	return state.armies.armies.filter((army) => army.colony === colony && (army.place === "garrison" || army.place === "landed"))
}

function carried({ state, fleet }: CarriedParams): Army[] {
	const found = FLEETS.find({ state, id: fleet })
	if (found === undefined) return []
	const ships = new Set(found.ships.map((ship) => ship.id))
	return state.armies.armies.filter((army) => army.place === "transport" && ships.has(army.ship))
}

function underInvasion({ state, colony }: InvasionParams): boolean {
	const owner = COLONY.of({ state, colony }).empire
	return state.armies.armies.some((army) => army.colony === colony && (army.place === "landing" || army.place === "landed") && army.empire !== owner)
}

function spawnDefense({ state, colony, count }: SpawnDefenseParams): void {
	const entry = COLONY.of({ state, colony })
	const mods = ROSTER.mods({ state, empire: entry.empire, cache: new Map() })
	for (let i = 0; i < count; i++) {
		ROSTER.create({ state, empire: entry.empire, kind: "defense", place: "garrison", colony, ship: ROSTER.NO_SHIP, landingLeft: 0, mods })
	}
}

function garrisonOf({ state, colony }: DefendersParams): Army[] {
	return state.armies.armies.filter((army) => army.colony === colony && army.kind === "defense" && army.place === "garrison")
}

function fillGarrison({ state, colony }: DefendersParams): void {
	const entry = COLONY.of({ state, colony })
	if (entry.occupier !== COLONY.NO_OCCUPIER || underInvasion({ state, colony })) return
	const target = defenseTarget({ state, colony })
	const present = garrisonOf({ state, colony })
	if (present.length < target) spawnDefense({ state, colony, count: target - present.length })
	else if (present.length > target) ROSTER.destroy({ state, armies: present.slice(target) })
}

function reinforce({ state }: ArmyStep): void {
	const engaged = GROUND_COMBAT.engaged({ state })
	const cache: ModsCache = new Map()
	for (const army of state.armies.armies) {
		if (army.place === "landing" || engaged.has(army.colony)) continue
		const mods = ROSTER.mods({ state, empire: army.empire, cache })
		const top = ROSTER.maxHealth({ kind: army.kind, mods })
		army.health = Math.min(top, army.health + top * CONSTANTS.monthlyReinforce)
		const ceiling = ROSTER.maxMorale({ kind: army.kind, mods })
		army.morale = Math.min(ceiling, army.morale + ceiling * CONSTANTS.monthlyMoraleRegeneration)
	}
}

function month({ state }: StepParams): void {
	MODIFIERS.frozen(() => {
		reinforce({ state })
		for (const colony of state.colonies) fillGarrison({ state, colony: colony.id })
		for (let empire = 0; empire < state.stockpiles.length; empire++) ROSTER.refreshUpkeep({ state, empire })
	})
}

function emptyLedger(): EmpireLedger {
	return { assaultLost: 0, defenseLost: 0, assaultPeak: 0, popsKilled: 0 }
}

function addEmpire({ state }: StepParams): void {
	state.armies.ledger.push(emptyLedger())
}

function seed({ state }: StepParams): void {
	state.armies.ledger = state.species.map(emptyLedger)
	for (const colony of state.colonies) fillGarrison({ state, colony: colony.id })
}

function resting({ state, empire, system }: RestingParams): Fleet | undefined {
	return state.fleets.fleets.find(
		(fleet) => fleet.empire === empire && fleet.role === "transport" && fleet.system === system && fleet.travelLeft === 0 && fleet.route.length === 0,
	)
}

function embark({ state, empire, system, armyId }: TransportParams): void {
	const ship = SHIPS.create({ state, empire, kind: "transport", design: SHIPS.NO_DESIGN })
	const army = state.armies.armies.find((candidate) => candidate.id === armyId)!
	army.place = "transport"
	army.colony = ROSTER.NO_COLONY
	army.ship = ship.id
	const fleet = resting({ state, empire, system })
	if (fleet === undefined) FLEETS.spawn({ state, empire, system, role: "transport", ships: [ship] })
	else fleet.ships.push(ship)
}

function recruit({ state }: ArmyStep): void {
	const served = new Set<number>()
	const kept: RecruitOrder[] = []
	for (const order of state.armies.recruits) {
		const entry = COLONY.of({ state, colony: order.colony })
		if (entry.empire !== order.empire) continue
		if (served.has(order.colony) || entry.occupier !== COLONY.NO_OCCUPIER) {
			kept.push(order)
			continue
		}
		served.add(order.colony)
		order.remaining -= 1
		if (order.remaining > 0) {
			kept.push(order)
			continue
		}
		const mods = ROSTER.mods({ state, empire: order.empire, cache: new Map() })
		const army = ROSTER.create({ state, empire: order.empire, kind: order.army, place: "transport", colony: ROSTER.NO_COLONY, ship: ROSTER.NO_SHIP, landingLeft: 0, mods })
		embark({ state, empire: order.empire, system: entry.system, armyId: army.id })
	}
	state.armies.recruits = kept
}

function sweepTransports({ state }: ArmyStep): void {
	const live = new Set<number>()
	for (const fleet of state.fleets.fleets) {
		if (fleet.role === "transport") for (const ship of fleet.ships) live.add(ship.id)
	}
	ROSTER.destroy({ state, armies: state.armies.armies.filter((army) => army.place === "transport" && !live.has(army.ship)) })
	for (const fleet of [...state.fleets.fleets]) {
		if (fleet.role !== "transport" || fleet.travelLeft > 0) continue
		const here = ORBIT.military({ state, system: fleet.system })
		if (!here.some((other) => COMBAT.hostile({ state, a: fleet.empire, b: other.empire })) || here.some((other) => other.empire === fleet.empire)) continue
		ROSTER.destroy({ state, armies: carried({ state, fleet: fleet.id }) })
		FLEETS.remove({ state, fleet })
	}
}

function land({ state, fleet, colony }: LandParams): void {
	const found = FLEETS.find({ state, id: fleet })!
	const landing = carried({ state, fleet })
	const boarded = new Set(landing.map((army) => army.ship))
	for (const army of landing) {
		army.place = "landing"
		army.colony = colony
		army.ship = ROSTER.NO_SHIP
		army.landingLeft = CONSTANTS.landingTimeDays
	}
	found.ships = found.ships.filter((ship) => !boarded.has(ship.id))
	if (found.ships.length === 0) FLEETS.remove({ state, fleet: found })
}

function touchdown({ state }: ArmyStep): void {
	for (const army of state.armies.armies) {
		if (army.place !== "landing") continue
		army.landingLeft -= 1
		if (army.landingLeft <= 0) army.place = "landed"
	}
}

function secure({ state }: ArmyStep): void {
	const colonies = new Set(state.armies.armies.filter((army) => army.place === "landed").map((army) => army.colony))
	for (const colony of colonies) {
		const entry = COLONY.of({ state, colony })
		const holder = holderOf({ state, colony })
		const here = at({ state, colony })
		if (here.some((army) => army.empire === holder)) continue
		const invaders = here.filter((army) => army.place === "landed" && COMBAT.hostile({ state, a: army.empire, b: holder }))
		if (invaders.length === 0) continue
		const counts = new Map<number, number>()
		for (const army of invaders) counts.set(army.empire, (counts.get(army.empire) ?? 0) + 1)
		const winner = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]![0]
		const occupier = winner === entry.empire ? COLONY.NO_OCCUPIER : winner
		if (occupier !== COLONY.NO_OCCUPIER && entry.occupier === COLONY.NO_OCCUPIER) RELIC.capture({ state, colony, occupier })
		entry.occupier = occupier
	}
}

function day({ state }: ArmyStep): Bombarded[] {
	recruit({ state })
	sweepTransports({ state })
	touchdown({ state })
	GROUND_COMBAT.day({ state })
	secure({ state })
	return BOMBARDMENT.day({ state })
}

function validateBuild({ state, command }: BuildParams): ArmyResult {
	const stock = state.stockpiles[command.empire]
	if (stock === undefined) return { accepted: false, reason: "invalid-empire" }
	const entry = state.colonies[command.colony]
	if (entry === undefined) return { accepted: false, reason: "unknown-colony" }
	if (entry.empire !== command.empire) return { accepted: false, reason: "not-owner" }
	if (entry.occupier !== COLONY.NO_OCCUPIER) return { accepted: false, reason: "occupied" }
	const kind = ROSTER.row({ kind: command.army })
	if (kind.defensive) return { accepted: false, reason: "not-assault" }
	if (!PREREQUISITES.met({ state, empire: command.empire, techs: kind.prerequisites })) return { accepted: false, reason: "missing-tech" }
	if (!ROSTER.buildable({ state, empire: command.empire, kind: command.army })) return { accepted: false, reason: "no-source" }
	if (state.armies.recruits.filter((order) => order.colony === command.colony).length >= RECRUIT_QUEUE_LIMIT) return { accepted: false, reason: "queue-full" }
	if (stock.resources.minerals < costOf({ state, empire: command.empire, army: command.army }).minerals) return { accepted: false, reason: "unaffordable" }
	return { accepted: true }
}

function validateInvade({ state, command }: InvadeParams): ArmyResult {
	if (state.stockpiles[command.empire] === undefined) return { accepted: false, reason: "invalid-empire" }
	const fleet = FLEETS.find({ state, id: command.fleet })
	if (fleet === undefined) return { accepted: false, reason: "unknown-fleet" }
	if (fleet.empire !== command.empire) return { accepted: false, reason: "not-owner" }
	if (fleet.role !== "transport") return { accepted: false, reason: "not-transport" }
	const entry = state.colonies[command.colony]
	if (entry === undefined) return { accepted: false, reason: "unknown-colony" }
	if (fleet.system !== entry.system || fleet.travelLeft > 0 || fleet.route.length > 0) return { accepted: false, reason: "wrong-system" }
	if (carried({ state, fleet: fleet.id }).length === 0) return { accepted: false, reason: "no-armies" }
	const holder = holderOf({ state, colony: command.colony })
	if (holder === command.empire || !COMBAT.hostile({ state, a: command.empire, b: holder })) return { accepted: false, reason: "not-at-war" }
	if (!ORBIT.controls({ state, empire: command.empire, system: entry.system })) return { accepted: false, reason: "system-not-controlled" }
	if (ORBIT.hostileShips({ state, empire: command.empire, system: entry.system })) return { accepted: false, reason: "hostile-ships" }
	return { accepted: true }
}

function validate({ state, command }: ArmyParams): ArmyResult {
	switch (command.kind) {
		case "build-army":
			return validateBuild({ state, command })
		case "invade":
			return validateInvade({ state, command })
	}
}

function apply({ state, command }: ArmyParams): void {
	switch (command.kind) {
		case "build-army": {
			state.stockpiles[command.empire]!.resources.minerals -= costOf({ state, empire: command.empire, army: command.army }).minerals
			state.armies.recruits.push({ empire: command.empire, colony: command.colony, army: command.army, remaining: ROSTER.row({ kind: command.army }).buildDays })
			return
		}
		case "invade":
			return land({ state, fleet: command.fleet, colony: command.colony })
	}
}

function occupations({ state }: ArmyStep): Occupation[] {
	return state.colonies
		.filter((entry) => entry.occupier !== COLONY.NO_OCCUPIER)
		.map((entry) => ({ colony: entry.id, owner: entry.empire, occupier: entry.occupier, system: entry.system, pops: COLONY.totalPops({ groups: entry.groups }) }))
}

function release({ state, colony }: ReleaseParams): void {
	const entry = COLONY.of({ state, colony })
	if (entry.occupier === COLONY.NO_OCCUPIER) return
	for (const army of at({ state, colony })) {
		if (army.empire === entry.occupier) embark({ state, empire: army.empire, system: entry.system, armyId: army.id })
	}
	entry.occupier = COLONY.NO_OCCUPIER
}

function power({ state, armies }: PowerParams): number {
	const cache: ModsCache = new Map()
	let total = 0
	for (const army of armies) {
		const mods = ROSTER.mods({ state, empire: army.empire, cache })
		const strength = ROSTER.maxHealth({ kind: army.kind, mods }) * ROSTER.meanDamage({ kind: army.kind, mods })
		total += CONSTANTS.armyMilitaryPowerScale * strength ** CONSTANTS.armyMilitaryPowerExponent
	}
	return total
}

const registration: DomainRegistration = {
	modifierSources: [{ label: "Devastation", source: DEVASTATION.modifierSource }],
	aiSteps: [],
	monthlySteps: [month],
	generationSteps: [seed],
}

export const ARMIES = {
	addEmpire,
	RECRUIT_QUEUE_LIMIT,
	registration,
	costOf,
	defenseTarget,
	at,
	carried,
	holderOf,
	validate,
	apply,
	day,
	month,
	occupations,
	release,
	power,
}
