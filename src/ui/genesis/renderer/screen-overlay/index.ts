import * as THREE from "three"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import type {
	ScreenOverlayFrame,
	ScreenPoint,
	ScreenProjectionParams,
} from "@/ui/genesis/renderer/screen-overlay/types"

function create(ctx: GenesisContext) {
	const canvas = document.createElement("canvas")
	canvas.style.cssText =
		"position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0"
	ctx.canvas.insertAdjacentElement("afterend", canvas)
	const context = canvas.getContext("2d")

	function begin(): ScreenOverlayFrame | null {
		if (!context) return null
		const width = ctx.canvas.clientWidth
		const height = ctx.canvas.clientHeight
		const ratio = window.devicePixelRatio || 1
		if (
			canvas.width !== Math.round(width * ratio) ||
			canvas.height !== Math.round(height * ratio)
		) {
			canvas.width = Math.round(width * ratio)
			canvas.height = Math.round(height * ratio)
		}
		context.setTransform(ratio, 0, 0, ratio, 0, 0)
		context.clearRect(0, 0, width, height)
		if (ctx.solarSystemActive || !width || !height) return null
		ctx.camera.updateMatrixWorld()
		ctx.mapCamera.updateMatrixWorld()
		// The globe holds thousands of towns, which the flat map has no use for.
		if (ctx.currentViewMode !== "map") ctx.globeGroup.updateMatrixWorld()
		const projection = createMapProjection(
			ctx.currentMapCenterLongitudeDeg,
			ctx.currentMapProjectionLatitudeDeg,
		)
		const map = ctx.currentViewMode === "map"
		const center = new THREE.Vector3().setFromMatrixPosition(
			ctx.globeGroup.matrixWorld,
		)
		const toCamera = new THREE.Vector3()

		function project({
			point,
			copy,
		}: ScreenProjectionParams): ScreenPoint | null {
			if (map) {
				const p = projection.projectCartesian(point.x, point.y, point.z)
				const coords = projection.projectRadians(p.lon, p.lat)
				point
					.set(
						coords[0] +
							copy * projection.repeatWidth +
							(ctx.mapMesh?.position.x ?? 0),
						coords[1] + (ctx.mapMesh?.position.y ?? 0),
						0,
					)
					.project(ctx.mapCamera)
			} else {
				point.applyMatrix4(ctx.globeGroup.matrixWorld)
				toCamera.copy(ctx.camera.position).sub(point)
				if (point.clone().sub(center).dot(toCamera) <= 0) return null
				point.project(ctx.camera)
			}
			return { x: ((point.x + 1) * width) / 2, y: ((1 - point.y) * height) / 2 }
		}

		return { context, width, height, map, project }
	}

	return { begin, dispose: () => canvas.remove() }
}

export const SCREEN_OVERLAY = { create }
