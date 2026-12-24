import { disposeGroup } from "@/ui/genesis/renderer/disposal"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import { TRADE_FLOW_OVERLAY } from "@/ui/genesis/renderer/trade-flow-overlay"
import { TRADE_FLOWS } from "@/ui/genesis/shared/trade-flows"
import type { TradeFlow } from "@/ui/genesis/shared/trade-flows/types"

export interface TradeFlowsControllerDeps {
	updateOverlayVisibility: () => void
	requestRender: () => void
}

export function createTradeFlowsController(
	ctx: GenesisContext,
	deps: TradeFlowsControllerDeps,
) {
	function clear() {
		disposeGroup(ctx.globeGroup, ctx.globeTradeFlows)
		disposeGroup(ctx.scene, ctx.mapTradeFlows)
		ctx.globeTradeFlows = null
		ctx.mapTradeFlows = null
		ctx.tradeFlowMaterials = []
	}

	function rebuild() {
		clear()
		const world = ctx.currentWorld
		const flows = ctx.tradeFlowsData
		if (!world || !flows || flows.length === 0) {
			deps.requestRender()
			return
		}
		const overlay = TRADE_FLOW_OVERLAY.build({
			lines: TRADE_FLOWS.layout({ flows, r_xyz: world.mesh.r_xyz }),
			canvasSize: [ctx.canvas.clientWidth || 1, ctx.canvas.clientHeight || 1],
			centerLongitudeDeg: ctx.currentMapCenterLongitudeDeg,
			projectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg,
			viewMode: ctx.currentViewMode,
		})
		ctx.globeTradeFlows = overlay.globe
		ctx.mapTradeFlows = overlay.map
		ctx.tradeFlowMaterials = overlay.materials
		ctx.globeGroup.add(overlay.globe)
		addMapSlideClones(overlay.map)
		if (ctx.mapMesh) overlay.map.position.copy(ctx.mapMesh.position)
		ctx.scene.add(overlay.map)
		deps.updateOverlayVisibility()
		deps.requestRender()
	}

	function setTradeFlows(flows: TradeFlow[] | null) {
		if (ctx.tradeFlowsData === flows) return
		ctx.tradeFlowsData = flows
		rebuild()
	}

	return { rebuild, setTradeFlows }
}
