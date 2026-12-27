import * as THREE from "three"
import { expect, it } from "vitest"
import { TOWN_CLEARINGS } from "@/ui/genesis/renderer/town-clearings"

it("measures the distance to visible town drawings only", () => {
	const camera = new THREE.OrthographicCamera(-2, 2, 1, -1, 0.1, 10)
	camera.position.z = 5
	camera.updateMatrixWorld()
	const markers = new THREE.Group()
	const place = (x: number, userData: object) => {
		const marker = new THREE.Mesh()
		marker.position.x = x
		marker.userData = { baseRadius: 0.1, ...userData }
		markers.add(marker)
		return marker
	}
	place(0, { iconScale: 2.5 })
	place(1, { iconScale: 2.5 }).visible = false
	place(-1, {})
	markers.updateMatrixWorld()
	const clearings = TOWN_CLEARINGS.create()
	clearings.update({ groups: [markers, null], camera, width: 800, height: 400 })
	const { data, width, height } = clearings.uniforms.clearField.value.image
	const at = (x: number) =>
		Number(data?.[(height / 2) * width + Math.floor(((x + 2) / 4) * width)])
	expect(at(0)).toBe(0)
	expect(at(0.3)).toBeGreaterThan(0)
	expect(at(0.3)).toBeLessThan(255)
	expect(at(1)).toBe(255)
	expect(at(-1)).toBe(255)
	expect(clearings.uniforms.clearPixel.value).toBeCloseTo(2 / 400)
})
