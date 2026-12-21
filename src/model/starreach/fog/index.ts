import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { COLONY_FEATURES } from "@/model/starreach/colonies/features"
import { TRAVEL } from "@/model/starreach/fleets/travel"
import type { Point } from "@/model/starreach/fleets/travel/types"
import { FLEET_INFO } from "@/model/starreach/fleets/info"
import { FLEET_POWER } from "@/model/starreach/fleets/power"
import type {
	BodyView,
	FogParams,
	NativeView,
	SiteView,
	SystemView,
	SystemViewParams,
} from "@/model/starreach/fog/types"
import type { ChainPhase } from "@/model/starreach/events/types"
import { BODIES } from "@/model/starreach/generation/bodies"
import { SPECIES_HABITABILITY } from "@/model/starreach/generation/habitability"
import { KNOWLEDGE } from "@/model/starreach/knowledge"
import { NAMES } from "@/model/starreach/names"
import { STARBASE_CATALOG } from "@/model/starreach/starbases/catalog"
import { PANEL_EMPIRE } from "@/model/starreach/panels/empire"
import { PARTS } from "@/model/starreach/panels/parts"
import { STARBASE_INFO } from "@/model/starreach/starbases/info"
import { STARBASE_RECORDS } from "@/model/starreach/starbases/records"
import { RING_RECORDS } from "@/model/starreach/starbases/rings/records"
import { TEXT } from "@/model/shared/text"
import { STATIONS } from "@/model/starreach/territory/stations"
import type { SystemStation } from "./types"
import { BYPASSES } from "@/model/starreach/actors/bypasses"
import { NATIVE_AWARENESS } from "@/model/starreach/actors/primitives/awareness"
import type { Bypass, Primitive } from "@/model/starreach/actors/types"
import { TABLES } from "@/model/starreach/tables"

const NO_OWNER = -1
const BYPASS_KINDS: Record<Bypass["kind"], string> = {
	wormhole: "wormhole",
	entropy: "wormhole",
	gateway: "gateway",
	lgate: "l-gate",
	relay: "hyper-relay",
	catapult: "quantum-catapult",
	tunnel: "tunnel",
}
const NO_COLONY = -1
const SITE_STATUS: Record<ChainPhase, string> = {
	found: "Waiting for a scientist",
	researching: "Being researched",
	digging: "Being excavated",
	contact: "In contact",
	awaiting: "Waiting",
}

function surveyed({ state, view }: FogParams): Uint8Array {
	const { systemCount } = state.galaxy
	const mask = new Uint8Array(systemCount)
	for (let system = 0; system < systemCount; system++) {
		mask[system] =
			view.kind === "all" ||
			KNOWLEDGE.isSurveyed({ state, empire: view.empire, system })
				? 1
				: 0
	}
	return mask
}

function owners({ state, view }: FogParams): Int32Array {
	const mask = surveyed({ state, view })
	return state.galaxy.systemOwner.map((owner, system) =>
		mask[system] === 1 && owner >= 0 && ACTOR_ROSTER.listed({ state, empire: owner }) ? owner : NO_OWNER,
	)
}

function nativeView(native: Primitive | undefined): NativeView | null {
	if (native === undefined) return null
	return {
		name: native.name,
		kind: native.kind,
		species: native.species.name,
		age: native.kind === "pre-ftl" ? TEXT.words(TABLES.natives().ages[native.age]!.id) : "",
		pops: native.pops,
		awareness: native.kind === "pre-ftl" ? NATIVE_AWARENESS.level({ awareness: native.awareness }) : "",
	}
}

function bypassStations({ state, system: target }: Omit<SystemViewParams, "view">): SystemStation[] {
	const found = new Map<string, { active: boolean; ends: number[] }>()
	const add = (kind: string, active: boolean, end: number) => {
		const entry = found.get(kind) ?? { active: false, ends: [] }
		entry.active ||= active
		if (end >= 0 && !entry.ends.includes(end)) entry.ends.push(end)
		found.set(kind, entry)
	}
	for (const link of state.actors.bypasses) {
		if (link.a !== target && link.b !== target) continue
		add(BYPASS_KINDS[link.kind], link.active, link.a === target ? link.b : link.a)
	}
	if (BYPASSES.gatewaySystems({ state }).includes(target)) add("gateway", true, -1)
	if (state.worlds.systems.template[target]!.startsWith("lgate")) add("l-gate", false, -1)
	if (found.get("gateway")?.active === false) {
		found.set("abandoned-gateway", found.get("gateway")!)
		found.delete("gateway")
	}
	return [...found].map(([kind, { active, ends }]): SystemStation => ({
		body: null,
		empire: NO_OWNER,
		kind,
		details: {
			condition: [],
			stats: PARTS.lines([
				["Status", active ? "Active" : "Inactive"],
				ends.length > 0 && ["Leads to", ends.map((system) => NAMES.system({ state, system })).join(", ")],
			]),
			sections: [],
		},
	}))
}

