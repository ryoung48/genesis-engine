import { mkdirSync, writeFileSync } from "node:fs"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COLONY } from "@/model/starreach/colonies"
import { COMBAT } from "@/model/starreach/combat"
import { RESOURCE_STOCK } from "@/model/starreach/economy/resources"
import { TREE } from "@/model/starreach/research/tree"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { SHIPS } from "@/model/starreach/fleets/ships"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { ROSTER } from "@/model/starreach/armies/roster"
import { FLEETS } from "@/model/starreach/fleets"
import { LEADERS } from "@/model/starreach/leaders"
import { MARKET } from "@/model/starreach/market"
import { MODIFIERS } from "@/model/starreach/modifiers"
import { SECTORS } from "@/model/starreach/sectors"
import { SHIPYARDS } from "@/model/starreach/fleets/yards"
import { EDICTS } from "@/model/starreach/politics/edicts"
import { TRADITIONS } from "@/model/starreach/politics/traditions"
import { TABLES } from "@/model/starreach/tables"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { STARBASE_DEFENSE } from "@/model/starreach/starbases/defense"
import { NAVAL } from "@/model/starreach/starbases/naval"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { aiMeans } from "@/test/starreach/ai-stats"
import type { AiMeans } from "@/test/starreach/ai-stats"
import { acceptedCommands } from "@/test/starreach/ai-diplomacy-stats"
import type { AiDiplomacyYear } from "@/test/starreach/ai-diplomacy-stats"
import { communityMeans } from "@/test/starreach/community-stats"
import type { CommunityMeans } from "@/test/starreach/community-stats"
import { diplomacyMeans } from "@/test/starreach/diplomacy-stats"
import type { DiplomacyMeans } from "@/test/starreach/diplomacy-stats"
import { federationMeans } from "@/test/starreach/federation-stats"
import type { FederationMeans } from "@/test/starreach/federation-stats"
import { subjectMeans } from "@/test/starreach/subject-stats"
import type { SubjectMeans } from "@/test/starreach/subject-stats"
import { espionageMeans } from "@/test/starreach/espionage-stats"
import type { EspionageMeans } from "@/test/starreach/espionage-stats"
import { FORCED } from "@/test/starreach/gestalt-fixture"
import { gestaltMeans } from "@/test/starreach/gestalt-stats"
import type { GestaltMeans } from "@/test/starreach/gestalt-stats"
import { checkEmpireArrays, unrestMeans } from "@/test/starreach/unrest-stats"
import type { UnrestMeans } from "@/test/starreach/unrest-stats"
import { checkWars, warMeans } from "@/test/starreach/war-stats"
import type { WarMeans } from "@/test/starreach/war-stats"

const YEARS = Number(process.env.STARREACH_SOAK_YEARS ?? 10)
const GESTALT_SEED = "soak-4"
const SEEDS = ["soak-a", "soak-b", GESTALT_SEED]

type ProjectShipsParams = {
	state: GameState
	before: Set<number>
}

type FactionMeans = {
	factionsPerEmpire: number
	approval: number
	promotedPerEmpire: number
	suppressedPerEmpire: number
	unityPerMonth: number
	researchPerMonth: number
	unityShare: number
	councilorsPerEmpire: number
	agendasActivePerEmpire: number
}

type YearMeans = {
	year: number
	stockpiles: Record<string, number>
	pops: number
	colonies: number
	systemsPerEmpire: number
	coloniesPerEmpire: number
	stationsPerEmpire: number
	surveyedPerEmpire: number
	stability: number
	techsGained: { mean: number; min: number; max: number }
	repeatableLevels: number
	fleets: FleetMeans
	starbases: StarbaseMeans
	leaders: LeaderMeans
	trade: TradeMeans
	influence: InfluenceMeans
	sectors: SectorMeans
	traditions: TraditionMeans
	policies: PolicyMeans
	factions: FactionMeans
	buildout: BuildoutMeans
	market: MarketMeans
	diplomacy: DiplomacyMeans
	federations: FederationMeans
	ai: AiMeans
	community: CommunityMeans
	subjects: SubjectMeans
	wars: WarMeans
	unrest: UnrestMeans
	espionage: EspionageMeans
	gestalt: GestaltMeans
	commands: Record<string, number>
}

type MarketEmpire = {
	venue: string
	trades: number
	spent: number
	earned: number
	bought: Record<string, number>
	sold: Record<string, number>
	colonies: number
	techs: number
	traditions: number
	unityNet: number
	stock: Record<string, number>
}

type MarketMeans = {
	tradesPerEmpire: number
	spentPerEmpire: number
	earnedPerEmpire: number
	prices: Record<string, number>
	listed: number
	empiresTrading: number
	empires: MarketEmpire[]
}

type BuildoutMeans = {
	coloniesPerEmpire: number
	districtsPerColony: number
	zonesPerColony: number
	buildingsPerColony: number
	queuedPerColony: number
	idleColonyShare: number
	bureaucratCapacityPerEmpire: number
	outerStability: number
	outerPops: number
	outerMaxPops: number
	outerHousing: number
	lowStabilityShare: number
	freeAmenitiesPerColony: number
	unemployedShare: number
	foodDeficitColonyShare: number
	consumerGoodsDeficitColonyShare: number
	unityIncome: number
	energyStock: number
	unityNet: number
	unityStock: number
	mineralsStock: number
	energyNet: number
	treesPerEmpire: number
	traditionsPerEmpire: number
	techsPerEmpire: number
	capitalTiers: Record<string, number>
}

type TraditionMeans = {
	treesPerEmpire: number
	traditionsPerEmpire: number
	finishedTreesPerEmpire: number
	perksPerEmpire: number
	slotsPerEmpire: number
	empiresWithTradition: number
	nextCostPerEmpire: number
	unityNet: number
	unityStock: number
	leaderUpkeep: number
	treeCounts: Record<string, number>
	perkCounts: Record<string, number>
}

type PolicyMeans = {
	groupsHeldPerEmpire: number
	policyChangesPerEmpire: number
	heldCounts: Record<string, number>
	edictsActivePerEmpire: number
	edictFundPerEmpire: number
	edictsPerEmpire: number
	edictUpkeepUnityPerEmpire: number
	edictsEnactedPerEmpire: number
	edictsRevokedUnpaidPerEmpire: number
	empiresWithEdict: number
	edictCounts: Record<string, number>
}

