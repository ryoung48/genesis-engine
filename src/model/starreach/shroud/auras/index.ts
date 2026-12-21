import { GRAPH } from "@/model/shared/graph"
import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { DEVASTATION } from "@/model/starreach/armies/devastation"
import { COLONY } from "@/model/starreach/colonies"
import { ATTITUDES } from "@/model/starreach/diplomacy/attitudes"
import { RELATIONS } from "@/model/starreach/diplomacy/relations"
import { RESEARCH } from "@/model/starreach/research"
import { AURA_GOVERNORS } from "@/model/starreach/shroud/auras/governors"
import { AURA_SURGES } from "@/model/starreach/shroud/auras/surges"
import { STORY_EFFECTS } from "@/model/starreach/story-effects"
import { EVENT_ROLLS } from "@/model/starreach/events/rolls"
import { FLAGS } from "@/model/starreach/flags"
import { MODIFIERS } from "@/model/starreach/modifiers"
import type { ModifierQuery, ModifierSet } from "@/model/starreach/modifiers/types"
import { SHROUD_ATTUNEMENT } from "@/model/starreach/shroud/attunement"
import { SHROUD_SEAL } from "@/model/starreach/shroud/seal"
import type { Aura, AuraRef, AurasState, ClashRef, EffectRef, SurgeRecord, ColonyAuraRef, EmpireRef, FleetAuraRef, IntensityRef, OwnedSystemRef, SideRef, SideResult, SystemRef } from "@/model/starreach/shroud/auras/types"
import { SPECIES } from "@/model/starreach/species"
import type { GameState } from "@/model/starreach/state/types"
import { TABLES } from "@/model/starreach/tables"
import type { AuraLevelRow, AuraModifierRow, AuraTypeRow } from "@/model/starreach/tables/types"

const TABLE = TABLES.auras()
const C = TABLE.constants[0]
const TYPES = new Map<string, AuraTypeRow>(TABLE.types.map((row) => [row.id, row]))
const TECH_AURA = "psionic-aura"
const TECH_GROWTH = "aura-intensification"
const TECH_SUPPRESSION = "psionic-suppression"
const SUPPRESSOR = "psionic-suppressor"
const OFFICES = "psionic-offices"
const END = "end-of-the-cycle"
const DIGEST_FLAG = "digest_accord_active"
const RESEARCH_AREAS = ["physics", "society", "engineering"] as const
const EATER_FLAG = "eater_fleet_intensity"
const PROGRESS_ON_OPTION = 0.1 // shroud.1550 add_tech_progress progress = 0.1 (events/shroud_events.txt:4091)
const MIN_ATTUNEMENT = 0.5 // shroud.1550 trigger attunement >= 0.5
const ZRO = "void-ore"
const MIN_STEPS = 1
const LEVEL_2 = 2
const LEVEL_3 = 3
const SUPPRESSED_PRESENT = 1
const YEAR_DAYS = 360
const MONTH_DAYS = C.daysPerMonth
const MAX_ATTUNEMENT = TABLES.shroud().constants[0].maxAttunement

type Cache = {
	day: number
	generators: Map<number, Int32Array>
	shrouded: Map<number, number>
	hostile: Map<string, boolean>
}

const SHROUDED = "shrouded"
const EMITTERS = new Set(["aura-emitter", "ring-aura-emitter"])

function freshCache(day: number): Cache {
	return { day, generators: new Map(), shrouded: new Map(), hostile: new Map() }
}

let cache: Cache = freshCache(-1)

function shroudedIn({ state, system }: SystemRef): number {
	if (cache.day !== state.day) cache = freshCache(state.day)
	if (cache.shrouded.size === 0) {
		const { bodies } = state.worlds
		for (let body = 0; body < bodies.classId.length; body++) if (bodies.classId[body] === SHROUDED) cache.shrouded.set(bodies.system[body]!, (cache.shrouded.get(bodies.system[body]!) ?? 0) + 1)
		cache.shrouded.set(-1, 0)
	}
	return cache.shrouded.get(system) ?? 0
}

function emittersIn({ state, system }: SystemRef): number {
	let found = 0
	for (const base of [...state.starbases.bases, ...state.starbases.rings]) if (base.system === system && base.buildings.some((id) => EMITTERS.has(id))) found += 1
	return found
}

