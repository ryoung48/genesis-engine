import { TABLES } from "@/model/starreach/tables"
import { beforeAll, describe, expect, it } from "vitest"
import { COLONY } from "@/model/starreach/colonies"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { VIEWS } from "@/model/starreach/views"
import { BATTLES } from "@/model/starreach/views/battles"
import type { MapMode } from "@/model/starreach/views/types"
import { TRAFFIC } from "@/model/starreach/views/traffic"
import { WORKER_MESSAGES } from "@/model/starreach/worker-protocol/messages"
import { FOG } from "@/model/starreach/fog"

const MODES: readonly MapMode[] = ["ownership", "diplomacy", "wars", "federations", "economy"]
const YEARS = 10
const DAYS_PER_YEAR = 360
const VIEWER = 0
let base: ArrayBuffer

function fresh(): GameState {
	return STATE.deserialize(base.slice(0))
}

beforeAll(() => {
	REGISTRY.installAll()
	const state = STARREACH_GENERATION.create({ seed: "map-views-a", shape: "spiral_2" })
	TICK.advance({ state, days: YEARS * DAYS_PER_YEAR })
	base = STATE.serialize(state)
}, 240_000)

describe("map modes", () => {
	it("gives every system one category per mode, inside the legend", () => {
		const state = fresh()
		const view = { kind: "empire", empire: VIEWER } as const
		for (const mode of MODES) {
			const result = VIEWS.of({ state, view, mode })
			expect(result.mode).toBe(mode)
			expect(result.categories.length).toBe(state.galaxy.systemCount)
			const limit = result.empireColored ? state.stockpiles.length : result.legend.length
			for (const category of result.categories) {
				expect(category).toBeGreaterThanOrEqual(-1)
				expect(category).toBeLessThan(limit)
			}
			const owned = FOG.owners({ state, view }).filter((owner) => owner >= 0).length
			if (mode === "diplomacy" || mode === "wars" || mode === "economy") expect(result.categories.filter((category) => category >= 0).length).toBe(owned)
		}
	})

	it("falls back to ownership for viewer-bound modes in the all view", () => {
		const state = fresh()
		expect(VIEWS.of({ state, view: { kind: "all" }, mode: "diplomacy" }).mode).toBe("ownership")
		expect(VIEWS.of({ state, view: { kind: "all" }, mode: "wars" }).mode).toBe("ownership")
		expect(VIEWS.of({ state, view: { kind: "all" }, mode: "economy" }).mode).toBe("economy")
	})

	it("splits owned systems into five equal economy bins", () => {
		const state = fresh()
		const { categories } = VIEWS.of({ state, view: { kind: "all" }, mode: "economy" })
		const owned = categories.filter((category) => category >= 0).length
		const counts = Array.from({ length: VIEWS.BIN_COUNT }, (_, bin) => categories.filter((category) => category === bin).length)
		for (const count of counts) expect(Math.abs(count - owned / VIEWS.BIN_COUNT)).toBeLessThanOrEqual(1)
	})

	it("marks own side, enemy side, occupation and uninvolved systems in a war", () => {
		const state = fresh()
		const all = { kind: "all" } as const
		const other = 1
		const third = 2
		for (const empire of [other, third]) state.knowledge.surveyed[VIEWER * state.galaxy.systemCount + state.galaxy.homes[empire]!] = 1
		const seen = FOG.owners({ state, view: { kind: "empire", empire: VIEWER } })
		expect(FOG.owners({ state, view: all }).length).toBe(state.galaxy.systemCount)
		state.wars.active = [
			{ id: 9001, attacker: VIEWER, defender: other, casusBelli: "cb_humiliate" as never, attackerGoal: "conquest" as never, defenderGoal: "status_quo" as never, start: state.day, participants: [{ empire: VIEWER, side: "attackers", joined: 0, shipUnits: 0, passiveUnits: 0, attritionUnits: 0, hopelessMonths: 0, highMonths: 0, staleCount: 0, assaultLostStart: 0, popsKilledStart: 0 }, { empire: other, side: "defenders", joined: 0, shipUnits: 0, passiveUnits: 0, attritionUnits: 0, hopelessMonths: 0, highMonths: 0, staleCount: 0, assaultLostStart: 0, popsKilledStart: 0 }], battles: [], samples: [] },
		]
		const theirs = state.colonies.find((colony) => colony.empire === other && seen[colony.system] === other)!
		theirs.occupier = VIEWER
		const result = VIEWS.of({ state, view: { kind: "empire", empire: VIEWER }, mode: "wars" })
		const at = (empire: number) => result.categories[seen.indexOf(empire)]!
		expect(at(VIEWER)).toBe(0)
		expect(result.categories[theirs.system]).toBe(2)
		expect(at(third)).toBe(4)
		const rest = result.categories.filter((category, system) => category >= 0 && state.colonies.every((colony) => colony.occupier === COLONY.NO_OCCUPIER || colony.system !== system || category >= 2))
		expect(rest.length).toBeGreaterThan(0)
		theirs.occupier = COLONY.NO_OCCUPIER
		expect(VIEWS.of({ state, view: { kind: "empire", empire: VIEWER }, mode: "wars" }).categories[theirs.system]).toBe(1)
	})

	it("colors a federation by its president and dims non-members", () => {
		const state = fresh()
		const members = [1, 2].filter((empire) => state.galaxy.systemOwner.includes(empire))
		state.federations.list = [{ id: 1, type: "trade_federation", members, president: members[0]!, presidentSince: 0, served: [], cohesion: 0, experience: 0, founded: 0, laws: {}, cooldowns: {}, flags: {}, rules: {}, blocked: {} }]
		const { categories } = VIEWS.of({ state, view: { kind: "all" }, mode: "federations" })
		for (const empire of members) expect(categories[state.galaxy.systemOwner.indexOf(empire)]).toBe(members[0])
		expect(categories[state.galaxy.systemOwner.indexOf(VIEWER)]).toBe(-1)
	})

	it("counts colonies, starbase level, occupation and blockers per system", () => {
		const state = fresh()
		const { data } = VIEWS.badges({ state, view: { kind: "all" } })
		expect(data.length).toBe(state.galaxy.systemCount * VIEWS.BADGE_STRIDE)
		const colony = state.colonies[0]!
		expect(data[colony.system * VIEWS.BADGE_STRIDE]).toBe(state.colonies.filter((entry) => entry.system === colony.system).length)
		const base=colony.system*VIEWS.BADGE_STRIDE
		const first=state.worlds.systems.firstBody[colony.system]!
		const last=first+state.worlds.systems.bodyCount[colony.system]!
		const ids=state.worlds.deposits.deposits.slice(first,last).flat()
		const rows=ids.map(id=>TABLES.deposits().deposits.find(row=>row.id===id)!)
		expect(data[base+VIEWS.ORBITAL]).toBe(rows.filter(row=>row.station!==null).length)
		expect(data[base+VIEWS.SURFACE]).toBe(rows.filter(row=>row.station===null).length)
		VIEWS.resources.forEach((key,index)=>{
			expect(VIEWS.resourceAmount({data,base,index})).toBeCloseTo(rows.reduce((sum,row)=>sum+(row.station===null?0:row.produces[key]??0),0))
		})
		const hidden = VIEWS.badges({ state, view: { kind: "empire", empire: VIEWER } })
		const seen = FOG.surveyed({ state, view: { kind: "empire", empire: VIEWER } })
		for (let system = 0; system < state.galaxy.systemCount; system++) if (seen[system] === 0) expect(hidden.data.slice(system*VIEWS.BADGE_STRIDE,(system+1)*VIEWS.BADGE_STRIDE).some(Boolean)).toBe(false)
	})
})

