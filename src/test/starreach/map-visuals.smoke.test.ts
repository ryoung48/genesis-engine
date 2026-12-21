import { RNG } from "@/model/shared/random/rng"
import { SPAWN } from "@/model/starreach/events/spawn"
import { EVENT_RECORDS } from "@/model/starreach/events/records"
import { FOG } from "@/model/starreach/fog"
import { VIEWS } from "@/model/starreach/views"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { surveyedLanes } from "@/ui/starreach/map/lanes"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { FLEET_INFO } from "@/model/starreach/fleets/info"
import type { FleetRef } from "@/model/starreach/fleets/types"
import { describe, expect, it } from "vitest"
import { TABLES } from "@/model/starreach/tables"
import { NAMES } from "@/model/starreach/names"
import { TRAFFIC } from "@/model/starreach/views/traffic"
import type { MapView } from "@/model/starreach/views/types"
import type { MapSnapshot } from "@/model/starreach/worker-protocol/types"
import { uiStarreach } from "@/ui/components/tokens"
import { ICONS } from "@/ui/starreach/icons/paths"
import { BATTLE_MARKERS } from "@/ui/starreach/map/battles"
import { MAP_LABELS } from "@/ui/starreach/map/labels"
import type { LabelBox } from "@/ui/starreach/map/labels/types"
import { FLEET_MOTION } from "@/ui/starreach/map/motion"
import { MAP_PALETTE } from "@/ui/starreach/map/palette"
import { DISCS } from "@/ui/starreach/system-view/discs"
import { DIAGRAM } from "@/ui/starreach/system-view/layout"
import type { BodyView, SystemView } from "@/model/starreach/fog/types"

function boxesAt(zoom: number, count: number): LabelBox[] {
	const boxes: LabelBox[] = []
	let seed = 7
	const next = () => {
		seed = (seed * 1664525 + 1013904223) % 4294967296
		return seed / 4294967296
	}
	for (let id = 0; id < count; id++) {
		boxes.push({ id, x: next() * 1920, y: next() * 1080, width: 40 + zoom * 8, height: 14, priority: id % 40 === 0 ? MAP_LABELS.PRIORITY_CAPITAL : 1 + (id % 3) })
	}
	return boxes
}

describe("label culling", () => {
	it("shows layers from the zoom thresholds", () => {
		expect(MAP_LABELS.layers({ zoom: 2.9 })).toEqual({ systems: false, fleets: false, badges: false })
		expect(MAP_LABELS.layers({ zoom: 3 })).toEqual({ systems: true, fleets: false, badges: false })
		expect(MAP_LABELS.layers({ zoom: 4 })).toEqual({ systems: true, fleets: true, badges: false })
		expect(MAP_LABELS.layers({ zoom: 6 })).toEqual({ systems: true, fleets: true, badges: true })
	})

	it("returns no overlapping boxes for 1000 labels at zoom 3, 4 and 6, and keeps capitals that clear each other", () => {
		for (const zoom of [3, 4, 6]) {
			const boxes = boxesAt(zoom, 1000)
			const kept = new Set(MAP_LABELS.cull({ boxes }))
			const placed = boxes.filter((box) => kept.has(box.id))
			for (let a = 0; a < placed.length; a++) {
				for (let b = a + 1; b < placed.length; b++) {
					const one = placed[a]!
					const two = placed[b]!
					const apart = Math.abs(one.x - two.x) * 2 >= one.width + two.width || Math.abs(one.y - two.y) * 2 >= one.height + two.height
					expect(apart).toBe(true)
				}
			}
			const capitals = boxes.filter((box) => box.priority === MAP_LABELS.PRIORITY_CAPITAL)
			const clear = capitals.filter((box) => capitals.every((other) => other === box || Math.abs(box.x - other.x) * 2 >= box.width + other.width || Math.abs(box.y - other.y) * 2 >= box.height + other.height))
			for (const box of clear) expect(kept.has(box.id)).toBe(true)
		}
	})

	it("ranks a capital ahead of a colony, an outpost and an empty system", () => {
		const ranks = [
			MAP_LABELS.priority({ capital: true, colonies: 0, owned: true }),
			MAP_LABELS.priority({ capital: false, colonies: 2, owned: true }),
			MAP_LABELS.priority({ capital: false, colonies: 0, owned: true }),
			MAP_LABELS.priority({ capital: false, colonies: 0, owned: false }),
		]
		expect(ranks).toEqual([...ranks].sort((a, b) => a - b))
		expect(new Set(ranks).size).toBe(4)
	})
})