function empty(): AurasState {
	return { systems: {}, recent: {}, due: [], serenity: {}, favors: {}, surges: 0, spread: 0, vanished: 0, spawned: 0 }
}

function seed({ state }: { state: GameState }): void {
	state.auras = empty()
}

function at({ state, system }: SystemRef): Aura | undefined {
	return state.auras.systems[system]
}

function neighborsOf({ state, system }: SystemRef): number[] {
	const { laneAdjOffset, laneAdjList } = state.galaxy
	return Array.from(laneAdjList.subarray(laneAdjOffset[system]!, laneAdjOffset[system + 1]!))
}

function has({ state, empire, tech }: EmpireRef & { tech: string }): boolean {
	return state.techs[empire]?.includes(tech) === true
}

function ownerOf({ state, system }: SystemRef): number {
	return state.galaxy.systemOwner[system]!
}

function coloniesIn({ state, system }: SystemRef) {
	return state.colonies.filter((colony) => colony.system === system)
}

function psionicPops({ state, colony }: ColonyAuraRef): boolean {
	return COLONY.of({ state, colony }).groups.some((group) => group.count > 0 && SPECIES.psionic({ species: state.species[group.speciesId]! }))
}

function officeOf({ state, owner, system }: OwnedSystemRef): boolean {
	return state.branchOffices.offices.some((office) => office.owner === owner && office.building === OFFICES && office.buildLeft <= 0 && state.colonies[office.colony]?.system === system)
}

function canGenerate({ state, system, owner }: OwnedSystemRef): boolean {
	const own = ownerOf({ state, system }) === owner
	if (own) return coloniesIn({ state, system }).some((colony) => colony.empire === owner && psionicPops({ state, colony: colony.id }))
	return officeOf({ state, owner, system })
}

function suppressorIn({ state, system }: SystemRef): number {
	let count = 0
	for (const colony of coloniesIn({ state, system })) {
		if (!colony.buildings.some((building) => building.id === SUPPRESSOR)) continue
		const stock = state.stockpiles[colony.empire]!.resources as Record<string, number>
		if ((stock[ZRO] ?? 0) > 0) count += SUPPRESSED_PRESENT
	}
	return count
}

function suppressed({ state, system }: SystemRef): boolean {
	return suppressorIn({ state, system }) > 0
}

function generatorDistances({ state, owner }: { state: GameState; owner: number }): Int32Array {
	if (cache.day !== state.day) cache = freshCache(state.day)
	const known = cache.generators.get(owner)
	if (known !== undefined) return known
	const sources: number[] = []
	for (const [key, aura] of Object.entries(state.auras.systems)) if (aura.owner === owner && canGenerate({ state, system: Number(key), owner })) sources.push(Number(key))
	const { galaxy } = state
	const { dist } = GRAPH.bfs({ graph: { adjOffset: galaxy.laneAdjOffset, adjList: galaxy.laneAdjList }, sources, maxHops: Math.max(1, C.hyperlaneRange + (MODIFIERS.of({ state, scope: { kind: "empire", empire: owner } })["aura-hyperlane-range"] ?? 0)) })
	const found = new Int32Array(dist.length).fill(-1)
	for (let system = 0; system < dist.length; system++) if (dist[system]! >= MIN_STEPS) found[system] = dist[system]!
	cache.generators.set(owner, found)
	return found
}

function closeToGenerator({ state, system, owner }: OwnedSystemRef): boolean {
	return generatorDistances({ state, owner })[system]! >= MIN_STEPS
}

function canSpreadInto({ state, system, owner }: OwnedSystemRef): boolean {
	return at({ state, system }) === undefined && !suppressed({ state, system }) && closeToGenerator({ state, system, owner })
}

function hostileTo({ state, owner, empire }: { state: GameState; owner: number; empire: number }): boolean {
	if (cache.day !== state.day) cache = freshCache(state.day)
	const key = `${owner}:${empire}`
	const known = cache.hostile.get(key)
	if (known !== undefined) return known
	const kind = ACTOR_ROSTER.kindOf({ state, empire })
	const found = state.shroud[owner]?.cycle === true || kind === "marauder" || kind === "crisis" || RELATIONS.atWar({ state, a: owner, b: empire }) || RELATIONS.rivalsOf({ state, empire: owner }).includes(empire) || ATTITUDES.of({ state, holder: owner, target: empire }) === "hostile"
	cache.hostile.set(key, found)
	return found
}

