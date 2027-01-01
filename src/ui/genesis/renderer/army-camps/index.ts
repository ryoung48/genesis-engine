import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"
import type {
	CampParams,
	CampPiece,
	CampSite,
	CampTown,
	DryParams,
	LayoutParams,
	PitchParams,
	SiegeLayoutParams,
	StockadeParams,
	TownAtParams,
} from "@/ui/genesis/renderer/army-camps/types"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import {
	createMapProjection,
	MAP_UNITS_PER_RADIAN,
} from "@/ui/genesis/renderer/map-projection"
import { FRAME } from "@/ui/genesis/renderer/settlement-sprawl/frame"
import { ERA_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras"
import { SPRAWL_GROUND } from "@/ui/genesis/renderer/settlement-sprawl/ground"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import type { TownPoint } from "@/ui/genesis/renderer/settlement-sprawl/layout/plane/types"
import { SPRAWL_MARKS } from "@/ui/genesis/renderer/settlement-sprawl/marks"
import { SPRAWL_PLACE } from "@/ui/genesis/renderer/settlement-sprawl/place"
import type { PlacedSprawl } from "@/ui/genesis/renderer/settlement-sprawl/types"
import type { SprawlClearing } from "@/ui/genesis/renderer/town-clearings/types"
import { worldPerPixel } from "@/ui/genesis/renderer/world-per-pixel"

const style = uiParchment.sprawl
const NAME = "army-camps"
const SEED = 47
/** Farthest that a town can lie from an army and still be the one it waits at, in radians. */
const NEAREST_TOWN = 0.02
/** As on the map itself, how much wider than it is the view may draw the ground. */
const MOST_STRETCH = 4
/** Open ground between a town and a camp beside it, in house widths. */
const VERGE = 1
const SIEGE_VERGE = 3
/** How far the outskirts of a town reach, against its heart. */
const OUTSKIRTS = 1.9
const BEARINGS = 12

/** Tents to a camp, more for a larger army but not in proportion. */
function tentsFor(soldiers: number): number {
	return Math.max(
		3,
		Math.min(16, Math.round(4 * Math.log10(Math.max(1, soldiers) / 100)) + 3),
	)
}

/** A camp at rest: the commander in the middle, tents and fires around. */
function restingCamp({ soldiers, ranked }: LayoutParams): CampPiece[] {
	const tents = tentsFor(soldiers)
	const pieces: CampPiece[] = [
		{ kind: "pavilion", spot: [0, 0], size: 1.7 },
		{ kind: "standard", spot: [1.2, -0.2], size: 1.7 },
		{ kind: "standard", spot: [-1.2, 0.2], size: 1.4 },
		{ kind: "arms", spot: [0.2, -0.9], size: 0.8 },
		{ kind: "campfire", spot: [-1.2, -0.5], size: 0.6 },
	]
	if (ranked) {
		const across = Math.ceil(Math.sqrt(2 * tents))
		for (let i = 0; i < tents; i++)
			pieces.push({
				kind: "tent",
				spot: [
					1.05 * ((i % across) - (across - 1) / 2),
					-1.5 - 0.9 * Math.floor(i / across),
				],
				size: 0.95,
			})
		return pieces
	}
	const ring = 1.6 + 0.11 * tents
	for (let i = 0; i < tents; i++) {
		const angle = Math.PI / 2 + (2 * Math.PI * (i + 0.5)) / tents
		pieces.push({
			kind: "tent",
			spot: [ring * Math.cos(angle), 0.75 * ring * Math.sin(angle)],
			size: 1,
		})
	}
	if (tents > 7) pieces.push({ kind: "campfire", spot: [0.4, -1.1], size: 0.6 })
	return pieces
}

/** One of the small camps that ring a besieged town. */
function siegeCamp({ index }: SiegeLayoutParams): CampPiece[] {
	const commander: CampPiece[] = [
		{ kind: "pavilion", spot: [0, 0.3], size: 1.5 },
		{ kind: "standard", spot: [1.2, 0.2], size: 1.6 },
	]
	const captain: CampPiece[] = [
		{ kind: "tent", spot: [0, 0.4], size: 1 },
		{ kind: "standard", spot: [0.9, 0.5], size: 1.3 },
	]
	return [
		...(index ? captain : commander),
		{ kind: "tent", spot: [-1.1, -0.1], size: 0.95 },
		{ kind: "tent", spot: [1, -0.6], size: 0.95 },
		{ kind: "campfire", spot: [-0.1, -0.7], size: 0.55 },
		{ kind: "arms", spot: [0.1, -1.1], size: 0.75 },
	]
}

function radiusOf(pieces: readonly CampPiece[]): number {
	return Math.max(...pieces.map(({ spot }) => Math.hypot(...spot))) + 0.6
}

/** Points round a resting camp, open at the front where its gate is. */
function palisade(radius: number): TownPoint[] {
	const posts = Math.max(8, Math.round(3.5 * radius))
	return Array.from({ length: posts - 1 }, (_, i) => {
		const angle = 1.5 * Math.PI + (2 * Math.PI * (i + 1)) / posts
		return [radius * Math.cos(angle), 0.75 * radius * Math.sin(angle)]
	})
}

/** Runs sharpened stakes from point to point, leaving out what would stand in water. */
function stockade({
	line,
	at,
	pole,
	stretch,
	ground,
	sprawl,
	place,
}: StockadeParams): void {
	const { pointAt } = FRAME.at({ at, pole, stretch })
	const spots = line.map((point) => {
		const spot = pointAt(point)
		return { at: spot, elevation: ground.heightAt(spot) }
	})
	for (let i = 1; i < spots.length; i++) {
		const [from, to] = [spots[i - 1], spots[i]]
		if (from.elevation === null || to.elevation === null) continue
		sprawl.ways.push({
			kind: "wall",
			from: place({ at: from.at, elevation: from.elevation }),
			to: place({ at: to.at, elevation: to.elevation }),
			outlying: false,
			start: 0,
			craft: "logs",
		})
	}
}

/** How many of a camp's drawings would stand on dry land. */
function dryPieces({
	pieces,
	middle,
	at,
	pole,
	stretch,
	ground,
}: DryParams): CampPiece[] {
	const { pointAt } = FRAME.at({ at, pole, stretch })
	return pieces.filter(
		({ spot }) =>
			ground.heightAt(pointAt([middle[0] + spot[0], middle[1] + spot[1]])) !==
			null,
	)
}

function draw(params: CampParams): void {
	const {
		middle,
		at,
		pole,
		stretch,
		ground,
		sprawl,
		place,
		style: look,
	} = params
	const { pointAt } = FRAME.at({ at, pole, stretch })
	for (const { kind, spot, size } of dryPieces(params)) {
		const point = pointAt([middle[0] + spot[0], middle[1] + spot[1]])
		const spotted = { at: point, elevation: ground.heightAt(point) ?? 0 }
		sprawl.houses.push({
			...spotted,
			position: place(spotted),
			kind,
			size,
			outlying: false,
			style: look,
			era: "traditional",
		})
	}
}

function townsOf(group: THREE.Group): CampTown[] {
	return group.children
		.filter(
			({ userData }) => userData.sprawlRadius && !userData.settlementWrapOffset,
		)
		.map(({ userData, position }) => ({
			province: userData.province,
			at: userData.unit ?? position.clone().normalize().toArray(),
			reach:
				SPRAWL_LAYOUT.radius({ population: userData.settlementPop ?? 0 }) /
				style.house,
		}))
}

function townAt({ army, towns }: TownAtParams): CampTown | null {
	let nearest: CampTown | null = null
	let least = NEAREST_TOWN
	for (const town of towns) {
		if (town.province === army.site) return town
		const away = Math.hypot(
			town.at[0] - army.position[0],
			town.at[1] - army.position[1],
			town.at[2] - army.position[2],
		)
		if (away < least) {
			least = away
			nearest = town
		}
	}
	return nearest
}

/** Draws the camps of the armies that wait or lay siege; those on the march or at sea have none. */
function pitch({
	group,
	view,
	armies,
	styles,
	renderer,
	ground,
	techLevel,
}: PitchParams): void {
	const old = group.getObjectByName(NAME) as THREE.LOD | undefined
	if (old) {
		group.remove(old)
		old.traverse((child) => {
			if (child instanceof THREE.Mesh) child.geometry.dispose()
		})
		old.userData.material.dispose()
	}
	const camping = armies.filter(
		(army) =>
			army.soldiers >= 1 &&
			!army.afloat &&
			!army.garrison &&
			(army.state === "resting" || army.phase > 0),
	)
	if (!camping.length) return

	const projection =
		view.kind === "map"
			? createMapProjection(view.centerLongitudeDeg, view.projectionLatitudeDeg)
			: null
	const north = new THREE.Vector3(0, 0, 1)
	if (projection) north.applyMatrix3(projection.worldRotation())
	const pole = north.toArray()
	const survey = SPRAWL_GROUND.surveyor(ground)
	const towns = townsOf(group)
	const era = ERA_GLYPHS.of({ techLevel })
	const ranked = era === "industrial" || era === "modern"
	const sprawl: PlacedSprawl = {
		houses: [],
		barges: [],
		ways: [],
		clearings: [],
	}
	const clearings: SprawlClearing[] = []
	// Camps at rest keep off the outskirts of every town, and off one another.
	const taken: CampSite[] = towns.map(({ at, reach }) => ({
		at,
		radius: OUTSKIRTS * reach,
	}))
	const place = SPRAWL_PLACE.of({ view, projection })

	for (const army of camping) {
		const town = townAt({ army, towns })
		const at = town?.at ?? army.position
		const look = ranked ? "gabled" : (styles[army.home] ?? "gabled")
		const lat = projection ? projection.projectCartesian(...at).lat : 0
		const stretch = 1 / Math.max(1 / MOST_STRETCH, Math.cos(lat))
		const { pointAt } = FRAME.at({ at, pole, stretch })
		let salt = 0
		const roll = () =>
			HASH.unit({ seed: SEED + army.warId, channel: army.nation, salt: salt++ })
		const reach = town?.reach ?? 0
		const shared = { at, pole, stretch, style: look, sprawl, place }
		const camps: { pieces: CampPiece[]; middle: TownPoint }[] = []

		if (army.phase > 0) {
			const count = Math.max(
				3,
				Math.min(6, Math.round(Math.log10(army.soldiers)) + 1),
			)
			const spun = roll() * 2 * Math.PI
			for (let index = 0; index < count; index++) {
				const angle = spun + (2 * Math.PI * index) / count
				const away = reach + SIEGE_VERGE
				camps.push({
					pieces: siegeCamp({ index }),
					middle: [away * Math.cos(angle), away * Math.sin(angle)],
				})
			}
		} else {
			const pieces = restingCamp({ soldiers: army.soldiers, ranked })
			const radius = radiusOf(pieces)
			const away = town ? OUTSKIRTS * reach + VERGE + radius : 0
			const surveyed = survey({
				at,
				reach: (away + 3 * radius) * style.house,
			})
			const spun = roll() * 2 * Math.PI
			let best: { middle: TownPoint; dry: number } | null = null
			for (let ring = 0; ring < 3; ring++)
				for (let k = 0; k < BEARINGS; k++) {
					const angle = spun + (2 * Math.PI * k) / BEARINGS
					const distance = away + ring * 2 * radius
					const middle: TownPoint = [
						distance * Math.cos(angle),
						distance * Math.sin(angle),
					]
					const centre = pointAt(middle)
					const crowded = taken.some(
						(other) =>
							Math.hypot(
								other.at[0] - centre[0],
								other.at[1] - centre[1],
								other.at[2] - centre[2],
							) <
							(other.radius + radius) * style.house,
					)
					if (crowded) continue
					const dry = dryPieces({
						pieces,
						middle,
						at,
						pole,
						stretch,
						ground: surveyed,
					}).length
					if (!best || dry > best.dry) best = { middle, dry }
				}
			if (best) camps.push({ pieces, middle: best.middle })
		}

		for (const { pieces, middle } of camps) {
			const radius = radiusOf(pieces)
			const centre = pointAt(middle)
			const surveyed = survey({
				at: centre,
				reach: (radius + SIEGE_VERGE) * style.house,
			})
			draw({ ...shared, pieces, middle, ground: surveyed })
			taken.push({ at: centre, radius })
			clearings.push({
				at: new THREE.Vector3(
					...place({ at: centre, elevation: surveyed.heightAt(centre) ?? 0 }),
				),
				reach: radius * style.house,
				outlying: false,
			})
			const fence = { ...shared, ground: surveyed }
			if (army.phase === 0) {
				stockade({
					...fence,
					line: palisade(radius).map(([across, up]) => [
						middle[0] + across,
						middle[1] + up,
					]),
				})
				continue
			}
			// A siege camp is fenced only on the side that faces the town.
			const length = Math.hypot(...middle)
			const inward: TownPoint = [-middle[0] / length, -middle[1] / length]
			stockade({
				...fence,
				line: [-1.5, 0, 1.5].map((along) => {
					const bow = along ? 1.5 : 1.9
					return [
						middle[0] + bow * inward[0] - along * inward[1],
						middle[1] + bow * inward[1] + along * inward[0],
					]
				}),
			})
		}
	}

	const globe = view.kind === "globe"
	const houseSize = style.house * (globe ? 1 : MAP_UNITS_PER_RADIAN)
	const material = SPRAWL_MARKS.material({ view, houseSize })
	const mesh = SPRAWL_MARKS.mesh({ sprawl, view, houseSize, material })
	if (!globe) addMapSlideClones(mesh)
	const object = new THREE.LOD()
	object.name = NAME
	object.userData.material = material
	object.userData.sprawlClearings = clearings
	object.add(mesh)
	object.update = (camera) => {
		const housePx = houseSize / worldPerPixel({ renderer, camera })
		mesh.visible = housePx > style.appearPx
		material.uniforms.housePx.value = housePx
	}
	group.add(object)
}

export const ARMY_CAMPS = { pitch }