describe("fleet motion", () => {
	it("shows only active survey and on-site construction work", () => {
		const ref = {
			state: {events:{chains:[]},leaders:[{roster:[{class:"scientist",assignment:{kind:"fleet",id:2}}]}],territory:{projects:[{ship: 2, system: 4, totalDays:120, remaining:30}]}},
			fleet: {id:2,empire:0,role:"construction",system:4,route:[],travelLeft:0,jump:{windup:0}}
		} as unknown as FleetRef
		expect(FLEET_INFO.workPercent(ref)).toBe(75)
		ref.fleet.travelLeft=1
		expect(FLEET_INFO.workPercent(ref)).toBe(-1)
		ref.fleet.travelLeft=0
		ref.fleet.role="survey"
		ref.fleet.surveyProgress=10
		expect(FLEET_INFO.workPercent(ref)).toBe(Math.floor((100 * 10) / KNOWLEDGE.SURVEY_PROGRESS))
		ref.fleet.surveyProgress=0
		expect(FLEET_INFO.workPercent(ref)).toBe(-1)
	})
	const positions = Float32Array.from([0, 0, 100, 0, 100, 100])
	const tracks = Float32Array.from([0, 1, 0.25, 0.25, 2, 2000, 0, 14, 8, -1, 1, -1, 0, 0, 3, 100, 1, 21, 3, -1])

	it("moves a marker along its lane over one game day and stops at the far end", () => {
		const start = FLEET_MOTION.place({ tracks, index: 0, positions, elapsedDays: 0 })
		const half = FLEET_MOTION.place({ tracks, index: 0, positions, elapsedDays: 0.5 })
		const full = FLEET_MOTION.place({ tracks, index: 0, positions, elapsedDays: 1 })
		expect(start.x).toBeCloseTo(25)
		expect(half.x).toBeGreaterThan(start.x)
		expect(full.x).toBeCloseTo(50)
		expect(full.y).toBe(0)
		expect(start.moving).toBe(true)
		expect(tracks.length).toBe(2 * TRAFFIC.TRACK_STRIDE)
		expect(FLEET_MOTION.count({ tracks })).toBe(2)
	})

	it("keeps a stationary fleet on its system and flags a transport as an army fleet", () => {
		const parked = FLEET_MOTION.place({ tracks, index: 1, positions, elapsedDays: 1 })
		expect(parked).toMatchObject({ x: 100, y: 0, moving: false, role: "transport", id: 21, ships: 3 })
	})

	it("sizes markers on a log scale from 10 to 24 px", () => {
		const size = (power: number) => FLEET_MOTION.markerPx({ power, min: 10, max: 24 })
		expect(size(0)).toBe(10)
		expect(size(200)).toBeGreaterThan(12)
		expect(size(200)).toBeLessThan(13)
		expect(size(1e9)).toBe(24)
		expect(FLEET_MOTION.elapsedDays({ daysPerSecond: 4, elapsedMs: 500 })).toBe(1)
		expect(FLEET_MOTION.elapsedDays({ daysPerSecond: 1, elapsedMs: 250 })).toBeCloseTo(0.25)
		expect(FLEET_MOTION.elapsedDays({ daysPerSecond: 0, elapsedMs: 5000 })).toBe(0)
	})
})

describe("battle markers", () => {
	it("keeps a ring at full strength while fighting, fades it over 30 game days and then drops it", () => {
		const ledger = BATTLE_MARKERS.empty()
		BATTLE_MARKERS.update({ ledger, marks: Int32Array.from([5, 0]), day: 100 })
		expect(BATTLE_MARKERS.rings({ ledger, day: 100, nowMs: 0 })[0]).toMatchObject({ system: 5, kind: "space", alpha: 1 })
		BATTLE_MARKERS.update({ ledger, marks: new Int32Array(0), day: 115 })
		expect(BATTLE_MARKERS.rings({ ledger, day: 115, nowMs: 0 })[0]!.alpha).toBeCloseTo(0.5)
		BATTLE_MARKERS.update({ ledger, marks: new Int32Array(0), day: 131 })
		expect(ledger.size).toBe(0)
	})

	it("pulses a live ring once a second and keeps a bombardment ring static", () => {
		const ledger = BATTLE_MARKERS.empty()
		BATTLE_MARKERS.update({ ledger, marks: Int32Array.from([1, 0, 2, 2]), day: 10 })
		const at = (nowMs: number) => BATTLE_MARKERS.rings({ ledger, day: 10, nowMs })
		expect(at(0)[0]!.scale).toBeCloseTo(BATTLE_MARKERS.BATTLE_RING_SCALE)
		expect(at(250)[0]!.scale).toBeGreaterThan(BATTLE_MARKERS.BATTLE_RING_SCALE)
		expect(at(1000)[0]!.scale).toBeCloseTo(at(0)[0]!.scale)
		expect(at(250)[1]!.scale).toBe(at(0)[1]!.scale)
		expect(at(0)[1]!.scale).toBeLessThan(BATTLE_MARKERS.BATTLE_RING_SCALE)
	})
})

