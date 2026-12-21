import type { Surface } from "@/model/starreach/colonies/features/types"
import type { SystemBelt } from "@/model/starreach/generation/systems/types"
import type { GameState } from "@/model/starreach/state/types"
import type { ViewTarget } from "@/model/starreach/worker-protocol/types"

export type FogParams = {
	state: GameState
	view: ViewTarget
}

export type SystemViewParams = FogParams & {
	system: number
}

export type BodyView = Surface & {
	body: number
	name: string
	classId: string
	size: number
	orbit: number
	angle: number
	parent: number
	ring: number
	moons: number

	habitability: number
	colony: number
	colonyEmpire: number
	home: boolean
	colonizable: boolean
	sites: SiteView[]
	native: NativeView | null
}

export type SiteView = {
	kind: "anomaly" | "archaeology"
	finished: boolean
	level: number
	chapter: number
	stages: number
	status: string
	lines: string[]
}

export type NativeView = {
	name: string
	kind: import("@/model/starreach/actors/types").NativeKind
	species: string
	age: string
	pops: number
	awareness: string
}

export type SystemStation = {
	body: number | null
	empire: number
	kind: string
	details: import("@/model/starreach/starbases/info/types").StationDetails | null
}

export type FleetAnchor = { body: number; x: number; y: number }

export type SystemFleet = {
	motion: { from: FleetAnchor; to: FleetAnchor; progress: number }
	speeds: ReturnType<typeof import("@/model/starreach/fleets/info").FLEET_INFO.speeds> | null
	id: number
	empire: number
	title: string | null
	role: import("@/model/starreach/fleets/types").FleetRole
	details: ReturnType<
		typeof import("@/model/starreach/fleets/info").FLEET_INFO.details
	> | null
	leader: import("@/model/starreach/panels/types").LeaderInfo | null
	ships: number
	power: number
}

export type SystemView = {
	belts: SystemBelt[]
	stations: SystemStation[]
	fleets: SystemFleet[]
	owners: Record<number, string>
	system: number
	surveyed: boolean
	nebula: boolean
	completed: readonly number[]
	owner: number
	bodies: BodyView[]
}
