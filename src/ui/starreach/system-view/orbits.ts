import { TEXT } from "@/model/shared/text"
import type { SystemFleet } from "@/model/starreach/fog/types"
import { uiStarreach } from "@/ui/components/tokens"
import { FORMAT } from "@/ui/starreach/format"
import type { ModelSpan, OrbitalObject, OrbitInput } from "./types"

function layout({ view, bodies, extent }: OrbitInput) {
	const primary = bodies[0]
	if (!primary) return []
	const hosts = new Map(bodies.map((body) => [body.body.body, body]))
	const objects: OrbitalObject[] = []
	const slots = new Map<number, number>()
	function position(item: Omit<OrbitalObject, "x" | "y" | "angle">) {
		const { host, radius, fleet } = item
		const seed = (fleet?.id ?? host.body.body) * 137.508 + (fleet ? 185 : 25)
		let best = -Infinity
		let chosen = null
		for (let step = 0; step < 32; step++) {
			const angle = (seed + step * (fleet ? 101.25 : 137.508)) % 360
			const radians = (angle * Math.PI) / 180
			const x = host.x + radius * Math.cos(radians)
			const y = host.y + radius * Math.sin(radians)
			let clearance = Math.abs(x - host.x) - host.plan.radius * 0.65
			for (const body of bodies) {
				if (body === host) continue
				clearance = Math.min(
					clearance,
					Math.hypot(body.x - x, body.y - y) - body.plan.radius,
				)
			}
			for (const other of objects) {
				if (other.fleet && !other.radius) continue
				clearance = Math.min(
					clearance,
					Math.hypot(other.x - x, other.y - y) - (other.fleet ? 32 : 18),
				)
			}
			if (clearance > best) {
				best = clearance
				chosen = { ...item, x, y, angle }
			}
			if (best >= (fleet ? 55 : 24)) break
		}
		return chosen!
	}
	for (const station of view.stations) {
		const host = hosts.get(station.body ?? -1) ?? primary
		const id = host.body.body
		const slot = slots.get(id) ?? 0
		slots.set(id, slot + 1)
		const ring = station.kind === "orbital-ring"
		const edge =
			host.plan.radius * (host.plan.ring ? uiStarreach.disc.ringReach : 1)
		const radius = ring
			? edge * 1.26
			: edge + (station.body === null ? 39 : 20) + slot * 15
		objects.push(position({
			key:
				"station-" +
				id +
				"-" +
				station.kind +
				"-" +
				station.empire +
				"-" +
				slot,
			host,
			fleet: null,
			station,
			kind: station.kind,
			empire: station.empire,
			title: TEXT.words(station.kind),
			radius,
		}))
	}
	for (const fleet of view.fleets) {
		const { from, to, progress } = fleet.motion
		const locate = (point: typeof from) => {
			const host = hosts.get(point.body) ?? primary
			const edge = host.plan.radius * (host.plan.ring ? uiStarreach.disc.ringReach : 1)
			const item: Omit<OrbitalObject, "x" | "y" | "angle" | "radius"> = {
				key: "fleet-" + fleet.id,
				host,
				fleet,
				station: null,
				kind: fleet.role,
				empire: fleet.empire,
				title: FORMAT.fleetTitle(fleet) + " #" + fleet.id,
			}
			if (point.body < 0 && (point.x || point.y)) {
				const reach = extent - uiStarreach.disc.diagramPaddingPx / 2
				return { ...item, x: point.x * reach, y: point.y * reach, radius: 0, angle: 0 }
			}
			return position({ ...item, radius: edge + (host === primary ? 94 : 42) })
		}
		const end = locate(to)
		if (progress === 1) {
			objects.push(end)
			continue
		}
		const start = locate(from)
		const dx = end.x - start.x
		const dy = end.y - start.y
		objects.push({
			...end,
			x: start.x + dx * progress,
			y: start.y + dy * progress,
			radius: 0,
			angle: Math.atan2(dy, dx) * 180 / Math.PI - 90,
		})
	}
	return objects
}

const sizes: Record<string, number> = {
	corvette: 0.77,
	destroyer: 0.94,
	cruiser: 1.12,
	battleship: 1.3,
	titan: 1.5,
	juggernaut: 1.6,
	colossus: 1.5,
	"bio-titan": 1.5,
}
function formation(fleet: SystemFleet) {
	const groups = fleet.details?.composition ?? [
		{ kind: fleet.role, count: fleet.ships },
	]
	const ordered = [...groups].sort(
		(a, b) => (sizes[b.kind] ?? 1) - (sizes[a.kind] ?? 1),
	)
	const ships: string[] = []
	for (let i = 0; ships.length < 15 && i < fleet.ships; i++) {
		for (const group of ordered)
			if (group.count > i && ships.length < 15) ships.push(group.kind)
	}
	return ships.map((kind, i) => {
		const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2)
		const col = i - (row * (row + 1)) / 2
		const rows = Math.floor((Math.sqrt(8 * ships.length - 7) - 1) / 2)
		const width = Math.min(row + 1, ships.length - (row * (row + 1)) / 2)
		return {
			kind,
			x: (col - (width - 1) / 2) * 14,
			y: (row - rows / 2) * 18,
			scale: sizes[kind] ?? 1,
		}
	})
}
function span({ object, unit }: ModelSpan) {
	const { fleet, kind } = object
	const station = kind === "mining-station" || kind === "research-station"
	const width = fleet
		? 18 + Math.min(4, Math.ceil(Math.sqrt(fleet.ships)) - 1) * 8
		: station
			? 16
			: 24
	return Math.max(width * unit, Math.min(width * 1.9 * unit, width * 1.35))
}

export const ORBITS = { layout, formation, span }