describe("palette and icons", () => {
	const map = { empireColors: Float32Array.from([1, 0, 0, 0, 1, 0]), shape: "x" } as unknown as MapSnapshot

	it("colors empire modes from the empire colors and category modes from tokens", () => {
		const owner = { mode: "ownership", categories: new Int32Array(0), legend: [], empireColored: true } as MapView
		expect(MAP_PALETTE.colors({ map, mapView: owner })).toBe(map.empireColors)
		const wars = { mode: "wars", categories: new Int32Array(0), legend: [{ key: "own", label: "", empire: 1 }, { key: "enemy", label: "", empire: -1 }], empireColored: false } as MapView
		const colors = MAP_PALETTE.colors({ map, mapView: wars })
		expect([...colors.subarray(0, 3)]).toEqual([0, 1, 0])
		MAP_PALETTE.rgbOf({ hex: uiStarreach.warSide.enemy }).forEach((channel, index) => expect(colors[3 + index]).toBeCloseTo(channel, 5))
	})

	it("has a path for every icon, a deposit mapping and a feature icon by sign", () => {
		for (const path of Object.values(ICONS.PATHS)) expect(path.length).toBeGreaterThan(10)
		expect(ICONS.forDeposit({ id: "energy-3" })).toEqual({ icon: "energy", tint: "", amount: 3 })
		expect(ICONS.forDeposit({ id: "hab-gas-2" })).toMatchObject({ icon: "nebular-gas", tint: uiStarreach.map.yieldColors["nebular-gas"], amount: 2 })
		expect(ICONS.yieldIcon("exotic-gases")).toEqual(ICONS.yieldIcon("nebular-gas"))
		expect(ICONS.forDeposit({ id: "fertile-lands" }).icon).toBe("deposit")
		expect([ICONS.forFeature({ sign: 1 }), ICONS.forFeature({ sign: -1 }), ICONS.forFeature({ sign: 0 })]).toEqual(["feature-positive", "feature-negative", "feature-mixed"])
		expect(Object.keys(uiStarreach.icon.strategic)).toHaveLength(8)
		expect(Object.keys(uiStarreach.relation)).toHaveLength(8)
		expect(uiStarreach.economyBin).toHaveLength(5)
	})
})

