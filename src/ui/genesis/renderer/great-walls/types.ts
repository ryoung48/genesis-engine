import type * as THREE from "three"
import type { GreatWall } from "@/ui/genesis/renderer/great-walls/route/types"
import type { SprawlGround } from "@/ui/genesis/renderer/settlement-sprawl/ground/types"
import type { SprawlView } from "@/ui/genesis/renderer/settlement-sprawl/types"
import type { FrontierRealms } from "@/ui/genesis/shared/frontier-realms/types"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

export interface AddGreatWallsParams {
	group: THREE.Group
	view: SprawlView
	renderer: THREE.WebGLRenderer
	ground: () => SprawlGround
	realms: FrontierRealms
	styles: readonly SettlementStyle[]
	techLevel: number
}

export interface StyleOfWallParams
	extends Pick<AddGreatWallsParams, "realms" | "styles"> {
	wall: GreatWall
}
