import * as THREE from "three"
import { Text } from "troika-three-text"
import { expect, it, vi } from "vitest"
import { updateGlobeLabelOrientations } from "@/ui/genesis/renderer/nation-label-overlay/orientation"
import {
	acquireLeaderlessLabel,
	createLabelPool,
	prepareLabelGroup,
} from "@/ui/genesis/renderer/nation-label-overlay/pool"
import {
	activateSettlementLabels,
	settlementLabelsInView,
	syncSettlementLabelsForExport,
} from "@/ui/genesis/renderer/nation-label-overlay/settlement-labels"
import {
	applySettlementLabelCulling,
	applySettlementMarkerCollisionCulling,
	createSettlementFrustum,
} from "@/ui/genesis/renderer/nation-label-overlay/settlement-marker-collision"

it("keeps partially visible circles, skips off-screen collisions and separates map wraps", () => {
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
	camera.position.z = 2
	camera.zoom = 4
	camera.updateProjectionMatrix()
	const frustum = createSettlementFrustum(camera)
	const viewport = { camera, frustum, width: 400, height: 400 }
	const markers = new THREE.Group()
	const labels = new THREE.Group()
	const geometry = new THREE.CircleGeometry(1)
	const material = new THREE.MeshBasicMaterial()
	for (const [x, wrap, id] of [
		[0, 0, "town"],
		[4, 4, "town"],
		[0, 0, "capital"],
		[0.2502, 0, "edge"],
	] as const) {
		const marker = new THREE.Mesh(geometry, material)
		marker.position.x = x
		marker.userData = {
			settlementId: id,
			settlementWrapOffset: wrap,
			isCapital: id === "capital",
		}
		markers.add(marker)
		const label = new THREE.Object3D()
		label.userData = { settlementId: id, settlementWrapOffset: wrap }
		labels.add(label)
	}
	const visibility = new Map<string, boolean>()
	applySettlementMarkerCollisionCulling({
		group: markers,
		viewport,
		visibility,
		rises: new Map(),
	})
	applySettlementLabelCulling({
		group: labels,
		isGlobe: false,
		pixel: 1,
		visibility,
		rises: new Map(),
	})
	expect([...visibility.keys()]).toEqual(["capital:0", "town:0", "edge:0"])
	expect(labels.children.map((label) => label.visible)).toEqual([
		false,
		true,
		true,
		true,
	])
	expect(frustum.intersectsObject(markers.children[1])).toBe(false)
	expect(frustum.intersectsObject(markers.children[3])).toBe(true)
	camera.position.x = 4
	applySettlementMarkerCollisionCulling({
		group: markers,
		viewport: { ...viewport, frustum: createSettlementFrustum(camera) },
		visibility: new Map(),
		rises: new Map(),
	})
	expect(markers.children[1].visible).toBe(true)
})

it("activates only labels within the current view and prepares labels in the export view", async () => {
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
	camera.position.z = 2
	camera.zoom = 4
	camera.updateProjectionMatrix()
	const labels = new THREE.Group()
	const inView = new Text()
	inView.fontSize = 0.01
	inView.userData.settlementName = "Visible"
	const outsideView = new Text()
	outsideView.position.x = 0.8
	outsideView.fontSize = 0.01
	outsideView.userData.settlementName = "Outside"
	const activated = vi
		.spyOn(inView, "sync")
		.mockImplementation((onSync) => onSync?.())
	const exported = vi
		.spyOn(outsideView, "sync")
		.mockImplementation((onSync) => onSync?.())
	labels.add(inView, outsideView)
	const visibleLabels = settlementLabelsInView({
		group: labels,
		frustum: createSettlementFrustum(camera),
	})
	expect(visibleLabels).toEqual([inView])
	expect(activateSettlementLabels(visibleLabels)).toBe(false)
	expect(activated).toHaveBeenCalledOnce()
	expect(exported).not.toHaveBeenCalled()
	camera.zoom = 1
	camera.updateProjectionMatrix()
	await syncSettlementLabelsForExport(
		settlementLabelsInView({
			group: labels,
			frustum: createSettlementFrustum(camera),
		}),
	)
	expect(exported).toHaveBeenCalledOnce()
})

