import * as THREE from "three"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { uiParchment } from "@/ui/components/tokens"
import { GREAT_WALL_ROUTE } from "@/ui/genesis/renderer/great-walls/route"
import type { GreatWall } from "@/ui/genesis/renderer/great-walls/route/types"
import type {
	AddGreatWallsParams,
	StyleOfWallParams,
} from "@/ui/genesis/renderer/great-walls/types"
import { GREAT_WALL_WORKS } from "@/ui/genesis/renderer/great-walls/works"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import { MAP_UNITS_PER_RADIAN } from "@/ui/genesis/renderer/map-projection"
import { ERA_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras"
import { SPRAWL_GROUND } from "@/ui/genesis/renderer/settlement-sprawl/ground"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import { SPRAWL_MARKS } from "@/ui/genesis/renderer/settlement-sprawl/marks"
import { SPRAWL_PLACE } from "@/ui/genesis/renderer/settlement-sprawl/place"
import type { SprawlClearing } from "@/ui/genesis/renderer/town-clearings/types"
import { worldPerPixel } from "@/ui/genesis/renderer/world-per-pixel"
import type { SettlementStyle } from "@/ui/genesis/shared/settlement-styles/types"

const style = uiParchment.sprawl
const LEAST_PX = 6
const MOST_DOUBLINGS = 5
const FROM_TECH_LEVEL = 1
const CLEAR = 1.2

function styleOfWall({ wall, realms, styles }: StyleOfWallParams) {
	const count = new Map<SettlementStyle, number>()
	realms.owner.forEach((realm, province) => {
		const look = styles[province]
		if (realm === wall.realm && look)
			count.set(look, (count.get(look) ?? 0) + 1)
	})
	const [most] = [...count].sort((a, b) => b[1] - a[1])
	return most?.[0] ?? "gabled"
}

function add({
	group,
	view,
	renderer,
	ground,
	realms,
	styles,
	techLevel,
}: AddGreatWallsParams): void {
	if (techLevel < FROM_TECH_LEVEL) return
	const globe = view.kind === "globe"
	const houseSize = style.house * (globe ? 1 : MAP_UNITS_PER_RADIAN)
	const object = new THREE.LOD()
	const clearings: SprawlClearing[] = []
	object.userData.sprawlClearings = clearings
	const levels: (
		| { holder: THREE.Group; material: THREE.ShaderMaterial }
		| undefined
	)[] = []
	let walls: GreatWall[] | undefined

	function raise(level: number) {
		const land = ground()
		const era = ERA_GLYPHS.of({ techLevel })
		const { place } = SPRAWL_PLACE.of({ view })
		const survey = SPRAWL_GROUND.surveyor(land)
		const towns = group.children
			.filter(({ userData }) => userData.sprawlRadius)
			.map((marker) => ({
				at:
					(marker.userData.unit as Vec3 | undefined) ??
					marker.position.clone().normalize().toArray(),
				reach:
					SPRAWL_LAYOUT.radius({
						population: marker.userData.settlementPop ?? 0,
					}) + style.house,
			}))
		const scale = 2 ** level
		const material = SPRAWL_MARKS.material({
			view,
			houseSize: houseSize * scale,
		})
		material.uniforms.appearPx.value = LEAST_PX / 4
		material.uniforms.outskirtsPx.value = LEAST_PX / 4
		const holder = new THREE.Group()
		for (const wall of walls!) {
			const works = GREAT_WALL_WORKS.build({
				wall,
				scale,
				era,
				survey,
				towns,
				place,
				style: styleOfWall({ wall, realms, styles }),
			})
			const mesh = SPRAWL_MARKS.mesh({
				sprawl: { ...works, barges: [], clearings: [] },
				view,
				houseSize: houseSize * scale,
				material,
			})
			if (!globe) addMapSlideClones(mesh)
			holder.add(mesh)
			if (level === 0)
				for (const spot of works.footings)
					clearings.push({
						at: new THREE.Vector3(...place(spot)),
						reach: CLEAR * style.house,
						outlying: false,
					})
		}
		return { holder, material }
	}

	object.update = (camera) => {
		const housePx = houseSize / worldPerPixel({ renderer, camera })
		walls ??= GREAT_WALL_ROUTE.plan({ world: ground().world, realms })
		if (!walls.length) return
		const level = Math.min(
			MOST_DOUBLINGS,
			Math.max(0, Math.ceil(Math.log2(LEAST_PX / housePx))),
		)
		let drawn = levels[level]
		if (!drawn) {
			drawn = raise(level)
			levels[level] = drawn
			object.add(drawn.holder)
			object.updateWorldMatrix(false, true)
		}
		for (const other of levels)
			if (other) other.holder.visible = other === drawn
		drawn.material.uniforms.housePx.value = housePx * 2 ** level
	}
	group.add(object)
}

export const GREAT_WALLS = { add }