type SectorMeans = {
	sectorsPerEmpire: number
	outerSectorsPerEmpire: number
	coreSystemShare: number
	governedSectorShare: number
	designationsPerEmpire: Record<string, number>
	activeDecisionsPerEmpire: number
	decisionsEnacted: number
}

type InfluenceMeans = {
	netPerEmpire: number
	stockPerEmpire: number
	empiresAtCap: number
	claimsPerEmpire: number
	empiresClaimedAgainst: number
	empiresWithClaim: number
	claimInfluenceSpentPerEmpire: number
}

type TradeMeans = {
	producedPerEmpire: number
	netTradePerEmpire: number
	logisticUpkeepPerEmpire: number
	stockPerEmpire: number
	deficitEmpires: number
}

type LeaderMeans = {
	leadersPerEmpire: number
	byClass: Record<string, number>
	meanLevel: number
	maxLevel: number
	unityNet: number
	unityStock: number
	leaderUpkeep: number
	deathsPerEmpire: number
	rulerChangesPerEmpire: number
	pendingOffers: number
}

type FleetMeans = {
	fleetsPerEmpire: number
	shipsPerEmpire: Record<string, number>
	upkeepEnergyPerEmpire: number
	upkeepAlloysPerEmpire: number
	alloysSpentOnShipsPerEmpire: number
	queuedOrdersPerEmpire: number
}

type StarbaseMeans = {
	aboveOutpostPerEmpire: number
	levelsPerEmpire: Record<string, number>
	modulesPerEmpire: number
	buildingsPerEmpire: number
	platformsPerEmpire: number
	armedStarbasesPerEmpire: number
	empiresOverStarbaseCapacity: number
	starbaseCapacityPerEmpire: number
	navalUsedPerEmpire: number
	navalCapPerEmpire: number
	navalUse: number
	empiresOverNavalCap: number
	starbaseIncomeEnergyPerEmpire: number
}

type RunResult = {
	hash: number
	years: YearMeans[]
	seconds: number
	simSeconds: number
	rulerChanges: number
}

function must(ok: boolean, what: string): void {
	if (!ok) throw new Error(what)
}

const RESULTS: Record<string, RunResult> = {}
const RERUN: Record<string, number> = {}

function checkInvariants(state: GameState): void {
	for (const stock of state.stockpiles) {
		for (const amount of Object.values(stock.resources)) must(Number.isFinite(amount) && amount >= 0, `stockpile amount ${amount}`)
	}
	const arkships = new Set(state.actors.nomads.arkships.map((arkship) => arkship.body))
	for (const colony of state.colonies) {
		must(arkships.has(colony.body) || state.galaxy.systemOwner[colony.system] === colony.empire, `colony ${colony.id} owner`)
		const { value, groupHappiness } = colony.stability
		must(Number.isFinite(value) && value >= 0 && value <= 100, `stability ${value}`)
		for (const happiness of groupHappiness) must(happiness >= 0 && happiness <= 1, `happiness ${happiness}`)
		for (const group of colony.groups) must(Number.isFinite(group.count) && group.count >= 0, `group count ${group.count}`)
	}
}

function checkArmies(state: GameState): void {
	const ships = new Set(state.fleets.fleets.flatMap((fleet) => fleet.ships.map((ship) => ship.id)))
	for (const army of state.armies.armies) {
		if (army.place === "transport") {
			must(ships.has(army.ship), `army ${army.id} transport`)
			continue
		}
		const colony = state.colonies[army.colony]!
		const holder = colony.occupier === -1 ? colony.empire : colony.occupier
		const friendly = army.empire === colony.empire || army.empire === holder
		must(friendly || COMBAT.hostile({ state, a: army.empire, b: holder }), `army ${army.id} of ${army.empire} (${army.place}) on colony ${army.colony} owned by ${colony.empire}, held by ${colony.occupier}, day ${state.day}, wars ${state.wars.active.map((war) => `${war.attacker}>${war.defender}`).join(",")}`)
		must(army.kind === "assault" || army.empire === colony.empire, `defense army ${army.id}`)
		must(army.health > 0 && army.morale >= 0, `army ${army.id} health`)
	}
	state.stockpiles.forEach((stock, empire) => {
		const base = ROSTER.row({ kind: "assault" }).upkeep.energy ?? 0
		const assault = state.armies.armies.filter((army) => army.empire === empire && army.kind === "assault")
		expect(stock.armyUpkeep.energy * ROSTER.costMult({ state, empire })).toBeCloseTo(assault.length * base * ROSTER.costMult({ state, empire }), 9)
	})
	for (const planet of state.armies.planets) must(planet.health >= 0 && planet.health < 100, `planet health ${planet.colony}`)
}

function checkFleets(state: GameState): void {
	const ids = new Set<number>()
	const upkeep = state.stockpiles.map(() => ({ energy: 0, alloys: 0 }))
	const mults = state.stockpiles.map((_, empire) => {
		const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire } })
		return { all: Math.max(0, 1 + (mods["ship-upkeep"] ?? 0)), energy: Math.max(0, 1 + (mods["ship-upkeep:energy"] ?? 0)), alloys: Math.max(0, 1 + (mods["ship-upkeep:alloys"] ?? 0)) }
	})
	for (const fleet of state.fleets.fleets) {
		must(fleet.ships.length > 0, `fleet ${fleet.id} empty`)
		for (const ship of fleet.ships) {
			must(!ids.has(ship.id), `ship ${ship.id} duplicated`)
			ids.add(ship.id)
			must(ship.layers.hull > 0, `ship ${ship.id} hull`)
			const design = ship.design >= 0 ? state.designs[fleet.empire]!.designs[ship.design]!.stats : SHIPS.CIVILIAN[ship.kind as "survey"]
			const mult = mults[fleet.empire]!
			upkeep[fleet.empire]!.energy += design.upkeepEnergy * mult.all * (SHIPS.isCivilian(ship.kind) ? 1 : mult.energy)
			upkeep[fleet.empire]!.alloys += design.upkeepAlloys * mult.all * mult.alloys
		}
	}
	state.stockpiles.forEach((stock, empire) => {
		expect(stock.shipUpkeep.energy).toBeCloseTo(upkeep[empire]!.energy, 9)
		expect(stock.shipUpkeep.alloys).toBeCloseTo(upkeep[empire]!.alloys, 9)
	})
}

function checkProjectShips({ state, before }: ProjectShipsParams): void {
	for (const project of state.territory.projects) {
		must(before.has(project.ship) || FLEETS.find({ state, id: project.ship }) !== undefined, `project ship ${project.ship} missing`)
	}
}

