import * as THREE from "three"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import { TECH_LEVEL } from "@/model/society/tech-level"
import type { SerializedNetwork } from "@/model/worker-protocol/types"
import { uiParchment } from "@/ui/components/tokens"
import { disposeGroup } from "@/ui/genesis/renderer/disposal"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import { MERCHANT_SHIPS } from "@/ui/genesis/renderer/merchant-ships"
import { PORT_ROUTES } from "@/ui/genesis/renderer/port-routes"
import {
	buildTradeRouteLines,
	computeTradeRoutePositions,
} from "@/ui/genesis/renderer/trade-route-overlay"
import type { TradeRoutePositions } from "@/ui/genesis/renderer/types"

const PARCHMENT_COLORS: Record<number, string> = {
	[TRANSPORT.ROUTE_LAND_MAJOR]: uiParchment.road,
	[TRANSPORT.ROUTE_LAND_MINOR]: uiParchment.track,
	[TRANSPORT.ROUTE_SEA]: uiParchment.seaRoute,
}

export interface InfrastructureControllerDeps {
	requestRender: () => void
	updateOverlayVisibility: () => void
}

/** Owns the trade-route/transport-network overlay -- named "infrastructure"
 * after its public setInfrastructure/setInfrastructureVisible GenesisScene
 * methods. Route geometry is computed in a worker; a newer rebuild discards
 * the result of an older one still in flight. See
 * plans/genesis-scene-controller-split.md. */
export function createInfrastructureController(
	ctx: GenesisContext,
	deps: InfrastructureControllerDeps,
) {
	let latestRebuild = 0
	let drawn: TradeRoutePositions | null = null
	let ships: THREE.LOD[] = []

	function clear() {
		drawn = null
		ships = []
		disposeGroup(ctx.globeGroup, ctx.globeInfrastructure)
		disposeGroup(ctx.scene, ctx.mapInfrastructure)
		ctx.globeInfrastructure = null
		ctx.mapInfrastructure = null
		ctx.globeInfrastructureMaterials = []
		ctx.mapInfrastructureMaterials = []
		ctx.infrastructureMaterials = []
	}

	function clearShips() {
		for (const object of ships) {
			object.removeFromParent()
			object.traverse((child) => {
				if (!(child instanceof THREE.Mesh)) return
				child.geometry.dispose()
				child.material.dispose()
			})
		}
		ships = []
	}

	/** Sends merchant ships out on the sea routes of the parchment map. */
	function rebuildShips() {
		clearShips()
		const {
			currentWorld: world,
			globeInfrastructure,
			mapInfrastructure,
			settlementStyles: styles,
		} = ctx
		if (!world || !drawn || !globeInfrastructure || !mapInfrastructure) return
		if (!ctx.parchmentVisible || !styles.length) return
		const shared = {
			world,
			styles,
			renderer: ctx.renderer,
			clearings: ctx.townClearings.uniforms,
			techLevel: TECH_LEVEL.leaderOrDefault({
				target: world.params?.targetTechLevel,
			}),
		}
		const globe = MERCHANT_SHIPS.create({
			...shared,
			view: { kind: "globe", raised: ctx.elevationVisible },
			lanes: drawn.globe[TRANSPORT.ROUTE_SEA],
		})
		const map = MERCHANT_SHIPS.create({
			...shared,
			view: {
				kind: "map",
				centerLongitudeDeg: ctx.currentMapCenterLongitudeDeg,
				projectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg,
			},
			lanes: drawn.map[TRANSPORT.ROUTE_SEA],
		})
		ships = [globe, map]
		globeInfrastructure.add(globe)
		mapInfrastructure.add(map)
		deps.requestRender()
	}

	async function rebuild() {
		const rebuildId = ++latestRebuild
		clear()
		const world = ctx.currentWorld
		const network = ctx.infrastructureData
		if (
			!world?.provinces ||
			!network ||
			network.fromRegion.length === 0 ||
			!ctx.infrastructureVisible
		) {
			deps.requestRender()
			return
		}
		const positions = await computeTradeRoutePositions({
			...PORT_ROUTES.connect({ world, network }),
			elevationVisible: ctx.elevationVisible,
			centerLongitudeDeg: ctx.currentMapCenterLongitudeDeg,
			projectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg,
		})
		if (rebuildId !== latestRebuild) return
		const resolution = {
			width: ctx.canvas.clientWidth || 1,
			height: ctx.canvas.clientHeight || 1,
		}
		const globeBuild = buildTradeRouteLines(positions.globe, resolution)
		const mapBuild = buildTradeRouteLines(positions.map, resolution)
		ctx.globeInfrastructure = globeBuild.group
		ctx.mapInfrastructure = mapBuild.group
		ctx.globeInfrastructureMaterials = globeBuild.materials
		ctx.mapInfrastructureMaterials = mapBuild.materials
		ctx.infrastructureMaterials = [
			...globeBuild.materials,
			...mapBuild.materials,
		]
		if (ctx.parchmentVisible) {
			for (const material of ctx.infrastructureMaterials)
				material.color.set(PARCHMENT_COLORS[material.userData.routeKind])
			// Sea lanes end under the houses of a port.
			for (const { children } of [globeBuild.group, mapBuild.group])
				for (const line of children)
					line.renderOrder = uiParchment.sprawl.renderOrder - 1
		}
		ctx.globeGroup.add(ctx.globeInfrastructure)
		addMapSlideClones(ctx.mapInfrastructure)
		if (ctx.mapMesh) ctx.mapInfrastructure.position.copy(ctx.mapMesh.position)
		ctx.scene.add(ctx.mapInfrastructure)
		drawn = positions
		rebuildShips()
		deps.updateOverlayVisibility()
	}

	function setInfrastructure(edges: SerializedNetwork | null) {
		if (ctx.infrastructureData === edges) return
		ctx.infrastructureData = edges
		void rebuild()
	}

	function setInfrastructureVisible(visible: boolean) {
		if (ctx.infrastructureVisible === visible) return
		ctx.infrastructureVisible = visible
		void rebuild()
	}

	return {
		rebuild: () => {
			void rebuild()
		},
		rebuildShips,
		setInfrastructure,
		setInfrastructureVisible,
	}
}
