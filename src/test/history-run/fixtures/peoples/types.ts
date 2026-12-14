import type { ProvinceKind } from "@/test/history-run/fixtures/religion-placement/types"

export type PeoplesTerrain = "flat" | "mountains"

export interface PeoplesProvinceSpec {
	kind: ProvinceKind
	terrain: PeoplesTerrain
}

export interface PeoplesLineParams {
	provinces: PeoplesProvinceSpec[]
	gapsAfter: number[]
}

export interface RepeatParams {
	count: number
	spec: PeoplesProvinceSpec
}

export interface AreaProvinceSpec {
	culture: number
	heritage: number
	contactYear: number
}

export interface AreaLineParams {
	provinces: AreaProvinceSpec[]
	gapsAfter: number[]
	seaRoutes: [number, number][]
}
