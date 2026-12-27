import * as THREE from "three"
import { expect, it, vi } from "vitest"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { createSolarSystemController } from "@/ui/genesis/renderer/genesis-scene/solar-system-controller"

it("returns the camera to the globe when the solar system closes during a focus move", () => {
	const camera = new THREE.PerspectiveCamera()
	const globePosition = new THREE.Vector3(0, 0, 3)
	camera.position.set(0, 0, 20)
	const context = {
		solarSystemActive: true,
		solarSystemGroup: new THREE.Group(),
		globeGroup: new THREE.Group(),
		orbitGroup: new THREE.Group(),
		starPoints: new THREE.Group(),
		ambient: new THREE.Group(),
		sun: new THREE.Group(),
		mapControls: {},
		controls: { target: new THREE.Vector3(), update: vi.fn() },
		camera,
		savedCameraPosition: globePosition,
		savedControlsTarget: new THREE.Vector3(),
		solarSystemFocusTween: {
			t0: 0,
			duration: 0,
			camFrom: new THREE.Vector3(0, 0, 20),
			camTo: new THREE.Vector3(30, 0, 0),
			targetFrom: new THREE.Vector3(),
			targetTo: new THREE.Vector3(29, 0, 0),
		},
	} as unknown as GenesisContext
	const controller = createSolarSystemController(context, {
		requestRender: vi.fn(),
		syncAnimationState: vi.fn(),
		updateOverlayVisibility: vi.fn(),
	})

	controller.setSolarSystemActive(false)
	controller.stepSolarSystemFocusTween()

	expect(camera.position.toArray()).toEqual(globePosition.toArray())
})