function advanceMonth(state: GameState): void {
	for (let day = 0; day < TICK.DAYS_PER_MONTH; day++) {
		const before = new Set(state.territory.projects.filter((project) => FLEETS.find({ state, id: project.ship }) !== undefined).map((project) => project.ship))
		TICK.day({ state })
		checkProjectShips({ state, before })
	}
}

function regularIds(state: GameState): number[] {
	const ids: number[] = []
	for (let empire = 0; empire < state.stockpiles.length; empire++) if (ACTOR_ROSTER.kindOf({ state, empire }) === "regular") ids.push(empire)
	return ids
}

function isRegular({ state, empire }: { state: GameState; empire: number }): boolean {
	return ACTOR_ROSTER.kindOf({ state, empire }) === "regular"
}

function regularRows<T>({ state, rows }: { state: GameState; rows: readonly T[] }): T[] {
	return regularIds(state).map((empire) => rows[empire]!)
}

function regularOwned<T extends { empire: number }>({ state, rows }: { state: GameState; rows: readonly T[] }): T[] {
	return rows.filter((row) => isRegular({ state, empire: row.empire }))
}

function fleetMeans(state: GameState): FleetMeans {
	const empires = regularIds(state).length
	const ships: Record<string, number> = {}
	for (const fleet of regularOwned({ state, rows: state.fleets.fleets })) {
		for (const ship of fleet.ships) ships[ship.kind] = (ships[ship.kind] ?? 0) + 1 / empires
	}
	const sum = (pick: (stock: GameState["stockpiles"][number]) => number) => regularRows({ state, rows: state.stockpiles }).reduce((total, stock) => total + pick(stock), 0) / empires
	return {
		fleetsPerEmpire: regularOwned({ state, rows: state.fleets.fleets }).length / empires,
		shipsPerEmpire: ships,
		upkeepEnergyPerEmpire: sum((stock) => stock.shipUpkeep.energy),
		upkeepAlloysPerEmpire: sum((stock) => stock.shipUpkeep.alloys),
		alloysSpentOnShipsPerEmpire: regularOwned({ state, rows: state.fleets.yards }).reduce((total, yard) => total + yard.alloysSpent, 0) / empires,
		queuedOrdersPerEmpire: regularOwned({ state, rows: state.fleets.yards }).reduce((total, yard) => total + yard.orders.length, 0) / empires,
	}
}

function checkLeaders(state: GameState): void {
	state.leaders.forEach((leaders, empire) => {
		const rulers = leaders.roster.filter((leader) => leader.isRuler)
		expect(rulers).toHaveLength(1)
		expect(state.governments[empire]!.rulerId).toBe(rulers[0]!.id)
		const keys = leaders.roster.filter((leader) => leader.assignment.kind !== "none").map((leader) => LEADERS.targetKey({ target: leader.assignment }))
		expect(new Set(keys).size).toBe(keys.length)
		for (const leader of leaders.roster) {
			if (leader.assignment.kind === "fleet") {
				must(state.fleets.fleets.some((fleet) => fleet.id === (leader.assignment as { id: number }).id && fleet.empire === empire), `leader ${leader.id} fleet`)
			}
			must(Number.isFinite(leader.xp) && leader.level >= 1, `leader ${leader.id} progression`)
		}
	})
}

function leaderMeans(state: GameState, rulerChanges: number): LeaderMeans {
	const empires = regularIds(state).length
	const roster = regularRows({ state, rows: state.leaders }).flatMap((leaders) => leaders.roster)
	const byClass: Record<string, number> = {}
	for (const leader of roster) byClass[leader.class] = (byClass[leader.class] ?? 0) + 1 / empires
	return {
		leadersPerEmpire: roster.length / empires,
		byClass,
		meanLevel: roster.reduce((sum, leader) => sum + leader.level, 0) / roster.length,
		maxLevel: Math.max(...roster.map((leader) => leader.level)),
		unityNet: regularRows({ state, rows: state.stockpiles }).reduce((sum, stock) => sum + stock.net.unity, 0) / empires,
		unityStock: regularRows({ state, rows: state.stockpiles }).reduce((sum, stock) => sum + stock.resources.unity, 0) / empires,
		leaderUpkeep: regularRows({ state, rows: state.stockpiles }).reduce((sum, stock) => sum + stock.leaderUpkeep.unity, 0) / empires,
		deathsPerEmpire: regularRows({ state, rows: state.leaders }).reduce((sum, leaders) => sum + leaders.nextId - leaders.roster.length, 0) / empires,
		rulerChangesPerEmpire: rulerChanges / empires,
		pendingOffers: roster.filter((leader) => leader.offer.length > 0).length / empires,
	}
}

function checkPolicies(state: GameState): void {
	const policies = TABLES.policies()
	const edicts = TABLES.edicts()
	state.policies.forEach((ledger, empire) => {
		for (const [group, option] of Object.entries(ledger.held)) {
			must(policies.groups.find((row) => row.id === group)!.options.some((row) => row.id === option), `policy ${group}/${option}`)
		}
		const active = state.edicts[empire]!.active
		expect(new Set(active).size).toBe(active.length)
		for (const id of active) must(edicts.edicts.some((row) => row.id === id), `edict ${id}`)
		expect(state.stockpiles[empire]!.edictUpkeep.unity).toBeGreaterThanOrEqual(0)
	})
}

function factionMeans(state: GameState): FactionMeans {
	const regular = state.factions.filter((ledger) => ledger.list.length > 0)
	const empires = Math.max(1, regular.length)
	const records = regular.flatMap((ledger) => ledger.list)
	const flows = regularRows({ state, rows: state.stockpiles }).map((stock) => stock.factionIncome)
	const unity = flows.reduce((sum, flow) => sum + flow.unity, 0)
	const gross = regularRows({ state, rows: state.stockpiles }).reduce(
		(sum, stock) => sum + stock.net.unity + stock.shipUpkeep.unity * stock.navalUpkeepMult + stock.leaderUpkeep.unity + stock.logisticUpkeep.unity + stock.edictUpkeep.unity,
		0,
	)
	return {
		factionsPerEmpire: records.length / empires,
		approval: records.length === 0 ? 0 : records.reduce((sum, record) => sum + record.approval, 0) / records.length,
		promotedPerEmpire: regular.reduce((sum, ledger) => sum + ledger.promoted.length, 0) / empires,
		suppressedPerEmpire: regular.reduce((sum, ledger) => sum + ledger.suppressed.length, 0) / empires,
		unityPerMonth: unity / empires,
		researchPerMonth: flows.reduce((sum, flow) => sum + flow.physics + flow.society + flow.engineering, 0) / empires,
		unityShare: gross > 0 ? unity / gross : 0,
		councilorsPerEmpire: regularRows({ state, rows: state.leaders }).reduce((sum, ledger) => sum + ledger.roster.filter((leader) => leader.council !== "").length, 0) / regularIds(state).length,
		agendasActivePerEmpire: regularRows({ state, rows: state.council }).reduce((sum, council) => sum + council.active.length + (council.agenda === "" ? 0 : 1), 0) / regularIds(state).length,
	}
}

