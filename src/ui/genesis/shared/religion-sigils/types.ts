import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface ReligionSigilFamilyParams {
	world: SerializedGenesisWorld | null
	religionId: number
	religionKey: string
	earthFamilies: ReadonlyMap<string, string> | null
}
