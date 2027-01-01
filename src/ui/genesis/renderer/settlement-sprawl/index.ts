import * as THREE from "three"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { uiParchment, uiTerrainIcons } from "@/ui/components/tokens"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import {
	createMapProjection,
	MAP_UNITS_PER_RADIAN,
} from "@/ui/genesis/renderer/map-projection"
import { SPRAWL_GROUND } from "@/ui/genesis/renderer/settlement-sprawl/ground"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import type { Spot } from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { SPRAWL_MARKS } from "@/ui/genesis/renderer/settlement-sprawl/marks"
import type {
	AddSprawlParams,
	CrowdedParams,
	KnownLayouts,
	PlacedSprawl,
	SprawlGeometryParams,
	TakenGround,
} from "@/ui/genesis/renderer/settlement-sprawl/types"
import { TERRAIN_ELEVATION_SCALE } from "@/ui/genesis/renderer/terrain-geometry"
import { worldPerPixel } from "@/ui/genesis/renderer/world-per-pixel"

const style = uiParchment.sprawl
/** The flat map draws ground wider toward its poles; towns there stop widening at this much. */
const MOST_STRETCH = 4
/** Ground that trees leave clear around each outlying house, in house widths. */
const OUTLIER_REACH = 1.5

/** Towns already laid out on the current land, so that a new moment of history costs little. */
const layouts = new WeakMap<Uint8Array, KnownLayouts>()

/** Whether a place is too near a town that is already there. */
function crowded({ taken, at, reach }: CrowdedParams): boolean {
	return taken.some(
		({ heart, reach: theirs }) =>
			Math.hypot(
				heart.at[0] - at[0],
				heart.at[1] - at[1],
				heart.at[2] - at[2],
			) <
			theirs + reach,
	)
}

function placed({ group, view, ground }: SprawlGeometryParams): PlacedSprawl {
	const land = ground.world.isLand
	const known: KnownLayouts = layouts.get(land) ?? new Map()
	layouts.set(land, known)
	const survey = SPRAWL_GROUND.surveyor(ground)
	const projection =
		view.kind === "map"
			? createMapProjection(view.centerLongitudeDeg, view.projectionLatitudeDeg)
			: null
	const pole = new THREE.Vector3(0, 0, 1)
	if (projection) pole.applyMatrix3(projection.worldRotation())
	const result: PlacedSprawl = { houses: [], ways: [] }
	// The largest towns first: a neighbour whose ring would cross theirs goes without one.
	const markers = group.children
		.filter(
			({ userData }) => userData.sprawlRadius && !userData.settlementWrapOffset,
		)
		.sort(
			(a, b) =>
				(b.userData.settlementPop ?? 0) - (a.userData.settlementPop ?? 0),
		)
	const taken: TakenGround[] = []
	for (const marker of markers) {
		const { userData } = marker
		const at: Vec3 =
			userData.unit ?? marker.position.clone().normalize().toArray()
		const lat = projection ? projection.projectCartesian(...at).lat : 0
		const town = {
			at,
			pole: pole.toArray(),
			stretch: 1 / Math.max(1 / MOST_STRETCH, Math.cos(lat)),
			population: userData.settlementPop ?? 0,
			isCapital: Boolean(userData.isCapital),
			walled: Boolean(userData.walled),
			seed: userData.province ?? userData.settlement,
		}
		const lay = (walled: boolean) => {
			const key = [
				...at,
				...town.pole,
				town.stretch,
				town.seed,
				town.isCapital,
				walled,
				town.population,
				ground.rivers ? 1 : 0,
			].join()
			const laid =
				known.get(key) ??
				SPRAWL_LAYOUT.layout({
					town: { ...town, walled },
					ground: survey({ at, reach: SPRAWL_LAYOUT.farthest(town) }),
				})
			known.set(key, laid)
			return laid
		}
		const near = taken.filter((other) =>
			crowded({ taken: [other], at, reach: SPRAWL_LAYOUT.farthest(town) }),
		)
		let laid = lay(town.walled)
		if (
			town.walled &&
			crowded({ taken: near, at: laid.heart.at, reach: laid.reach })
		)
			laid = lay(false)
		const place = ({ at, elevation }: Spot) => {
			if (projection) {
				const { lon, lat } = projection.projectCartesian(...at)
				return projection.projectRadians(lon, lat, marker.position.z)
			}
			const relief =
				view.kind === "globe" && view.raised
					? Math.max(0, elevation) * TERRAIN_ELEVATION_SCALE
					: 0
			const radius = 1 + relief + uiTerrainIcons.globeLift
			return [at[0] * radius, at[1] * radius, at[2] * radius] as const
		}
		const clear = ({ at }: Spot) => !crowded({ taken: near, at, reach: 0 })
		for (const house of laid.houses)
			if (clear(house)) result.houses.push({ ...house, position: place(house) })
		for (const way of laid.ways)
			if (clear(way.from) && clear(way.to))
				result.ways.push({ ...way, from: place(way.from), to: place(way.to) })
		taken.push(laid)
		userData.sprawlRise = laid.rise
		userData.sprawlClearings = [
			{ at: new THREE.Vector3(...place(laid.heart)), reach: laid.reach },
			...laid.outliers.map((spot) => ({
				at: new THREE.Vector3(...place(spot)),
				reach: OUTLIER_REACH * style.house,
			})),
		]
	}
	return result
}

/** Spreads houses around the towns of a settlement group, once the view is close enough to see them. */
function add({ group, view, renderer, ground }: AddSprawlParams): void {
	const globe = view.kind === "globe"
	const houseSize = style.house * (globe ? 1 : MAP_UNITS_PER_RADIAN)
	const object = new THREE.LOD()
	let mesh: ReturnType<typeof SPRAWL_MARKS.mesh> | undefined
	object.update = (camera) => {
		const housePx = houseSize / worldPerPixel({ renderer, camera })
		if (mesh) {
			mesh.visible = housePx > style.appearPx
			mesh.material.uniforms.housePx.value = housePx
		}
		if (mesh || housePx <= style.appearPx) return
		const sprawl = placed({ group, view, ground: ground() })
		mesh = SPRAWL_MARKS.mesh({ sprawl, view, houseSize })
		mesh.material.uniforms.housePx.value = housePx
		if (!globe) addMapSlideClones(mesh)
		object.add(mesh)
		object.updateWorldMatrix(false, true)
	}
	group.add(object)
}

export const SETTLEMENT_SPRAWL = { add }
