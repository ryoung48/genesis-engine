import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type HolySiteWorld = Pick<
	SerializedGenesisWorld,
	"holySites" | "religions" | "provinces" | "mesh"
>

export interface HolySiteOwner {
	religion: number
	eminent: boolean
}

export interface ProvinceHolySites {
	province: number
	owners: HolySiteOwner[]
	holySee: number[]
	seat: number[]
	temporal: number[]
}

export interface ProvinceEntriesParams {
	world: Pick<HolySiteWorld, "holySites"> | null
}

export interface HolySiteBadgesParams {
	world: HolySiteWorld | null
	getReligionName: (religion: number) => string
}

export interface HolySiteRowsParams extends ProvinceEntriesParams {
	province: number
	getReligionName: (religion: number) => string
}

export interface HolySiteRow {
	label: string
	value: string
}