describe("fleet tracks and battle marks", () => {
	it("describes each fleet by lane, progress and rate, and keeps a 300-fleet delta small", () => {
		const state = fresh()
		const view = { kind: "all" } as const
		const surveyed = FOG.surveyed({ state, view })
		const { data } = TRAFFIC.tracks({ state, view, surveyed })
		expect(data.length % TRAFFIC.TRACK_STRIDE).toBe(0)
		expect(data.length / TRAFFIC.TRACK_STRIDE).toBeGreaterThan(0)
		for (let at = 0; at < data.length; at += TRAFFIC.TRACK_STRIDE) {
			const [from, to, progress, rate] = [data[at]!, data[at + 1]!, data[at + 2]!, data[at + 3]!]
			expect(from).toBeGreaterThanOrEqual(0)
			expect(progress).toBeGreaterThanOrEqual(0)
			expect(progress).toBeLessThan(1)
			if (to < 0) expect(rate).toBe(0)
			else expect(progress + rate).toBeLessThanOrEqual(1.0001)
		}
		const tracked = state.fleets.fleets.filter(fleet => fleet.ships.length > 0)
		expect(data.length).toBe(tracked.length * TRAFFIC.TRACK_STRIDE)
		tracked.forEach((fleet, index) => {
			const at = index * TRAFFIC.TRACK_STRIDE
			expect(TRAFFIC.roles[data[at + 6]!]).toBe(fleet.role)
			expect(data[at + 7]).toBe(fleet.id)
			expect(data[at + 8]).toBe(fleet.ships.length)
		})
		const moving = tracked.find((fleet) => fleet.travelLeft > 0)
		if (moving !== undefined) {
			const index = tracked.indexOf(moving)
			expect(data[index * TRAFFIC.TRACK_STRIDE + 1]).toBe(moving.route[0]!.system)
		}
		const delta = WORKER_MESSAGES.delta({ state, view, tracks: true })
		const bytes = delta.tracks!.byteLength + delta.battles.byteLength
		expect(bytes).toBeLessThan(80_000)
		expect((300 * TRAFFIC.TRACK_STRIDE * Float32Array.BYTES_PER_ELEMENT) + 4_000).toBeLessThan(80_000)
		expect(WORKER_MESSAGES.delta({ state, view, tracks: false }).tracks).toBeUndefined()
	})

	it("hides fleets in unsurveyed systems from an empire view", () => {
		const state = fresh()
		const view = { kind: "empire", empire: VIEWER } as const
		const surveyed = FOG.surveyed({ state, view })
		const { data } = TRAFFIC.tracks({ state, view, surveyed })
		for (let at = 0; at < data.length; at += TRAFFIC.TRACK_STRIDE) {
			const mine = data[at + 4] === VIEWER
			const seen = surveyed[data[at]!] === 1 || (data[at + 1]! >= 0 && surveyed[data[at + 1]!] === 1)
			expect(mine || seen).toBe(true)
		}
	})

	it("marks space, ground and bombardment battles in surveyed systems", () => {
		const state = fresh()
		const surveyed = new Uint8Array(state.galaxy.systemCount).fill(1)
		const fleet = state.fleets.fleets.find((entry) => entry.ships.length > 0)!
		state.combat.fought = [fleet.id]
		const colony = state.colonies[0]!
		state.armies.planets = [{ colony: colony.id, health: 1, quietDays: 0, popCooldown: 0 }]
		const { data } = BATTLES.marks({ state, surveyed })
		const pairs = Array.from({ length: data.length / BATTLES.BATTLE_STRIDE }, (_, index) => [data[index * 2]!, data[index * 2 + 1]!])
		expect(pairs).toContainEqual([fleet.system, 0])
		expect(pairs).toContainEqual([colony.system, 2])
		surveyed.fill(0)
		expect(BATTLES.marks({ state, surveyed }).data.length).toBe(0)
	})
})