function side({ state, aura, empire }: SideRef): SideResult {
	if (empire === aura.owner) return "owner"
	return hostileTo({ state, owner: aura.owner, empire }) ? "rival" : "neutral"
}

function levelOf({ aura }: { aura: Aura }): number {
	const levels = TYPES.get(aura.type)!.levels
	const index = levels.findIndex((level) => aura.intensity < level.end)
	return index < 0 ? levels.length : index + 1
}

function completeAt({ type }: { type: string }): number {
	const levels = TYPES.get(type)!.levels
	return levels[levels.length - 1]!.end
}

function levelRow({ aura }: { aura: Aura }): AuraLevelRow {
	const levels = TYPES.get(aura.type)!.levels
	return levels[Math.min(levels.length, Math.max(1, aura.level)) - 1]!
}

function typeOf({ state, empire }: EmpireRef): string {
	const held = state.shroud[empire]
	if (held === undefined || !held.accessed) return ""
	if (held.cycle) return END
	const leader = SHROUD_ATTUNEMENT.leader({ state, empire })
	if (SHROUD_ATTUNEMENT.progress({ state, empire, patron: leader }) <= 0) return ""
	return leader === held.replaced ? "whisperers" : leader
}

function increase({ state, system, aura }: AuraRef & SystemRef): number {
	const { owner } = aura
	const emitting = officeOf({ state, owner, system })
	const tech = has({ state, empire: owner, tech: TECH_GROWTH })
	const standard = aura.type !== END
	if (standard && !tech && !emitting) return 0
	let total = 0
	const colonies = coloniesIn({ state, system }).filter((colony) => colony.empire === owner)
	let happy = 0
	for (const colony of colonies) {
		for (const group of colony.groups) total += (group.count * (SPECIES.psionic({ species: state.species[group.speciesId]! }) ? C.psionicPop : C.nonPsionicPop)) / C.popDivisor
		total += ((colony.report.filled.telepath ?? 0) * C.jobWorkforce * C.psionicPop) / C.popDivisor
		happy += Math.max(0, colony.stability.happiness - C.happyThreshold)
	}
	total += Math.round(happy * C.happinessMult) * C.happyIntensity
	for (const next of neighborsOf({ state, system })) {
		const other = at({ state, system: next })
		if (other === undefined || other.owner !== owner) continue
		if (other.level === LEVEL_2) total += C.neighborLevel2
		else if (other.level === LEVEL_3) total += C.neighborLevel3
	}
	if (colonies.length > 0) total += AURA_GOVERNORS.governors({ state, system, owner })
	total += AURA_GOVERNORS.sectorLeader({ state, system, owner })
	if (emitting) total += C.offices
	total += shroudedIn({ state, system }) * C.shroudedPlanet
	total += emittersIn({ state, system }) * C.emitter
	const mods = MODIFIERS.of({ state, scope: { kind: "empire", empire: owner } })
	return Math.max(0, (total + (mods["aura-intensity-add"] ?? 0)) * (1 + (mods["aura-intensity-mult"] ?? 0)))
}

function clashFrom({ state, attacker, target }: ClashRef): boolean {
	const source = at({ state, system: attacker })!
	if (source.type === END) return true
	if (!closeToGenerator({ state, system: target, owner: source.owner })) return false
	const holder = ownerOf({ state, system: target })
	if (holder < 0 || holder === source.owner) return true
	return hostileTo({ state, owner: source.owner, empire: holder }) && !canGenerate({ state, system: target, owner: holder })
}

function clash({ state }: { state: GameState }): void {
	for (const aura of Object.values(state.auras.systems)) {
		aura.clashing = []
		aura.winning = []
	}
	for (const [key, aura] of Object.entries(state.auras.systems)) {
		const system = Number(key)
		if (suppressed({ state, system })) continue
		for (const next of neighborsOf({ state, system })) {
			const other = at({ state, system: next })
			if (other === undefined || other.owner === aura.owner || next < system || suppressed({ state, system: next })) continue
			const mine = increase({ state, system, aura })
			const theirs = increase({ state, system: next, aura: other })
			if (mine !== theirs) {
				const win = mine > theirs ? system : next
				const lose = mine > theirs ? next : system
				if (!clashFrom({ state, attacker: win, target: lose })) continue
				at({ state, system: win })!.winning.push(lose)
				at({ state, system: win })!.clashing.push(lose)
				at({ state, system: lose })!.clashing.push(win)
			} else if (clashFrom({ state, attacker: system, target: next }) || clashFrom({ state, attacker: next, target: system })) {
				aura.clashing.push(next)
				other.clashing.push(system)
			}
		}
	}
}