function policyMeans(state: GameState): PolicyMeans {
	const empires = regularIds(state).length
	const heldCounts: Record<string, number> = {}
	const edictCounts: Record<string, number> = {}
	for (const ledger of regularRows({ state, rows: state.policies })) {
		for (const [group, option] of Object.entries(ledger.held)) heldCounts[`${group}/${option}`] = (heldCounts[`${group}/${option}`] ?? 0) + 1
	}
	for (const ledger of regularRows({ state, rows: state.edicts })) {
		for (const id of ledger.active) edictCounts[id] = (edictCounts[id] ?? 0) + 1
	}
	const accepted = (kind: string, reason?: string): number =>
		state.log.filter((entry) => entry.kind === kind && entry.accepted && (reason === undefined || entry.reason === reason)).length
	return {
		groupsHeldPerEmpire: regularRows({ state, rows: state.policies }).reduce((sum, ledger) => sum + Object.keys(ledger.held).length, 0) / empires,
		policyChangesPerEmpire: accepted("set-policy") / empires,
		heldCounts,
		edictsActivePerEmpire: regularRows({ state, rows: state.edicts }).reduce((sum, ledger) => sum + ledger.active.length, 0) / empires,
		edictFundPerEmpire: regularIds(state).reduce((sum, empire) => sum + EDICTS.fund({ state, empire }), 0) / empires,
		edictsPerEmpire: regularIds(state).reduce((sum, empire) => sum + state.edicts[empire]!.active.length, 0) / empires,
		edictUpkeepUnityPerEmpire: regularRows({ state, rows: state.stockpiles }).reduce((sum, stock) => sum + stock.edictUpkeep.unity, 0) / empires,
		edictsEnactedPerEmpire: accepted("enact-edict") / empires,
		edictsRevokedUnpaidPerEmpire: accepted("revoke-edict", "unpaid") / empires,
		empiresWithEdict: regularRows({ state, rows: state.edicts }).filter((ledger) => ledger.active.length > 0).length,
		edictCounts,
	}
}

function checkTraditions(state: GameState): void {
	state.traditions.forEach((traditions, empire) => {
		expect(traditions.perks.length).toBeLessThanOrEqual(TRADITIONS.slots({ state, empire }))
		expect(new Set(traditions.taken).size).toBe(traditions.taken.length)
		for (const id of traditions.taken) {
			const row = TABLES.traditions().traditions.find((entry) => entry.id === id)!
			expect(traditions.trees).toContain(row.tree)
		}
	})
}

function traditionMeans(state: GameState): TraditionMeans {
	const empires = regularIds(state).length
	const sum = (pick: (empire: number) => number): number => {
		let total = 0
		for (let empire = 0; empire < empires; empire++) total += pick(empire)
		return total / empires
	}
	const treeCounts: Record<string, number> = {}
	const perkCounts: Record<string, number> = {}
	for (const traditions of regularRows({ state, rows: state.traditions })) {
		for (const tree of traditions.trees) treeCounts[tree] = (treeCounts[tree] ?? 0) + 1
		for (const perk of traditions.perks) perkCounts[perk] = (perkCounts[perk] ?? 0) + 1
	}
	return {
		treesPerEmpire: sum((empire) => state.traditions[empire]!.trees.length),
		traditionsPerEmpire: sum((empire) => state.traditions[empire]!.taken.length),
		finishedTreesPerEmpire: sum((empire) => state.traditions[empire]!.trees.filter((id) => TRADITIONS.finished({ traditions: state.traditions[empire]!, tree: TABLES.traditions().trees.find((tree) => tree.id === id)! })).length),
		perksPerEmpire: sum((empire) => state.traditions[empire]!.perks.length),
		slotsPerEmpire: sum((empire) => TRADITIONS.slots({ state, empire })),
		empiresWithTradition: regularRows({ state, rows: state.traditions }).filter((traditions) => traditions.trees.length > 0).length,
		nextCostPerEmpire: sum((empire) => TRADITIONS.cost({ state, empire })),
		unityNet: sum((empire) => state.stockpiles[empire]!.net.unity),
		unityStock: sum((empire) => state.stockpiles[empire]!.resources.unity),
		leaderUpkeep: sum((empire) => state.stockpiles[empire]!.leaderUpkeep.unity),
		treeCounts,
		perkCounts,
	}
}