describe("planet discs", () => {
	const classes = TABLES.planetClasses().classes.filter((row) => !row.isStar)

	it("has a color token for every planet class", () => {
		for (const row of classes) expect((uiStarreach.planetClass as Record<string, string>)[row.id], row.id).toBeDefined()
	})

	it("shows the source world names for every naturally spawning colonizable class", () => {
		const worlds = TABLES.planetClasses().classes.filter((row) => row.colonizable && row.spawnOdds > 0)
		expect(Object.fromEntries(worlds.map(({ id }) => [id, NAMES.planetClass(id)]))).toEqual({
			dune: "Desert World", scrub: "Arid World", grassland: "Savanna World",
			jungle: "Tropical World", temperate: "Continental World", oceanic: "Ocean World",
			taiga: "Tundra World", glacial: "Arctic World", highland: "Alpine World",
			volcanic: "Volcanic World", tomb: "Tomb World", garden: "Gaia World",
		})
	})

	it("keeps body diameters proportional to size above the visibility floor", () => {
		const radius = (size: number) =>
			DISCS.plan({ body: 1, classId: "barren", size, ring: 0 }).radius
		expect(radius(20)).toBe(uiStarreach.disc.referenceRadius)
		expect(radius(10)).toBeCloseTo(radius(20) / 2)
		expect(radius(30)).toBeCloseTo(radius(20) * 1.5)
		expect(radius(1)).toBe(uiStarreach.disc.minimumRadius)
		expect(radius(0)).toBe(radius(20))
	})

	it("scales rendered bodies by class and generated size", () => {
		const radius = (classId: string) => DISCS.plan({ body: 1, classId, size: 20, ring: 0 }).radius
		expect(radius("star-g") / radius("garden")).toBeCloseTo(20 / 11)
		expect(radius("gas-giant") / radius("garden")).toBeCloseTo(14 / 11)
		expect(radius("asteroid")).toBeLessThan(radius("garden"))
		expect(radius("star-brown-dwarf")).toBeLessThan(radius("star-g"))
		expect(DISCS.plan({ body: 1, classId: "star-g", size: 35, ring: 0 }).radius).toBeGreaterThan(radius("star-g"))
		expect(DISCS.plan({ body: 1, classId: "barren", size: 6, ring: 0 }).radius).toBeLessThan(radius("barren"))
		expect(DISCS.plan({ body: 2, classId: "gas-giant", size: 20, ring: 1 }).ring).toBe(true)
		expect(DISCS.isStar("black-hole")).toBe(true)
	})

	it("lays a star, planets and moons out without overlapping discs", () => {
		const body = (id: number, classId: string, orbit: number, parent: number, size: number): BodyView => ({ body: id, name: `Body ${id}`, classId, size, orbit, angle: id * 70, parent, ring: 0, moons: 0, features: [], blockers: [], deposits: [], habitability: 0, colony: -1, colonyEmpire: -1, home: false, colonizable: false, sites: [], native: null })
		const view: SystemView = { system: 0, surveyed: true, nebula: false, completed:[], owner: -1, belts: [{type:"rocky",radius:350}], stations: [], fleets: [], owners: {}, bodies: [body(0, "star-g", 0, -1, 0), body(1, "garden", 40, -1, 12), body(2, "barren", 44, -1, 14), body(3, "barren", 5, 2, 3), body(4, "gas-giant", 300, -1, 24)] }
		const diagram = DIAGRAM.build({ view })
		for (const unit of [0.5, 2]) {
			const entry = diagram.placed[1]!
			const params = { entry, unit, width: 60 * unit, occupied: [] as const }
			const top = DIAGRAM.placeTag({ ...params, side: "above" })!
			const bottom = DIAGRAM.placeTag({ ...params, side: "below" })!
			const edge = entry.plan.radius + uiStarreach.map.yieldGapPx * unit
			expect([top.x, bottom.x]).toEqual([entry.x, entry.x])
			expect(top.y + top.height / 2).toBeCloseTo(entry.y - edge)
			expect(bottom.y - bottom.height / 2).toBeCloseTo(entry.y + edge)
			expect(DIAGRAM.placeTag({ ...params, side: "below", occupied: [bottom] })).toBeNull()
		}
		expect(diagram.belts[0]?.radius).toBe(350 * uiStarreach.disc.orbitScale)
		expect(diagram.extent).toBeGreaterThan(diagram.belts[0]!.radius)
		const radii = diagram.placed.filter((entry) => entry.parent < 0).map((entry) => entry.orbitRadius)
		expect(radii).toEqual([...radii].sort((a, b) => a - b))
		const [inner, next] = diagram.placed.filter((entry) => entry.parent < 0)
		expect(next!.orbitRadius - inner!.orbitRadius).toBeGreaterThanOrEqual(inner!.plan.radius + next!.plan.radius)
		expect(diagram.extent).toBeGreaterThan(Math.max(...diagram.placed.map((entry) => Math.hypot(entry.x, entry.y))))
		expect(diagram.placed.find((entry) => entry.parent === 2)).toBeDefined()
		const companion = body(5, "star-k", 320, -1, 22)
		const satellite = body(6, "molten", 55, 5, 14)
		const multiple = DIAGRAM.build({ view: { ...view, bodies: [...view.bodies, companion, satellite] } })
		expect(multiple.placed).toHaveLength(6)
		const host = multiple.placed.find(entry=>entry.body.body===5)!
		const child = multiple.placed.find(entry=>entry.body.body===6)!
		expect(DIAGRAM.lightAngle({entry:child,bodies:[multiple.star!, ...multiple.placed]})).toBeCloseTo(Math.atan2(host.y-child.y,host.x-child.x))
		expect(Math.hypot(host.x-child.x,host.y-child.y)).toBeCloseTo(child.orbitRadius)
	})
})


it("shows frontier hyperlanes but hides links between unsurveyed stars", () => {
	const map = { lanes: Int32Array.of(0, 1, 1, 2, 2, 3), laneCount: 3 }
	expect([...surveyedLanes({ map, mask: Uint8Array.of(0, 1, 0, 0) })]).toEqual([0, 1, 1, 2])
	expect([...surveyedLanes({ map, mask: Uint8Array.of(0, 0, 0, 1) })]).toEqual([2, 3])
	expect(surveyedLanes({ map, mask: new Uint8Array(4) })).toHaveLength(0)
	expect(surveyedLanes({ map, mask: new Uint8Array(4).fill(1) })).toEqual(map.lanes)
})