function seen({ state, system }: SystemRef): void {
	const aura = at({ state, system })!
	const watchers = new Set<number>()
	const holder = ownerOf({ state, system })
	if (holder >= 0) watchers.add(holder)
	for (const next of neighborsOf({ state, system })) {
		const found = ownerOf({ state, system: next })
		if (found >= 0) watchers.add(found)
	}
	watchers.delete(aura.owner)
	for (const empire of watchers) {
		if (aura.type === END) {
			if (FLAGS.value({ state, empire, flag: "has_encountered_end_aura" }) > 0) continue
			FLAGS.raise({ state, empire, flag: "has_encountered_end_aura" })
			FLAGS.raise({ state, empire, flag: "has_encountered_psionic_auras" })
			if (ACTOR_ROSTER.runsAi({ state, empire }) && !has({ state, empire, tech: TECH_SUPPRESSION })) state.techs[empire]!.push(TECH_SUPPRESSION)
		} else FLAGS.raise({ state, empire, flag: "has_encountered_psionic_auras" })
	}
}

function spawn({ state, system, owner }: OwnedSystemRef): Aura | undefined {
	const type = typeOf({ state, empire: owner })
	if (type === "") return undefined
	const aura: Aura = { owner, type, intensity: 0, level: 1, born: state.day, surgeUntil: -1, clashing: [], winning: [] }
	state.auras.systems[system] = aura
	state.auras.spawned += 1
	seen({ state, system })
	return aura
}

function destroy({ state, system }: SystemRef): void {
	delete state.auras.systems[system]
}

function naturalSpawn({ state, system, owner }: OwnedSystemRef): void {
	const held = at({ state, system })
	if (held === undefined) spawn({ state, system, owner })
	else if (held.owner !== owner && held.type !== END) {
		destroy({ state, system })
		spawn({ state, system, owner })
	}
}

function emitterBuilt({ state, system, owner, building }: OwnedSystemRef & { building: string }): void {
	if (EMITTERS.has(building) && !suppressed({ state, system })) naturalSpawn({ state, system, owner })
}

function addIntensity({ state, system, amount }: IntensityRef): void {
	const aura = at({ state, system })
	if (aura === undefined) return
	aura.intensity += amount
	aura.level = Math.max(1, levelOf({ aura }))
}

function weights({ state, system }: SystemRef): number {
	return 1 + neighborsOf({ state, system }).filter((next) => at({ state, system: next }) !== undefined).length
}

function spreadFrom({ state, system, endless }: SystemRef & { endless: boolean }): void {
	const aura = at({ state, system })!
	if (!endless && !has({ state, empire: aura.owner, tech: TECH_GROWTH })) return
	const open = neighborsOf({ state, system }).filter((next) => (endless ? at({ state, system: next }) === undefined && !suppressed({ state, system: next }) : canSpreadInto({ state, system: next, owner: aura.owner })))
	if (open.length === 0) return
	const rng = EVENT_ROLLS.rng({ state, key: `aura-spread:${state.day}:${system}` })
	const pick = rng.weightedIndex({ length: open.length, weightAt: (index) => weights({ state, system: open[index]! }) })
	if (pick < 0) return
	if (spawn({ state, system: open[pick]!, owner: aura.owner }) !== undefined) state.auras.spread += 1
}

function resolveClashes({ state, system }: SystemRef): void {
	const lost = at({ state, system })!
	let best = -1
	let bestValue = Number.NEGATIVE_INFINITY
	for (const next of neighborsOf({ state, system })) {
		const other = at({ state, system: next })
		if (other === undefined || !other.winning.includes(system)) continue
		const value = increase({ state, system: next, aura: other })
		if (value > bestValue) {
			best = next
			bestValue = value
		}
	}
	destroy({ state, system })
	if (best < 0) return
	const winner = at({ state, system: best })!
	if (canSpreadInto({ state, system, owner: winner.owner })) spawn({ state, system, owner: winner.owner })
	state.auras.vanished += lost === undefined ? 0 : 1
}

