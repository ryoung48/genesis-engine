import * as THREE from "three"
import type { WorldPerPixelParams } from "@/ui/genesis/renderer/types"

/** World size of one screen pixel, at the near side of the globe or on the flat map. */
export function worldPerPixel({
	renderer,
	camera,
}: WorldPerPixelParams): number {
	const target = renderer.getRenderTarget()
	const height = target
		? target.height
		: renderer.domElement.height / renderer.getPixelRatio()
	if (camera instanceof THREE.OrthographicCamera)
		return (camera.top - camera.bottom) / camera.zoom / height
	if (camera instanceof THREE.PerspectiveCamera)
		return (
			(2 *
				Math.max(camera.position.length() - 1, camera.near) *
				Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) /
			height
		)
	return 0
}