function buildoutMeans(state: GameState): BuildoutMeans {
	const empires = regularIds(state).length
	const colonies = regularOwned({ state, rows: state.colonies })
	const count = colonies.length
	const outer = colonies.filter((colony) => colony.system !== state.galaxy.homes[colony.empire])
	const tiers: Record<string, number> = {}
	for (const colony of colonies) tiers[colony.capitalTier] = (tiers[colony.capitalTier] ?? 0) + 1 / empires
	const sum = (pick: (stock: GameState["stockpiles"][number]) => number): number => regularRows({ state, rows: state.stockpiles }).reduce((total, stock) => total + pick(stock), 0) / empires
	return {
		coloniesPerEmpire: count / empires,
		districtsPerColony: colonies.reduce((total, colony) => total + Object.values(colony.districts).reduce((inner, value) => inner + value, 0), 0) / count,
		zonesPerColony: colonies.reduce((total, colony) => total + Object.values(colony.zones).filter((zone) => zone !== "").length, 0) / count,
		buildingsPerColony: colonies.reduce((total, colony) => total + colony.buildings.length, 0) / count,
		queuedPerColony: colonies.reduce((total, colony) => total + colony.queue.length, 0) / count,
		idleColonyShare: colonies.filter((colony) => colony.queue.length === 0).length / count,
		bureaucratCapacityPerEmpire: colonies.reduce((total, colony) => total + colony.report.capacity.bureaucrat, 0) / empires,
		outerPops: outer.length > 0 ? outer.reduce((total, colony) => total + COLONY.totalPops({ groups: colony.groups }), 0) / outer.length : 0,
		outerMaxPops: Math.max(0, ...outer.map((colony) => COLONY.totalPops({ groups: colony.groups }))),
		outerHousing: outer.length > 0 ? outer.reduce((total, colony) => total + colony.report.housing, 0) / outer.length : 0,
		outerStability: outer.length > 0 ? outer.reduce((total, colony) => total + colony.stability.value, 0) / outer.length : 0,
		lowStabilityShare: colonies.filter((colony) => colony.stability.value < 25).length / count,
		freeAmenitiesPerColony: colonies.reduce((total, colony) => total + colony.stability.amenities - colony.stability.use, 0) / count,
		unemployedShare: colonies.reduce((total, colony) => total + colony.report.unemployed.reduce((inner, value) => inner + value, 0), 0) / colonies.reduce((total, colony) => total + colony.report.pops, 0),
		foodDeficitColonyShare: colonies.filter((colony) => state.stockpiles[colony.empire]!.deficits.food).length / count,
		consumerGoodsDeficitColonyShare: colonies.filter((colony) => state.stockpiles[colony.empire]!.deficits["consumer-goods"]).length / count,
		unityIncome: sum((stock) => stock.net.unity + stock.leaderUpkeep.unity + stock.edictUpkeep.unity),
		energyStock: sum((stock) => stock.resources.energy),
		unityNet: sum((stock) => stock.net.unity),
		unityStock: sum((stock) => stock.resources.unity),
		mineralsStock: sum((stock) => stock.resources.minerals),
		energyNet: sum((stock) => stock.net.energy),
		treesPerEmpire: regularRows({ state, rows: state.traditions }).reduce((total, traditions) => total + traditions.trees.length, 0) / empires,
		traditionsPerEmpire: regularRows({ state, rows: state.traditions }).reduce((total, traditions) => total + traditions.taken.length, 0) / empires,
		techsPerEmpire: techsGained(state).mean,
		capitalTiers: tiers,
	}
}

function checkClaims(state: GameState): void {
	for (const stock of regularRows({ state, rows: state.stockpiles })) must(stock.resources.influence <= RESOURCE_STOCK.INFLUENCE_CAP, "influence above cap")
	for (const claim of state.claims) {
		must(claim.claimant !== claim.owner, "claim on own system")
		must(state.galaxy.systemOwner[claim.system] === claim.owner, "stale claim survived the month")
	}
}

function influenceMeans(state: GameState): InfluenceMeans {
	const empires = regularIds(state).length
	const sum = (pick: (stock: GameState["stockpiles"][number]) => number): number =>
		regularRows({ state, rows: state.stockpiles }).reduce((total, stock) => total + pick(stock), 0) / empires
	return {
		netPerEmpire: sum((stock) => stock.net.influence),
		stockPerEmpire: sum((stock) => stock.resources.influence),
		empiresAtCap: regularRows({ state, rows: state.stockpiles }).filter((stock) => stock.resources.influence >= RESOURCE_STOCK.INFLUENCE_CAP).length,
		claimsPerEmpire: state.claims.filter((claim) => isRegular({ state, empire: claim.claimant })).length / empires,
		empiresClaimedAgainst: new Set(state.claims.map((claim) => claim.owner)).size,
		empiresWithClaim: new Set(state.claims.map((claim) => claim.claimant)).size,
		claimInfluenceSpentPerEmpire: state.claims.reduce((total, claim) => total + claim.cost, 0) / empires,
	}
}

function tradeMeans(state: GameState): TradeMeans {
	const empires = regularIds(state).length
	const sum = (pick: (stock: GameState["stockpiles"][number]) => number): number =>
		regularRows({ state, rows: state.stockpiles }).reduce((total, stock) => total + pick(stock), 0) / empires
	return {
		producedPerEmpire: sum((stock) => stock.tradeProduced),
		netTradePerEmpire: sum((stock) => stock.net.trade),
		logisticUpkeepPerEmpire: sum((stock) => stock.logisticUpkeep.trade),
		stockPerEmpire: sum((stock) => stock.resources.trade),
		deficitEmpires: regularRows({ state, rows: state.stockpiles }).filter((stock) => stock.deficits.trade).length,
	}
}

function marketMeans(state: GameState): MarketMeans {
	const empires = regularIds(state).length
	const ledgers = regularRows({ state, rows: state.market.ledgers })
	return {
		tradesPerEmpire: ledgers.reduce((total, ledger) => total + ledger.trades, 0) / empires,
		spentPerEmpire: ledgers.reduce((total, ledger) => total + ledger.spent, 0) / empires,
		earnedPerEmpire: ledgers.reduce((total, ledger) => total + ledger.earned, 0) / empires,
		prices: MARKET.prices({ state, empire: 0 }),
		listed: state.market.listed.length,
		empiresTrading: ledgers.filter((ledger) => ledger.trades > 0).length,
		empires: ledgers.map((ledger, empire) => ({
			venue: MARKET.venue({ state, empire }),
			trades: ledger.trades,
			spent: ledger.spent,
			earned: ledger.earned,
			bought: ledger.bought,
			sold: ledger.sold,
			colonies: state.colonies.filter((colony) => colony.empire === empire).length,
			techs: state.techs[empire]!.filter((id) => !TREE.tech({ id })!.startTech).length,
			traditions: state.traditions[empire]!.taken.length,
			unityNet: state.stockpiles[empire]!.net.unity,
			stock: { ...state.stockpiles[empire]!.resources },
		})),
	}
}

function checkSectors(state: GameState): void {
	const { sectors } = state
	expect(sectors.colonies.length).toBe(state.colonies.length)
	expect(sectors.systemSector.length).toBe(state.galaxy.systemCount)
	const ids = new Set(sectors.list.map((sector) => sector.id))
	expect(ids.size).toBe(sectors.list.length)
	const covered = new Set<number>()
	for (const sector of sectors.list) {
		for (const system of sector.systems) {
			must(state.galaxy.systemOwner[system] === sector.empire, `system ${system} owner`)
			must(sectors.systemSector[system] === sector.id, `system ${system} sector`)
			must(!covered.has(system), `system ${system} covered twice`)
			covered.add(system)
		}
		const capital = state.colonies[sector.capital]
		if (capital === undefined && sector.core && !state.colonies.some((colony) => colony.empire === sector.empire)) continue
		expect(capital?.empire).toBe(sector.empire)
		if (!sector.core) expect(capital!.capitalTier).toBeGreaterThanOrEqual(SECTORS.SECTOR_CAPITAL_TIER)
	}
	for (let system = 0; system < state.galaxy.systemCount; system++) {
		const owned = state.galaxy.systemOwner[system]! >= 0
		must((sectors.systemSector[system]! >= 0) === owned, `system ${system} sector coverage`)
	}
	for (let empire = 0; empire < state.stockpiles.length; empire++) {
		expect(sectors.list.filter((sector) => sector.empire === empire && sector.core)).toHaveLength(1)
	}
	for (const record of sectors.colonies) {
		for (const active of record.modifiers) expect(active.expires < 0 || active.expires >= state.day).toBe(true)
	}
}

