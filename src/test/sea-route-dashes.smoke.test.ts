import * as THREE from "three"
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js"
import { expect, it } from "vitest"
import { TRANSPORT } from "@/model/society/infrastructure/transport"
import { syncRouteLines } from "@/ui/genesis/renderer/trade-route-overlay"
import { cameraPixel } from "@/ui/genesis/renderer/world-per-pixel"

const HEIGHT = 800
const map = (zoom: number) => {
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1)
	camera.zoom = zoom
	return camera
}
const globe = (distance: number) => {
	const camera = new THREE.PerspectiveCamera(45, 1, 0.001, 100)
	camera.position.set(0, 0, distance)
	return camera
}

/** Screen length of one dash and gap, and the line's width, as seen by a camera. */
function seaRoute(camera: THREE.OrthographicCamera | THREE.PerspectiveCamera) {
	const sea = new LineMaterial({ dashSize: 0.006, gapSize: 0.004 })
	sea.userData.routeKind = TRANSPORT.ROUTE_SEA
	sea.linewidth = 6
	syncRouteLines({
		materials: [sea],
		camera,
		height: HEIGHT,
		townsSpread: true,
	})
	const pixel = cameraPixel({ camera, height: HEIGHT })
	return { period: 0.01 / sea.dashScale / pixel, width: sea.linewidth }
}

it("keeps the dashes of sea routes short from far to near, on the map and the globe", () => {
	for (const camera of [map(5), map(30), map(110), globe(1.3), globe(1.04)]) {
		const { period } = seaRoute(camera)
		expect(period).toBeGreaterThan(8)
		expect(period).toBeLessThan(32)
	}
})

it("thins sea routes once towns show their houses", () => {
	expect(seaRoute(map(10)).width).toBe(6)
	expect(seaRoute(map(60)).width).toBeLessThan(3)
})