function eaterDoom({ state, empire }: EmpireRef): number {
	return FLAGS.value({ state, empire, flag: EATER_FLAG })
}

function drain({ state }: { state: GameState }): SurgeRecord[] {
	const found = state.auras.due
	state.auras.due = []
	return found
}

function surge({ state, system, aura }: AuraRef & SystemRef): void {
	state.auras.surges += 1
	if (aura.type === "eater") FLAGS.add({ state, empire: aura.owner, flag: EATER_FLAG, amount: 1 })
	const params = { state, empire: aura.owner, system }
	if (aura.type === "instrument") AURA_SURGES.desire(params)
	else if (aura.type === "cradle") AURA_SURGES.souls(params)
	else state.auras.due.push({ empire: aura.owner, type: aura.type, system })
}

function complete({ state, system, aura }: AuraRef & SystemRef): void {
	spreadFrom({ state, system, endless: aura.type === END })
	aura.intensity = aura.type === END ? TYPES.get(END)!.levels[1]!.end : C.surgeReset
	aura.level = levelOf({ aura })
	if (aura.type === END || aura.surgeUntil > state.day) return
	if (ownerOf({ state, system }) !== aura.owner) return
	aura.surgeUntil = state.day + C.surgeFlagYears * YEAR_DAYS
	surge({ state, system, aura })
}

function dailyDecrease({ state, system }: SystemRef): number {
	return suppressorIn({ state, system }) * C.suppressorDecrease + SHROUD_SEAL.decay({ state, system })
}

function hostileAt({ state, system, empire }: SystemRef & EmpireRef): boolean {
	const aura = at({ state, system })
	return aura !== undefined && aura.owner !== empire && hostileTo({ state, owner: aura.owner, empire })
}

function monthlyDecrease({ state, system, aura }: AuraRef & SystemRef): number {
	let total = 0
	if (aura.type !== END && !canGenerate({ state, system, owner: aura.owner }) && !closeToGenerator({ state, system, owner: aura.owner })) total -= C.disconnectedDecrease
	if (neighborsOf({ state, system }).some((next) => at({ state, system: next })?.winning.includes(system) === true)) total -= C.clashLoserDecrease
	return total
}

function grows({ state, system, aura }: AuraRef & SystemRef): boolean {
	if (aura.clashing.length > 0) return false
	if (aura.type === END) return true
	return has({ state, empire: aura.owner, tech: TECH_GROWTH }) || officeOf({ state, owner: aura.owner, system })
}

function update({ state, system }: SystemRef): void {
	const aura = at({ state, system })
	if (aura === undefined) return
	const drop = dailyDecrease({ state, system }) * MONTH_DAYS + monthlyDecrease({ state, system, aura })
	if (drop < 0) aura.intensity += drop
	else if (grows({ state, system, aura })) aura.intensity += increase({ state, system, aura })
	const immune = state.day < aura.born + C.newlySpawnedMonths * MONTH_DAYS
	if (aura.intensity < 0) {
		if (immune) aura.intensity = 0
		else {
			resolveClashes({ state, system })
			return
		}
	}
	if (aura.intensity >= completeAt({ type: aura.type })) {
		complete({ state, system, aura })
		return
	}
	const level = levelOf({ aura })
	if (level > aura.level) spreadFrom({ state, system, endless: aura.type === END })
	aura.level = Math.max(1, level)
}

function retype({ state }: { state: GameState }): void {
	for (const aura of Object.values(state.auras.systems)) {
		const type = typeOf({ state, empire: aura.owner })
		if (type !== "" && type !== aura.type) {
			aura.type = type
			aura.level = Math.max(1, levelOf({ aura }))
		}
	}
}