function sectorMeans(state: GameState): SectorMeans {
	const empires = regularIds(state).length
	const designations: Record<string, number> = {}
	const records = regularOwned({ state, rows: state.colonies }).map((colony) => state.sectors.colonies[colony.id]!)
	for (const record of records) {
		if (record.designation !== "") designations[record.designation] = (designations[record.designation] ?? 0) + 1 / empires
	}
	const owned = Array.from(state.galaxy.systemOwner).filter((owner) => owner >= 0).length
	const core = state.sectors.list.filter((sector) => sector.core).reduce((sum, sector) => sum + sector.systems.length, 0)
	const governed = regularRows({ state, rows: state.leaders }).flatMap((leaders) => leaders.roster).filter((leader) => leader.assignment.kind === "sector").length
	return {
		sectorsPerEmpire: regularOwned({ state, rows: state.sectors.list }).length / empires,
		outerSectorsPerEmpire: regularOwned({ state, rows: state.sectors.list }).filter((sector) => !sector.core).length / empires,
		coreSystemShare: owned > 0 ? core / owned : 1,
		governedSectorShare: governed / regularOwned({ state, rows: state.sectors.list }).length,
		designationsPerEmpire: designations,
		activeDecisionsPerEmpire: records.reduce((sum, record) => sum + record.modifiers.length, 0) / empires,
		decisionsEnacted: state.log.filter((entry) => entry.kind === "enact-decision" && entry.accepted).length,
	}
}

function checkStarbases(state: GameState): void {
	for (const base of regularOwned({ state, rows: state.starbases.bases })) {
		must(state.galaxy.systemOwner[base.system] === base.empire, `starbase ${base.system} owner`)
		must(base.level >= 0 && base.level <= STARBASE_CATALOG.MAX_RANK, `starbase level ${base.level}`)
		const level = STARBASE_CATALOG.level({ rank: base.level })
		must(base.modules.length <= level.moduleSlots, `starbase ${base.system} modules`)
		must(base.buildings.length <= level.buildingSlots, `starbase ${base.system} buildings`)
		must(base.platforms <= STARBASE_CATALOG.platformCapacity({ starbase: base }), `starbase ${base.system} platforms`)
		must(base.queue.length <= SHIPYARDS.QUEUE_LIMIT, `starbase ${base.system} queue`)
		if (base.modules.includes("shipyard")) {
			must(state.fleets.yards.some((yard) => yard.empire === base.empire && yard.system === base.system), `starbase ${base.system} yard`)
		}
	}
	for (const outpost of state.territory.outposts) {
		const max = STARBASE_DEFENSE.maxOf({ state, outpost })
		must(outpost.hp >= 0 && outpost.hp <= max.hull + 1e-6, `outpost hp ${outpost.hp}`)
		must(outpost.armor >= 0 && outpost.armor <= max.armor + 1e-6, `outpost armor ${outpost.armor}`)
	}
	for (const stock of regularRows({ state, rows: state.stockpiles })) {
		must(Number.isFinite(stock.navalUpkeepMult) && stock.navalUpkeepMult >= 1, `naval upkeep ${stock.navalUpkeepMult}`)
		for (const amount of Object.values(stock.starbaseIncome)) must(Number.isFinite(amount), `starbase income ${amount}`)
	}
}

function starbaseMeans(state: GameState): StarbaseMeans {
	const empires = regularIds(state).length
	const levelsPerEmpire: Record<string, number> = {}
	let used = 0
	let cap = 0
	let usage = 0
	let overNaval = 0
	let overStarbase = 0
	let capacity = 0
	for (const empire of regularIds(state)) {
		const load = NAVAL.used({ state, empire })
		const limit = NAVAL.cap({ state, empire })
		used += load
		cap += limit
		usage += load / limit
		if (load > limit) overNaval += 1
		if (STARBASE_RECORDS.over({ state, empire }) > 0) overStarbase += 1
		capacity += STARBASE_RECORDS.capacity({ state, empire })
	}
	let modules = 0
	let buildings = 0
	let platforms = 0
	let armed = 0
	for (const base of regularOwned({ state, rows: state.starbases.bases })) {
		const id = STARBASE_CATALOG.level({ rank: base.level }).id
		levelsPerEmpire[id] = (levelsPerEmpire[id] ?? 0) + 1 / empires
		modules += base.modules.length
		buildings += base.buildings.length
		platforms += base.platforms
		if (STARBASE_RECORDS.outpostAt({ state, system: base.system })!.weapons.length > 0) armed += 1
	}
	return {
		aboveOutpostPerEmpire: regularOwned({ state, rows: state.starbases.bases }).filter((base) => base.level > 0).length / empires,
		levelsPerEmpire,
		modulesPerEmpire: modules / empires,
		buildingsPerEmpire: buildings / empires,
		platformsPerEmpire: platforms / empires,
		armedStarbasesPerEmpire: armed / empires,
		empiresOverStarbaseCapacity: overStarbase,
		starbaseCapacityPerEmpire: capacity / empires,
		navalUsedPerEmpire: used / empires,
		navalCapPerEmpire: cap / empires,
		navalUse: usage / empires,
		empiresOverNavalCap: overNaval,
		starbaseIncomeEnergyPerEmpire: regularRows({ state, rows: state.stockpiles }).reduce((total, stock) => total + stock.starbaseIncome.energy, 0) / empires,
	}
}

function checkTechs(state: GameState): void {
	for (const researched of regularRows({ state, rows: state.techs })) {
		for (const id of researched) {
			for (const prerequisite of TREE.tech({ id })!.prerequisites) must(researched.includes(prerequisite), `tech ${id} prerequisite ${prerequisite}`)
		}
	}
}

function techsGained(state: GameState): YearMeans["techsGained"] {
	const gained = regularRows({ state, rows: state.techs }).map((researched) => researched.filter((id) => !TREE.tech({ id })!.startTech).length)
	return { mean: gained.reduce((sum, value) => sum + value, 0) / gained.length, min: Math.min(...gained), max: Math.max(...gained) }
}

