import * as THREE from "three"
import type {
	CameraPixelParams,
	WorldPerPixelParams,
} from "@/ui/genesis/renderer/types"

/** World size of one pixel of a view this many pixels tall, at the near side of the globe or on the flat map. */
export function cameraPixel({ camera, height }: CameraPixelParams): number {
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

export function worldPerPixel({
	renderer,
	camera,
}: WorldPerPixelParams): number {
	const target = renderer.getRenderTarget()
	const height = target
		? target.height
		: renderer.domElement.height / renderer.getPixelRatio()
	return cameraPixel({ camera, height })
}
