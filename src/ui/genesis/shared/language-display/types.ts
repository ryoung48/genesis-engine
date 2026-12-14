import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export type LanguageWorld = Pick<
	SerializedGenesisWorld,
	"heritages" | "languages"
>

export interface LanguageCultureParams {
	world: LanguageWorld | null
	culture: number
}
