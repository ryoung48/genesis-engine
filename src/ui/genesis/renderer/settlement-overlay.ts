import * as THREE from "three"
import { createMapProjection } from "@/ui/genesis/renderer/map-projection"
import { SETTLEMENT_ICONS } from "@/ui/genesis/renderer/settlement-icons"
import type {
	BuildGlobeRealSettlementsParams,
	BuildMapRealSettlementsParams,
} from "@/ui/genesis/renderer/types"

export function settlementId(p: number): string {
	return `p${p}`
}

export function ghslSettlementId(i: number): string {
	return `g${i}`
}

export const SETTLEMENT_LIFT = 0.005
export const MAP_Z_LIFT = 0.005

// Fixed marker footprint. Capitals get a fixed bump over ordinary settlements
// (see CAPITAL_SCALE_MULTIPLIER) so they stand out a little on top of their
// distinct ring+dot pattern.
const GLOBE_MARKER_SCALE = 0.003
const MAP_MARKER_RADIUS = 0.001
export const CAPITAL_SCALE_MULTIPLIER = 1.35

function textureFor(isCapital: boolean): THREE.CanvasTexture {
	return SETTLEMENT_ICONS.texture({
		icon: {
			kind: isCapital ? "capital" : "town",
			walled: false,
			sacred: false,
			style: "gabled",
		},
		parchment: false,
	})
}

export function globeScaleForPop(): number {
	return GLOBE_MARKER_SCALE
}

export function mapRadiusForPop(): number {
	return MAP_MARKER_RADIUS
}

// ── Real (EU4-import) settlements: positioned by raw lon/lat, not the
// procedural mesh's province regions -- see eu4-nation-border-overlay.ts for
// the same lon/lat-direct convention used for border vectors. Capital
// styling uses capitalProvinceIds supplied for the selected history frame
// (raw EU4 ids, not compact indices, since these settlements are matched to
// provinces by raw id). Reuses the same fixed-pattern textures as the
// procedural overlay for a consistent look. ────────────────────────────────

export function lonLatToUnitXyz(
	lonDeg: number,
	latDeg: number,
): [number, number, number] {
	const lon = (lonDeg * Math.PI) / 180
	const lat = (latDeg * Math.PI) / 180
	const cosLat = Math.cos(lat)
	return [Math.cos(lon) * cosLat, Math.sin(lon) * cosLat, Math.sin(lat)]
}

export function buildGlobeRealSettlements({
	lats,
	lons,
	populations,
	provinceIds,
	capitalProvinceIds,
	indices,
}: BuildGlobeRealSettlementsParams): THREE.Group {
	const group = new THREE.Group()

	for (const i of indices) {
		const pop = populations[i]

		const isCapital = capitalProvinceIds.has(provinceIds[i])
		const [nx, ny, nz] = lonLatToUnitXyz(lons[i], lats[i])
		const radius = 1 + SETTLEMENT_LIFT

		const spriteMat = new THREE.SpriteMaterial({
			map: textureFor(isCapital),
			depthWrite: false,
			transparent: true,
		})
		const sprite = new THREE.Sprite(spriteMat)
		sprite.position.set(nx * radius, ny * radius, nz * radius)
		sprite.scale.setScalar(
			GLOBE_MARKER_SCALE * (isCapital ? CAPITAL_SCALE_MULTIPLIER : 1),
		)
		sprite.renderOrder = 998
		sprite.userData = {
			settlement: i,
			isCapital,
			settlementPop: pop,
			settlementId: ghslSettlementId(i),
		}
		group.add(sprite)
	}

	return group
}

export function buildMapRealSettlements({
	lats,
	lons,
	populations,
	provinceIds,
	capitalProvinceIds,
	indices,
	centerLongitudeDeg,
	projectionLatitudeDeg,
}: BuildMapRealSettlementsParams): THREE.Group {
	const group = new THREE.Group()
	const projection = createMapProjection(
		centerLongitudeDeg,
		projectionLatitudeDeg,
	)
	// Flat wrap-offset siblings, not addMapSlideClones: that helper clones the
	// whole group as one child, and collision culling needs to see each dot.
	const wrapOffsets = [-projection.repeatWidth, 0, projection.repeatWidth]

	for (const i of indices) {
		const pop = populations[i]

		const isCapital = capitalProvinceIds.has(provinceIds[i])
		const [x, y, z] = projection.projectDegrees(lons[i], lats[i], MAP_Z_LIFT)
		const radius =
			MAP_MARKER_RADIUS * (isCapital ? CAPITAL_SCALE_MULTIPLIER : 1)

		for (const wrapOffset of wrapOffsets) {
			const circleGeo = new THREE.CircleGeometry(radius, 16)
			const mat = new THREE.MeshBasicMaterial({
				map: textureFor(isCapital),
				depthWrite: false,
				transparent: true,
				side: THREE.DoubleSide,
			})
			const circle = new THREE.Mesh(circleGeo, mat)
			circle.position.set(x + wrapOffset, y, z)
			circle.renderOrder = 998
			circle.userData = {
				settlement: i,
				isCapital,
				settlementPop: pop,
				settlementId: ghslSettlementId(i),
				settlementWrapOffset: wrapOffset,
				baseRadius: radius,
			}
			group.add(circle)
		}
	}

	return group
}