function system({ state, view, system: target }: SystemViewParams): SystemView {
	const seen = surveyed({ state, view })[target] === 1
	const owner = seen ? state.galaxy.systemOwner[target]! : NO_OWNER
	const completed =
		view.kind === "empire"
			? KNOWLEDGE.partial({ state, empire: view.empire, system: target })
			: []
	const active =
		view.kind === "empire" &&
		state.fleets.fleets.some(
			(fleet) =>
				fleet.empire === view.empire &&
				fleet.role === "survey" &&
				fleet.system === target &&
				(fleet.travelLeft === 0 || fleet.travelLeft >= fleet.leg.lane),
		)
	if (!seen && !completed.length && !active)
		return {
			system: target,
			surveyed: false,
			nebula: false,
			completed,
			belts: [],
			owner,
			bodies: [],
			fleets: [],
			stations: [],
			owners: {},
		}
	const viewer =
		owner >= 0 ? owner : view.kind === "empire" ? view.empire : NO_OWNER
	const { bodies } = state.worlds
	const colonies = new Map(
		state.colonies
			.filter((colony) => seen && colony.system === target)
			.map((colony) => [colony.body, colony]),
	)
	const natives = new Map(
		state.actors.primitives
			.filter((native) => seen && native.system === target && native.status === "native")
			.map((native) => [native.body, native]),
	)
	const siteShown = (site: { system: number; empire: number; kind: string }) => seen && site.system === target && (view.kind === "all" || site.empire === view.empire) && (site.kind === "anomaly" || site.kind === "archaeology")
	const sites: { body: number; site: SiteView }[] = [
		...state.events.chains.filter(siteShown).map((chain) => ({ body: chain.body, site: { kind: chain.kind as SiteView["kind"], finished: false, level: chain.level, chapter: chain.step + 1, stages: chain.stages, status: SITE_STATUS[chain.phase], lines: chain.lines } })),
		...state.events.records.filter(siteShown).map((record) => ({ body: record.body, site: { kind: record.kind as SiteView["kind"], finished: true, level: record.level, chapter: 0, stages: 0, status: record.outcome === "completed" ? "Completed" : "Failed", lines: record.text } })),
	]
	const rows: BodyView[] = BODIES.ofSystem({ state, system: target }).map(
		(body) => ({
			body,
			name: NAMES.body({ state, body }),
			classId: bodies.classId[body]!,
			size: bodies.size[body]!,
			orbit: bodies.orbit[body]!,
			angle: bodies.angle[body]!,
			parent: bodies.parent[body]!,
			ring: bodies.ring[body]!,
			moons: bodies.moons[body]!,
			...(seen || completed.includes(body)
				? COLONY_FEATURES.surface({ state, body })
				: { features: [], blockers: [], deposits: [] }),
			habitability:
				viewer < 0 || (!seen && !completed.includes(body))
					? 0
					: SPECIES_HABITABILITY.of({
							species: state.species[viewer]!,
							planetClass: bodies.classId[body]!,
							homeworld: bodies.homeEmpire[body] === viewer,
						}),
			colony: colonies.get(body)?.id ?? NO_COLONY,
			colonyEmpire: colonies.get(body)?.empire ?? NO_OWNER,
			home: seen && bodies.homeEmpire[body]! >= 0,
			sites: sites.filter((entry) => entry.body === body || (entry.body < 0 && body === state.worlds.systems.firstBody[target])).map((entry) => entry.site),
			colonizable: seen && TABLES.colonizable(bodies.classId[body]!),
			native: nativeView(natives.get(body)),
		}),
	)
	const location = { state, system: target }
	const stations: SystemStation[] = []
	const known = (empire: number) => view.kind === "all" || view.empire === empire
	const base = STARBASE_RECORDS.baseAt(location)
	const outpost = base ?? STARBASE_RECORDS.outpostAt(location)
	if (outpost)
		stations.push({
			body: null,
			empire: outpost.empire,
			kind: STARBASE_CATALOG.level({ rank: base?.level ?? 0 }).id,
			details: known(outpost.empire) ? STARBASE_INFO.ofSystem(location) : null,
		})
	for (const station of state.actors.nomads.waystations) {
		if (station.system === target)
			stations.push({
				body: null,
				empire: station.empire,
				kind: "waystation",
				details: known(station.empire)
					? {
							condition: [],
							stats: PARTS.lines([
								["Level", TEXT.words(station.level)],
								station.disabled && ["Status", "Disabled"],
								station.modules.length > 0 && ["Modules", station.modules.map(TEXT.words).join(", ")],
							]),
							sections: [],
						}
					: null,
			})
	}
	for (const ring of RING_RECORDS.ofSystem(location)) {
		stations.push({
			body: ring.body,
			empire: ring.empire,
			kind: "orbital-ring",
			details: known(ring.empire) ? STARBASE_INFO.ofRing({ starbase: ring }) : null,
		})
	}
	const research = new Set(STATIONS.researchStations(location))
	for (const station of state.territory.stations) {
		if (bodies.system[station.body] !== target) continue
		const produced = PARTS.amounts(STATIONS.producedBy({ state, ...station }))
		stations.push({
			...station,
			kind: research.has(station) ? "research-station" : "mining-station",
			details: known(station.empire)
				? { condition: [], stats: PARTS.lines([produced !== "" && ["Produces", produced]]), sections: [] }
				: null,
		})
	}
	const radius = TRAVEL.radius({ state, system: target })
	const points = rows.map(({ body }) => ({ body, ...TRAVEL.bodyPoint({ state, body }) }))
	const dock = TRAVEL.dock()
	const anchor = (point: Point) => ({
		body: points.find((p) => p.x === point.x && p.y === point.y)?.body ?? -1,
		x: point.x === dock.x && point.y === dock.y ? 0 : point.x / radius,
		y: point.y / radius,
	})
	const fleets = state.fleets.fleets
		.filter(
			(fleet) =>
				(seen || (view.kind === "empire" && view.empire === fleet.empire)) &&
				fleet.system === target &&
				(fleet.travelLeft === 0 || fleet.travelLeft >= fleet.leg.lane) &&
				fleet.ships.length > 0,
		)
		.map((fleet) => {
			const commander = known(fleet.empire) ? FLEET_INFO.leader({ state, fleet }) : undefined
			return {
			id: fleet.id,
			leader: commander ? PANEL_EMPIRE.leaderInfo({ state, empire: fleet.empire, leader: commander }) : null,
			empire: fleet.empire,
			title: ACTOR_ROSTER.fleetName({ state, empire: fleet.empire }),
			role: fleet.role,
			motion: {
				from: anchor(fleet.flight?.from ?? fleet.at),
				to: anchor(fleet.flight?.to ?? fleet.at),
				progress: fleet.flight?.progress ?? 1,
			},
			speeds: view.kind === "all" || view.empire === fleet.empire ? FLEET_INFO.speeds({ state, fleet }) : null,
			details:
				view.kind === "all" || view.empire === fleet.empire
					? FLEET_INFO.details({ state, fleet })
					: null,
			ships: fleet.ships.length,
			power: fleet.role === "military" ? FLEET_POWER.of({ state, fleet }) : 0,
			}
		})
	stations.push(...bypassStations(location))
	const shown = seen ? stations : []
	const owners: Record<number, string> = {}
	for (const { empire } of [...shown, ...fleets]) owners[empire] = empire === NO_OWNER ? "Unowned" : ACTOR_ROSTER.label({ state, empire })
	return {
		owners,
		system: target,
		surveyed: seen,
		nebula: state.worlds.systems.inNebula[target] === 1,
		completed,
		belts: state.worlds.systems.belts[target]!,
		owner,
		bodies: rows,
		stations: shown,
		fleets,
	}
}

export const FOG = { surveyed, owners, system }