function onAttunementGained({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	const owned = state.techs[empire]!
	const at = SHROUD_ATTUNEMENT.position({ state, empire })
	const radius = Math.hypot(at.x, at.y) / MAX_ATTUNEMENT
	if (!held.breached || radius < MIN_ATTUNEMENT || FLAGS.value({ state, empire, flag: "power_of_will" }) > 0) return
	FLAGS.raise({ state, empire, flag: "power_of_will" })
	if (owned.includes(TECH_AURA)) return
	RESEARCH.addOption({ state, empire, tech: TECH_AURA })
	RESEARCH.bank({ state, empire, tech: TECH_AURA, fraction: PROGRESS_ON_OPTION })
}

function grantGrowth({ state, empire }: EmpireRef): void {
	const held = state.shroud[empire]!
	const owned = state.techs[empire]!
	const covenant = held.patron !== "" || FLAGS.value({ state, empire, flag: "forging_our_own_path" }) > 0
	if (covenant && owned.includes(TECH_AURA) && !owned.includes(TECH_GROWTH) && FLAGS.value({ state, empire, flag: "aura_growth_offered" }) === 0) {
		FLAGS.raise({ state, empire, flag: "aura_growth_offered" })
		RESEARCH.addOption({ state, empire, tech: TECH_GROWTH })
	}
}

function spawnFromColonies({ state }: { state: GameState }): void {
	for (const colony of state.colonies) {
		if (!has({ state, empire: colony.empire, tech: TECH_AURA }) || suppressed({ state, system: colony.system })) continue
		if (!psionicPops({ state, colony: colony.id })) continue
		naturalSpawn({ state, system: colony.system, owner: colony.empire })
	}
	for (const office of state.branchOffices.offices) {
		const colony = state.colonies[office.colony]
		if (colony === undefined || office.building !== OFFICES || office.buildLeft > 0 || suppressed({ state, system: colony.system })) continue
		if (!has({ state, empire: office.owner, tech: TECH_AURA })) continue
		const held = at({ state, system: colony.system })
		if (held === undefined || held.owner !== office.owner) naturalSpawn({ state, system: colony.system, owner: office.owner })
	}
}

function month({ state }: { state: GameState }): void {
	if (state.auras === undefined) return
	cache = freshCache(-1)
	spawnFromColonies({ state })
	retype({ state })
	clash({ state })
	for (const key of Object.keys(state.auras.systems)) update({ state, system: Number(key) })
	for (let empire = 0; empire < state.shroud.length; empire++) if (state.shroud[empire]!.accessed) grantGrowth({ state, empire })
	MODIFIERS.invalidate()
}

function count({ state, empire }: EmpireRef): number {
	return Object.values(state.auras.systems).filter((aura) => aura.owner === empire).length
}

function systemsOf({ state, empire }: EmpireRef): number[] {
	return Object.entries(state.auras.systems).filter(([, aura]) => aura.owner === empire).map(([key]) => Number(key))
}

function favorKey({ from, to }: { from: number; to: number }): string {
	return `${from}>${to}`
}

function favorsOf({ state, from, to }: { state: GameState; from: number; to: number }): number {
	return state.auras.favors[favorKey({ from, to })] ?? 0
}

function addFavors({ state, from, to, amount }: { state: GameState; from: number; to: number; amount: number }): void {
	state.auras.favors[favorKey({ from, to })] = Math.max(0, favorsOf({ state, from, to }) + amount)
}

function digest({ state, empire }: EmpireRef): void {
	state.shroud[empire]!.timed[DIGEST_FLAG] = state.day + C.accordYears * YEAR_DAYS
	FLAGS.raise({ state, empire, flag: DIGEST_FLAG })
	for (const system of systemsOf({ state, empire })) {
		const holder = ownerOf({ state, system })
		if (holder >= 0 && RELATIONS.atWar({ state, a: empire, b: holder })) for (const colony of coloniesIn({ state, system })) DEVASTATION.add({ state, colony: colony.id, amount: C.digestDevastation })
		addIntensity({ state, system, amount: C.surgeDecrease })
	}
}

function generation({ state, empire }: EmpireRef): void {
	for (const system of systemsOf({ state, empire })) {
		for (const colony of coloniesIn({ state, system }).filter((entry) => entry.empire === empire)) {
			const group = colony.groups.find((entry) => entry.speciesId === empire && entry.stratum === "full")
			if (group !== undefined) group.count += C.generationPops
			else colony.groups.push({ speciesId: empire, stratum: "full", ethic: colony.groups[0]?.ethic ?? "", count: C.generationPops })
		}
		addIntensity({ state, system, amount: C.surgeDecrease })
	}
}

function foresight({ state, empire }: EmpireRef): void {
	for (const area of RESEARCH_AREAS) {
		const { current } = state.research[empire]!.areas[area]
		if (current !== "") RESEARCH.bank({ state, empire, tech: current, fraction: C.foresightProgress })
	}
}

function favor({ state, empire }: EmpireRef): void {
	const rng = EVENT_ROLLS.rng({ state, key: `aura-favor:${empire}:${state.day}` })
	for (const system of systemsOf({ state, empire })) {
		const holder = ownerOf({ state, system })
		const count = holder >= 0 && holder !== empire ? favorsOf({ state, from: empire, to: holder }) : 0
		if (count > 0) {
			for (const reward of C.favorRewards) for (let step = 0; step < count; step++) STORY_EFFECTS.apply({ state, empire, ops: [{ op: "income", ...reward }], where: { system, body: -1 }, rng })
			addFavors({ state, from: empire, to: holder, amount: -count })
		}
		addIntensity({ state, system, amount: C.surgeDecrease })
	}
}

const EFFECTS: Record<string, (params: EmpireRef) => void> = { digest, generation, foresight, favor }

function effect({ state, empire, name }: EffectRef): void {
	EFFECTS[name]!({ state, empire })
}

function rowsFor({ aura, empireSide, target, state, empire }: { aura: Aura; empireSide: SideResult; target: "fleet" | "planet"; state: GameState; empire: number }): AuraModifierRow[] {
	const rows = levelRow({ aura })[empireSide][target]
	const owner = aura.owner
	const gestalt = state.governments[owner]?.authority === "hive-mind" || state.governments[owner]?.authority === "machine-intelligence"
	const wide = TABLE.wide.filter((row) => row.side === empireSide && row.target === target && FLAGS.value({ state, empire: owner, flag: row.flag }) > 0 && (!row.atWar || RELATIONS.atWar({ state, a: owner, b: empire })) && (row.gestalt === "any" || (row.gestalt === "yes") === gestalt))
	const scaled = empireSide === "owner" && target === "planet" ? TYPES.get(aura.type)!.scaled.map((row) => ({ modifiers: row.modifiers.map((entry) => ({ key: entry.key, value: entry.value * FLAGS.value({ state, empire: owner, flag: row.flag }) })) })) : []
	return [...rows, ...wide.map((row) => ({ modifiers: row.modifiers })), ...scaled]
}

function sumRows({ rows }: { rows: AuraModifierRow[] }): ModifierSet {
	const sum: Record<string, number> = {}
	for (const row of rows) for (const entry of row.modifiers) sum[entry.key] = (sum[entry.key] ?? 0) + entry.value
	return sum as ModifierSet
}

function colonyModifiers({ state, colony }: ColonyAuraRef): ModifierSet {
	const found = state.colonies[colony]
	if (found === undefined) return {}
	const aura = at({ state, system: found.system })
	const serene = (state.auras.serenity[colony] ?? -1) > state.day ? { crime: C.soulsCrime } : {}
	if (aura === undefined) return serene
	const rows = sumRows({ rows: rowsFor({ aura, empireSide: side({ state, aura, empire: found.empire }), target: "planet", state, empire: found.empire }) })
	return { ...rows, ...serene, crime: (rows.crime ?? 0) + (serene.crime ?? 0) }
}

function fleetModifiers({ state, fleet }: FleetAuraRef): ModifierSet {
	const found = state.fleets.fleets.find((entry) => entry.id === fleet)
	if (found === undefined || found.travelLeft > 0) return {}
	const aura = at({ state, system: found.system })
	if (aura === undefined) return {}
	return sumRows({ rows: rowsFor({ aura, empireSide: side({ state, aura, empire: found.empire }), target: "fleet", state, empire: found.empire }) })
}

function modifierSource({ state, scope }: ModifierQuery): ModifierSet {
	if (state.auras === undefined) return {}
	if (scope.kind === "colony") return colonyModifiers({ state, colony: scope.colony })
	if (scope.kind === "fleet") return fleetModifiers({ state, fleet: scope.fleet })
	return {}
}

export const SHROUD_AURAS = {
	seed,
	at,
	month,
	count,
	systemsOf,
	suppressed,
	hostileAt,
	naturalSpawn,
	emitterBuilt,
	onAttunementGained,
	spawn,
	destroy,
	addIntensity,
	eaterDoom,
	modifierSource,
	drain,
	effect,
	favorsOf,
	addFavors,
}
