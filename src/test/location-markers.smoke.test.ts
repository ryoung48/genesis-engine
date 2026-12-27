import * as THREE from "three"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { LOCATION_MARKERS } from "@/ui/genesis/renderer/location-markers"
import type { LocationMarkerGroup } from "@/ui/genesis/renderer/location-markers/types"
import { createSettlementFrustum } from "@/ui/genesis/renderer/nation-label-overlay/settlement-marker-collision"
import type {
	LocationIconKind,
	LocationReach,
	LocationSiteSet,
} from "@/ui/genesis/shared/location-display/types"

const DEGREE = Math.PI / 180

function siteSet(
	places: { lon: number; kind: LocationIconKind; reach: LocationReach }[],
): LocationSiteSet {
	return {
		r_xyz: Float32Array.from(
			places.flatMap(({ lon }) => [
				Math.cos(lon * DEGREE),
				Math.sin(lon * DEGREE),
				0,
			]),
		),
		elevation: new Float32Array(places.length),
		spacing: { province: 1 * DEGREE, location: 0.5 * DEGREE },
		sites: places.map(({ kind, reach }, index) => ({
			location: index,
			province: index,
			region: index,
			icon: { kind, walled: false, sacred: false, scale: 1 },
			reach,
			named: reach !== "location",
		})),
	}
}

const PLACES = siteSet([
	{ lon: 0, kind: "capital", reach: "world" },
	{ lon: 0.01, kind: "town", reach: "world" },
	{ lon: 2, kind: "castle_2", reach: "province" },
	{ lon: 3, kind: "village", reach: "location" },
])

function drawn({
	group,
	camera,
}: {
	group: LocationMarkerGroup
	camera: THREE.OrthographicCamera | THREE.PerspectiveCamera
}) {
	camera.updateProjectionMatrix()
	camera.updateMatrixWorld()
	const visibility = new Map<string, boolean>()
	LOCATION_MARKERS.cull({
		group,
		viewport: {
			camera,
			frustum: createSettlementFrustum(camera),
			width: 800,
			height: 400,
		},
		visibility,
		rises: new Map(),
		pixelRatio: 1,
	})
	return { count: group.children.length, visibility }
}

beforeEach(() => {
	vi.stubGlobal(
		"Path2D",
		class {
			readonly path: string
			constructor(path: string) {
				this.path = path
			}
		},
	)
	vi.stubGlobal("document", {
		createElement: () => {
			const canvas = { width: 0, height: 0, getContext: () => context }
			const context = {
				canvas,
				scale: vi.fn(),
				fill: vi.fn(),
				stroke: vi.fn(),
			}
			return canvas
		},
	})
})
afterEach(() => vi.unstubAllGlobals())

it("draws towns first and smaller sites as the map opens up, keeping the more important of two that overlap", () => {
	const group = LOCATION_MARKERS.map({
		set: PLACES,
		parchment: false,
		centerLongitudeDeg: 0,
		projectionLatitudeDeg: 0,
	})
	const camera = new THREE.OrthographicCamera(-2, 2, 1, -1, 0.1, 10)
	camera.position.z = 2
	const far = drawn({ group, camera })
	expect(far.count).toBe(1)
	expect(far.visibility.get("p0:0")).toBe(true)
	expect(far.visibility.get("p1:0")).toBe(false)
	expect(far.visibility.get("p2:0")).toBe(false)
	camera.zoom = 15
	expect(drawn({ group, camera }).count).toBe(2)
	camera.zoom = 28
	expect(drawn({ group, camera }).count).toBe(3)
	camera.position.x = 1
	expect(drawn({ group, camera }).count).toBe(0)
})

it("leaves out sites on the far side of the globe", () => {
	const group = LOCATION_MARKERS.globe({
		set: siteSet([
			{ lon: 0, kind: "town", reach: "world" },
			{ lon: 180, kind: "town", reach: "world" },
		]),
		parchment: false,
		elevationVisible: false,
	})
	const camera = new THREE.PerspectiveCamera(50, 2, 0.01, 10)
	camera.up.set(0, 0, 1)
	camera.position.set(3, 0, 0)
	camera.lookAt(0, 0, 0)
	expect(drawn({ group, camera }).count).toBe(1)
	expect(group.children[0].position.x).toBeGreaterThan(0)
})
