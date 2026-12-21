import type { SystemView } from "@/model/starreach/fog/types"
import type { Diagram, Placed } from "./layout/types"

export interface SystemDiagramProps {
	dayMs: number
	view: SystemView
	nameOf: (empire: number) => string
	colorOf: (empire: number) => string
	renderColony: (colony: number) => React.ReactNode
	focusColony: number
}

export type SceneInput = {
	canvas: HTMLCanvasElement
	diagram: Diagram
	bodies: Placed[]
	active: Placed
	pan: { x: number; y: number }
	range: number
	size: { width: number; height: number }
}

export type DiscInput = {
	ctx: CanvasRenderingContext2D
	entry: Placed
	light: number
	portrait: boolean
}

export type RockInput = {
	ctx: CanvasRenderingContext2D
	random: () => number
	color: string
}

export type BeltInput = {
	ctx: CanvasRenderingContext2D
	belt: Diagram["belts"][number]
	seed: number
}

export type RingInput = {
	ctx: CanvasRenderingContext2D
	front: boolean
	tilt: number
	aspect: number
}

export type OrbitalObject = {
	key: string
	host: Placed
	fleet: SystemView["fleets"][number] | null
	station: SystemView["stations"][number] | null
	kind: string
	empire: number
	title: string
	radius: number
	x: number
	y: number
	angle: number
}

export type OrbitInput = Pick<SystemDiagramProps, "view"> & { bodies: Placed[]; extent: number }
export type OrbitalProps = Pick<SystemDiagramProps, "colorOf" | "nameOf" | "dayMs"> & {
	objects: OrbitalObject[]
	unit: number
	open: (object: OrbitalObject) => void
}
export type ShipModelProps = { kind: string }
export type FleetSpeedProps = { stats: NonNullable<SystemView["fleets"][number]["speeds"]> }
export type FormationProps = { fleet: SystemView["fleets"][number] }
export type ModelSpan = { object: OrbitalObject; unit: number }

type Trigger = (props: import("@/ui/starreach/kit/HoverCard").HoverTrigger) => React.ReactNode
export type UnitSheetProps = import("@/model/starreach/starbases/info/types").StationDetails & {
	card: React.RefObject<HTMLDivElement | null>
}
export type ShipGroupCardProps = { group: import("@/model/starreach/fleets/info/types").ShipGroup; trigger: Trigger }
export type FleetCardProps = { fleet: SystemView["fleets"][number]; owner: string; trigger: Trigger }
export type StationCardProps = { station: SystemView["stations"][number]; owner: string; place: string; trigger: Trigger }
export type ColonySidebarProps = {
	view: import("@/model/starreach/panels/types").PanelView | null
	source: import("@/ui/starreach/types").ExplainSource
}
export type ColonyTab = "Summary" | "Population"
export type DistrictsProps = { cards: import("@/model/starreach/panels/types").DistrictCard[] }
export type StrataProps = { strata: import("@/model/starreach/panels/types").JobStratum[] }
export type StratumProps = { stratum: import("@/model/starreach/panels/types").JobStratum }
export type AmountsProps = { amounts: import("@/model/starreach/panels/types").ResourceAmount[] }
export type ResourceIconProps = { resource: string }
export type ZonesProps = { zones: import("@/model/starreach/panels/types").BuildingZone[] }
export type PairsProps = Pick<ColonySidebarProps, "source"> & {
	section: import("@/model/starreach/panels/types").PanelSection
	className: string
}