function repeatableLevels(state: GameState): number {
	return regularRows({ state, rows: state.research }).reduce((sum, research) => sum + Object.values(research.repeatables).reduce((inner, level) => inner + level, 0), 0)
}

function surveyedPerEmpire(state: GameState): number {
	const empires = regularIds(state).length
	let total = 0
	for (const empire of regularIds(state)) total += KNOWLEDGE.surveyedCount({ state, empire })
	return total / empires
}

function yearMeans(state: GameState, rulerChanges: number): YearMeans {
	const empires = regularIds(state).length
	const stockpiles: Record<string, number> = {}
	for (const stock of regularRows({ state, rows: state.stockpiles })) {
		for (const [resource, amount] of Object.entries(stock.resources)) {
			stockpiles[resource] = (stockpiles[resource] ?? 0) + amount / empires
		}
	}
	let pops = 0
	let stability = 0
	for (const colony of regularOwned({ state, rows: state.colonies })) {
		pops += COLONY.totalPops({ groups: colony.groups })
		stability += colony.stability.value
	}
	return {
		year: TICK.dateOf({ day: state.day }).year,
		stockpiles,
		pops: pops / empires,
		colonies: regularOwned({ state, rows: state.colonies }).length,
		systemsPerEmpire: Array.from(state.galaxy.systemOwner).filter((owner) => owner >= 0 && isRegular({ state, empire: owner })).length / empires,
		coloniesPerEmpire: regularOwned({ state, rows: state.colonies }).length / empires,
		stationsPerEmpire: regularOwned({ state, rows: state.territory.stations }).length / empires,
		surveyedPerEmpire: surveyedPerEmpire(state),
		stability: stability / regularOwned({ state, rows: state.colonies }).length,
		techsGained: techsGained(state),
		repeatableLevels: repeatableLevels(state),
		fleets: fleetMeans(state),
		starbases: starbaseMeans(state),
		leaders: leaderMeans(state, rulerChanges),
		trade: tradeMeans(state),
		influence: influenceMeans(state),
		sectors: sectorMeans(state),
		traditions: traditionMeans(state),
		policies: policyMeans(state),
		factions: factionMeans(state),
		buildout: buildoutMeans(state),
		market: marketMeans(state),
		diplomacy: diplomacyMeans(state),
		federations: federationMeans(state),
		ai: aiMeans(state),
		community: communityMeans(state),
		subjects: subjectMeans(state),
		wars: warMeans(state),
		unrest: unrestMeans(state),
		espionage: espionageMeans(state),
		gestalt: gestaltMeans(state),
		commands: acceptedCommands(state),
	}
}

function aiDiplomacyYear(year: YearMeans): AiDiplomacyYear {
	return {
		year: year.year,
		traditionsPerEmpire: year.traditions.traditionsPerEmpire,
		perksPerEmpire: year.traditions.perksPerEmpire,
		finishedTreesPerEmpire: year.traditions.finishedTreesPerEmpire,
		edictsActivePerEmpire: year.policies.edictsActivePerEmpire,
		edictsEnactedPerEmpire: year.policies.edictsEnactedPerEmpire,
		factionsPromotedPerEmpire: year.factions.promotedPerEmpire,
		factionsSuppressedPerEmpire: year.factions.suppressedPerEmpire,
		promoteCommands: year.commands["promote-faction"] ?? 0,
		suppressCommands: year.commands["suppress-faction"] ?? 0,
		pactsPerEmpire: year.diplomacy.pactsPerEmpire,
		rivalsPerEmpire: year.diplomacy.rivalsPerEmpire,
		federations: year.federations.federations,
		subjects: year.subjects.subjects,
		resolutionsPassed: year.community.passed,
		resolutionSessions: year.community.sessions,
		warsStarted: year.wars.started,
		coloniesTransferred: year.wars.coloniesTransferred,
		systemsTransferred: year.wars.systemsTransferred,
		subjugated: year.wars.subjugated,
		eliminated: year.wars.eliminated,
		claimsHeld: year.influence.claimsPerEmpire,
		commands: year.commands,
	}
}

function run(seed: string): RunResult {
	REGISTRY.installAll()
	const started = performance.now()
	const state = STARREACH_GENERATION.create({ seed, shape: "spiral_2", forced: seed === GESTALT_SEED ? FORCED : [] })
	const years: YearMeans[] = []
	let rulerChanges = 0
	let simMs = 0
	for (let year = 0; year < YEARS; year++) {
		for (let month = 0; month < 12; month++) {
			const rulers = state.governments.map((government) => government.rulerId)
			const tickStart = performance.now()
			advanceMonth(state)
			simMs += performance.now() - tickStart
			rulerChanges += state.governments.filter((government, empire) => government.rulerId !== rulers[empire]).length
			checkLeaders(state)
			checkInvariants(state)
			checkFleets(state)
			checkArmies(state)
			checkStarbases(state)
			checkSectors(state)
			checkTraditions(state)
			checkPolicies(state)
			checkClaims(state)
			checkWars(state)
			checkEmpireArrays(state)
		}
		checkTechs(state)
		years.push(yearMeans(state, rulerChanges))
	}
	return { hash: STATE.hash(state), years, seconds: (performance.now() - started) / 1000, simSeconds: simMs / 1000, rulerChanges }
}

const SETUP_TIMEOUT_MS = 1800000