it("filters globe sprites against the perspective camera after it moves", () => {
	const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 10)
	camera.position.z = 1.3
	const markers = new THREE.Group()
	const material = new THREE.SpriteMaterial()
	for (const x of [0, 0.3]) {
		const marker = new THREE.Sprite(material)
		marker.position.set(x, 0, 1)
		marker.userData.settlementId = `town${x}`
		markers.add(marker)
	}
	const cull = () => {
		const visibility = new Map<string, boolean>()
		applySettlementMarkerCollisionCulling({
			group: markers,
			viewport: {
				camera,
				frustum: createSettlementFrustum(camera),
				width: 400,
				height: 400,
			},
			visibility,
			rises: new Map(),
		})
		return [...visibility.keys()]
	}
	expect(cull()).toEqual(["town0:0"])
	camera.position.x = 0.3
	expect(cull()).toEqual(["town0.3:0"])
})

it("keeps towns apart by their distance up the view as well as across it", () => {
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
	camera.position.z = 2
	const markers = new THREE.Group()
	for (const y of [0, 0.5, 0.52]) {
		const marker = new THREE.Mesh(new THREE.CircleGeometry(1))
		marker.position.y = y
		marker.userData = { settlementId: `town${y}`, settlementPop: 1 - y }
		markers.add(marker)
	}
	const visibility = new Map<string, boolean>()
	applySettlementMarkerCollisionCulling({
		group: markers,
		viewport: {
			camera,
			frustum: createSettlementFrustum(camera),
			width: 400,
			height: 400,
		},
		visibility,
		rises: new Map(),
	})
	expect([...visibility.values()]).toEqual([true, true, false])
})

it("keeps a name above a tall marker without drifting, and starts over when the name is placed again", () => {
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10)
	camera.position.z = 2
	const markers = new THREE.Group()
	const marker = new THREE.Mesh(new THREE.CircleGeometry(1))
	marker.userData = { settlementId: "castle", iconScale: 3 }
	markers.add(marker)
	const labels = new THREE.Group()
	const label = new THREE.Object3D()
	label.userData.settlementId = "castle"
	labels.add(label)
	const riseAt = (zoom: number) => {
		camera.zoom = zoom
		camera.updateProjectionMatrix()
		const visibility = new Map<string, boolean>()
		const rises = new Map<string, { across: number; up: number }>()
		applySettlementMarkerCollisionCulling({
			group: markers,
			viewport: {
				camera,
				frustum: createSettlementFrustum(camera),
				width: 400,
				height: 400,
			},
			visibility,
			rises,
		})
		applySettlementLabelCulling({
			group: labels,
			isGlobe: false,
			pixel: 1,
			visibility,
			rises,
		})
		return label.position.y
	}
	const far = riseAt(1)
	expect(far).toBeGreaterThan(0)
	expect(riseAt(1)).toBeCloseTo(far)
	expect(riseAt(4)).toBeCloseTo(far / 2)
	label.position.y = 0.5
	expect(riseAt(1)).toBeCloseTo(0.5 + far)
	marker.userData.iconScale = 1
	expect(riseAt(1)).toBeCloseTo(0.5)
})

it("requests a render once a pooled label's text is ready", () => {
	const requestRender = vi.fn()
	const label = acquireLeaderlessLabel(createLabelPool(requestRender), 0)
	expect(requestRender).not.toHaveBeenCalled()
	label.dispatchEvent({ type: "synccomplete" })
	expect(requestRender).toHaveBeenCalledOnce()
})

it("turns names added to a reused globe group towards a camera that has not moved", () => {
	const camera = new THREE.PerspectiveCamera()
	camera.position.z = 3
	const globe = new THREE.Group()
	globe.rotation.x = 0.4
	const group = new THREE.Group()
	globe.add(group)
	globe.updateMatrixWorld()
	updateGlobeLabelOrientations(group, camera)
	prepareLabelGroup(group)
	const label = new THREE.Object3D()
	group.add(label)
	updateGlobeLabelOrientations(group, camera)
	expect(
		label.getWorldQuaternion(new THREE.Quaternion()).angleTo(camera.quaternion),
	).toBeLessThan(1e-6)
})
