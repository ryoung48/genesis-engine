import type { Vec3 } from "@/model/shared/math/vec3/types"
import type { GreatWall } from "@/ui/genesis/renderer/great-walls/route/types"
import type { Era } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras/types"
import type { Surveyor } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import type { Spot } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import type {
	Place,
	PlacedSprawl,
} from "@/ui/genesis/renderer/settlement-sprawl/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export type WorkState = "sound" | "fallen" | "rising"

export interface BuildWorksParams {
	wall: GreatWall
	scale: number
	style: SettlementStyle
	era: Era
	survey: Surveyor
	towns: readonly { at: Vec3; reach: number }[]
	place: (spot: Spot) => Place
}

export type Works = Pick<PlacedSprawl, "houses" | "ways"> & {
	footings: Spot[]
}
