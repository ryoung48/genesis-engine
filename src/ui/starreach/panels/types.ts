import type { PanelCell, PanelId, PanelSection } from "@/model/starreach/panels/types"
import type { StarreachRequest } from "@/model/starreach/worker-protocol/types"
import type { ExplainSource, Replies } from "@/ui/starreach/types"

export type PanelTableProps = { section: PanelSection; source: ExplainSource }
export type ValueProps = { cell: PanelCell; source: ExplainSource }

export type PanelQuery = {
	panel: PanelId | null
	empire: number
	subject: number
	monthKey: number
	send: (request: StarreachRequest) => void
	replies: Replies
}