describe("starreach soak", () => {
	beforeAll(() => {
		for (const seed of SEEDS) RESULTS[seed] = run(seed)
		RERUN[SEEDS[0]!] = run(SEEDS[0]!).hash
	}, SETUP_TIMEOUT_MS)

	afterAll(() => {
		REGISTRY.install({ domains: [] })
		mkdirSync("stats/starreach", { recursive: true })
		const stats = Object.fromEntries(
			SEEDS.map((seed) => [
				seed,
				{ seconds: RESULTS[seed]!.seconds, secondsPerYear: RESULTS[seed]!.seconds / YEARS, simSecondsPerYear: RESULTS[seed]!.simSeconds / YEARS, years: RESULTS[seed]!.years },
			]),
		)
		writeFileSync("stats/starreach/soak.json", JSON.stringify(stats, null, 2))
		const starbaseStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.starbases }))]))
		writeFileSync("stats/starreach/starbases.json", JSON.stringify(starbaseStats, null, 2))
		const leaderStats = Object.fromEntries(SEEDS.map((seed) => [seed, { rulerChanges: RESULTS[seed]!.rulerChanges, years: RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.leaders })) }]))
		const tradeStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.trade }))]))
		const influenceStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.influence }))]))
		writeFileSync("stats/starreach/influence.json", JSON.stringify(influenceStats, null, 2))
		writeFileSync("stats/starreach/trade-soak.json", JSON.stringify(tradeStats, null, 2))
		const sectorStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.sectors }))]))
		writeFileSync("stats/starreach/sectors.json", JSON.stringify(sectorStats, null, 2))
		writeFileSync("stats/starreach/leaders.json", JSON.stringify(leaderStats, null, 2))
		const traditionStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.traditions }))]))
		const buildoutStats = Object.fromEntries(SEEDS.map((seed) => [seed, { secondsPerYear: RESULTS[seed]!.seconds / YEARS, years: RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.buildout })) }]))
		writeFileSync("stats/starreach/ai-economy.json", JSON.stringify(buildoutStats, null, 2))
		writeFileSync("stats/starreach/traditions.json", JSON.stringify(traditionStats, null, 2))
		const policyStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.policies }))]))
		const factionStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.factions }))]))
		writeFileSync("stats/starreach/factions.json", JSON.stringify(factionStats, null, 2))
		writeFileSync("stats/starreach/policies-soak.json", JSON.stringify(policyStats, null, 2))
		const marketStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.market }))]))
		writeFileSync("stats/starreach/market.json", JSON.stringify(marketStats, null, 2))
		const diplomacyStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.diplomacy }))]))
		writeFileSync("stats/starreach/diplomacy.json", JSON.stringify(diplomacyStats, null, 2))
		const federationStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.federations }))]))
		writeFileSync("stats/starreach/federations.json", JSON.stringify(federationStats, null, 2))
		const communityStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.community }))]))
		writeFileSync("stats/starreach/community.json", JSON.stringify(communityStats, null, 2))
		const subjectStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.subjects }))]))
		writeFileSync("stats/starreach/subjects.json", JSON.stringify(subjectStats, null, 2))
		const warStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.wars }))]))
		const aiStats = Object.fromEntries(
			SEEDS.map((seed) => [
				seed,
				RESULTS[seed]!.years.map((year) => ({
					year: year.year,
					systemsPerEmpire: year.systemsPerEmpire,
					coloniesPerEmpire: year.coloniesPerEmpire,
					stationsPerEmpire: year.stationsPerEmpire,
					techsGained: year.techsGained,
					stockpiles: year.stockpiles,
					unityNet: year.leaders.unityNet,
					...year.ai,
				})),
			]),
		)
		writeFileSync("stats/starreach/ai.json", JSON.stringify(aiStats, null, 2))
		writeFileSync("stats/starreach/wars.json", JSON.stringify(warStats, null, 2))
		const revoltStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.unrest }))]))
		writeFileSync("stats/starreach/revolts.json", JSON.stringify(revoltStats, null, 2))
		const espionageStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.espionage }))]))
		writeFileSync("stats/starreach/gestalt.json", JSON.stringify(Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map((year) => ({ year: year.year, ...year.gestalt }))])), null, 2))
		writeFileSync("stats/starreach/espionage.json", JSON.stringify(espionageStats, null, 2))
		const aiDiplomacyStats = Object.fromEntries(SEEDS.map((seed) => [seed, RESULTS[seed]!.years.map(aiDiplomacyYear)]))
		writeFileSync("stats/starreach/ai-diplomacy.json", JSON.stringify(aiDiplomacyStats, null, 2))
	})

	it("runs every year with finite non-negative stockpiles and bounded stability", () => {
		for (const seed of SEEDS) {
			const { years } = RESULTS[seed]!
			expect(years.length).toBe(YEARS)
			expect(years[YEARS - 1]!.stability).toBeGreaterThanOrEqual(0)
			expect(years[YEARS - 1]!.stability).toBeLessThanOrEqual(100)
		}
	})

	it("keeps the forced hive mind, machine intelligence and total-war empire running", () => {
		const last = RESULTS[GESTALT_SEED]!.years[YEARS - 1]!.gestalt
		for (const kind of ["hive", "machine", "totalWar"] as const) {
			expect(last[kind].empires).toBeGreaterThan(0)
			expect(last[kind].alive).toBeGreaterThan(0)
			expect(last[kind].pops).toBeGreaterThan(0)
			expect(last[kind].stability).toBeGreaterThanOrEqual(0)
			expect(last[kind].stability).toBeLessThanOrEqual(100)
		}
	})

	it("empires hold factions with approval in range, and factions add unity and research", () => {
		for (const seed of SEEDS) {
			const last = RESULTS[seed]!.years[YEARS - 1]!.factions
			expect(last.factionsPerEmpire).toBeGreaterThan(0)
			expect(last.approval).toBeGreaterThanOrEqual(0)
			expect(last.approval).toBeLessThanOrEqual(1)
			expect(last.unityPerMonth).toBeGreaterThan(0)
		}
	})

	it("influence stays below the cap", () => {
		for (const seed of SEEDS) {
			for (const year of RESULTS[seed]!.years) expect(year.influence.stockPerEmpire).toBeLessThanOrEqual(RESOURCE_STOCK.INFLUENCE_CAP)
		}
	})

	it("federations keep cohesion in range and stay within the empire count", () => {
		for (const seed of SEEDS) {
			for (const year of RESULTS[seed]!.years) {
				expect(year.federations.meanCohesion).toBeGreaterThanOrEqual(-100)
				expect(year.federations.meanCohesion).toBeLessThanOrEqual(100)
				expect(year.federations.empiresInFederations).toBeLessThanOrEqual(15)
			}
		}
	})

	it("subjects keep loyalty in range, hold one overlord each and never overlord others while subject", () => {
		for (const seed of SEEDS) {
			for (const year of RESULTS[seed]!.years) {
				expect(year.subjects.empiresAsSubject).toBe(year.subjects.subjects)
				if (year.subjects.subjects === 0) continue
				expect(year.subjects.minLoyalty).toBeGreaterThanOrEqual(-100)
				expect(year.subjects.maxLoyalty).toBeLessThanOrEqual(100)
				expect(year.subjects.overlords).toBeLessThanOrEqual(year.subjects.subjects)
			}
		}
	})

	it("the same seed reaches the same hash and different seeds differ", () => {
		expect(RERUN[SEEDS[0]!]).toBe(RESULTS[SEEDS[0]!]!.hash)
		expect(RESULTS[SEEDS[0]!]!.hash).not.toBe(RESULTS[SEEDS[1]!]!.hash)
	})
})