it("groups map power into three tiers and keeps presence icons count-free", () => {
	expect([0, 150, 1000, 10000].map(FLEET_MOTION.powerStars)).toEqual(["", "★", "★★", "★★★"])
	const row = ICONS.yieldRow({ amounts: [["settled", 1], ["unsettled", 2], ["pre-ftl", 1], ["wormhole", 1], ["enclave", 1]], plain: ["enclave", "wormhole"] })
	expect(row.items.map((item) => item.value)).toEqual(["1", "2", "1", "", ""])
})

it("counts pre-FTL planets separately and masks special systems under fog", () => {
	REGISTRY.installAll()
	try {
		const state = STARREACH_GENERATION.create({ seed: "starreach", shape: "spiral_2" })
		const system = state.galaxy.homes[0]!
		const params = { state, system, rng: RNG.createStringRng({ seed: "sites" }), other: -1, body: -1 }
		const home = system * VIEWS.BADGE_STRIDE
		const all = { kind: "all" } as const
		const before = VIEWS.badges({ state, view: all }).data
		state.events.chains.push(
			SPAWN.blank({ ...params, kind: "anomaly", empire: 0 }),
			SPAWN.blank({ ...params, kind: "anomaly", empire: 1 }),
			SPAWN.blank({ ...params, kind: "archaeology", empire: 0 }),
		)
		const sites = VIEWS.badges({ state, view: all }).data
		expect(sites[home + VIEWS.ANOMALY]).toBe(before[home + VIEWS.ANOMALY]! + 2)
		expect(sites[home + VIEWS.ARCHAEOLOGY]).toBe(before[home + VIEWS.ARCHAEOLOGY]! + 1)
		const own = VIEWS.badges({ state, view: { kind: "empire", empire: 0 } }).data
		expect(own[home + VIEWS.ANOMALY]).toBe(state.events.chains.filter(chain => chain.system === system && chain.empire === 0 && chain.kind === "anomaly").length)
		const done = state.events.chains.filter((chain) => chain.empire === 0 && chain.system === system)
		done.forEach((chain) => EVENT_RECORDS.finish({ state, chain, outcome: "completed" }))
		const finished = VIEWS.badges({ state, view: { kind: "empire", empire: 0 } }).data
		expect(finished[home + VIEWS.ANOMALY_DONE]).toBe(done.filter((chain) => chain.kind === "anomaly").length)
		expect(finished[home + VIEWS.ARCHAEOLOGY_DONE]).toBe(done.filter((chain) => chain.kind === "archaeology").length)
		expect(VIEWS.badges({ state, view: { kind: "empire", empire: 1 } }).data[home + VIEWS.ANOMALY_DONE]).toBe(0)
		const listed = FOG.system({ state, view: { kind: "empire", empire: 0 }, system }).bodies.flatMap((body) => body.sites)
		expect(listed.filter((site) => site.finished).length).toBe(done.length)
		expect(listed.every((site) => site.status.length > 0 && site.level === done[0]!.level)).toBe(true)
		const native = state.actors.primitives.find((entry) => entry.kind === "pre-ftl" && entry.status === "native")!
		const base = native.system * VIEWS.BADGE_STRIDE
		const view = { kind: "all" } as const
		state.actors.bypasses.push({ kind: "wormhole", a: native.system, b: state.galaxy.homes[0]!, active: true })
		const data = VIEWS.badges({ state, view }).data
		expect(data[base + VIEWS.PRE_FTL]).toBeGreaterThan(0)
		expect(data[base + VIEWS.WORMHOLE]).toBe(1)
		expect(data[state.galaxy.homes[0]! * VIEWS.BADGE_STRIDE + VIEWS.WORMHOLE]).toBe(1)
		const enclave = state.actors.records.find((actor) => actor.kind === "enclave")!
		expect(data[state.galaxy.homes[enclave.empire]! * VIEWS.BADGE_STRIDE + VIEWS.ENCLAVE]).toBe(1)
		const masked = VIEWS.badges({ state, view: { kind: "empire", empire: 0 } }).data
		expect(masked.slice(base, base + VIEWS.BADGE_STRIDE).some(Boolean)).toBe(false)
		native.status = "integrated"
		const after = VIEWS.badges({ state, view }).data
		expect(after[base + VIEWS.UNSETTLED]).toBe(data[base + VIEWS.UNSETTLED]! + 1)
		expect(after[base + VIEWS.PRE_FTL]).toBe(data[base + VIEWS.PRE_FTL]! - 1)
	} finally {
		REGISTRY.install({ domains: [] })
	}
})
