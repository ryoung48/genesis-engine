import * as THREE from "three"
import type { Vec3 } from "@/model/shared/math/vec3/types"
import { uiParchment } from "@/ui/components/tokens"
import {
	addMapSlideClones,
	MAP_REPEAT_WIDTH,
} from "@/ui/genesis/renderer/map-export"
import {
	createMapProjection,
	MAP_UNITS_PER_RADIAN,
} from "@/ui/genesis/renderer/map-projection"
import { SPRAWL_BARGES } from "@/ui/genesis/renderer/settlement-sprawl/barges"
import type { Barge } from "@/ui/genesis/renderer/settlement-sprawl/barges/types"
import { CAMPS } from "@/ui/genesis/renderer/settlement-sprawl/camps"
import { SPRAWL_DAMAGE } from "@/ui/genesis/renderer/settlement-sprawl/damage"
import { SPRAWL_DOWNTOWN } from "@/ui/genesis/renderer/settlement-sprawl/downtown"
import { FAMOUS } from "@/ui/genesis/renderer/settlement-sprawl/famous"
import { ERA_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/eras"
import { HARBOUR_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/harbours"
import { RAMPART_GLYPHS } from "@/ui/genesis/renderer/settlement-sprawl/glyphs/ramparts"
import { SPRAWL_GROUND } from "@/ui/genesis/renderer/settlement-sprawl/ground"
import { SPRAWL_LAYOUT } from "@/ui/genesis/renderer/settlement-sprawl/layout"
import type {
	House,
	NamePlace,
	Spot,
	TownLayout,
	WonderKind,
} from "@/ui/genesis/renderer/settlement-sprawl/layout/types"
import { SPRAWL_MARKS } from "@/ui/genesis/renderer/settlement-sprawl/marks"
import { SPRAWL_PLACE } from "@/ui/genesis/renderer/settlement-sprawl/place"
import { SPRAWL_ROADS } from "@/ui/genesis/renderer/settlement-sprawl/roads"
import type {
	Bridge,
	RoadNetwork,
} from "@/ui/genesis/renderer/settlement-sprawl/roads/types"
import { SPRAWL_TILES } from "@/ui/genesis/renderer/settlement-sprawl/tiles"
import type {
	AddSprawlParams,
	AddTownParams,
	AddWaymarkParams,
	ApartParams,
	CraftParams,
	FillParams,
	InViewParams,
	KnownGround,
	KnownGroundParams,
	PlacedSprawl,
	Projection,
	SprawlBuild,
	SprawlBuilder,
	SprawlBuilderParams,
	SprawlJob,
	SprawlTown,
	StretchParams,
	WayCraft,
	WithinParams,
} from "@/ui/genesis/renderer/settlement-sprawl/types"
import { WAYMARKS } from "@/ui/genesis/renderer/settlement-sprawl/waymarks"
import type { Waymark } from "@/ui/genesis/renderer/settlement-sprawl/waymarks/types"
import { WONDERS } from "@/ui/genesis/renderer/settlement-sprawl/wonders"
import type { SprawlClearing } from "@/ui/genesis/renderer/town-clearings/types"
import { worldPerPixel } from "@/ui/genesis/renderer/world-per-pixel"

const style = uiParchment.sprawl
/** The flat map draws ground wider toward its poles; towns there stop widening at this much. */
const MOST_STRETCH = 4
/** Farthest that one town's houses and fields can reach toward another's, in radians. */
const WIDEST_TOWN = 0.05
/** Tiles this far beyond the edge of the screen, against half of it, are built too. */
const NEARBY = 1.25
/** House widths of open ground around a town where smaller neighbours build nothing. */
const BERTH = 0.9
/** How far apart drawings of neighbouring towns keep, against their sizes. */
const ELBOW_ROOM = 0.44
/** Ground around a barge that trees leave clear, against its length. */
const BARGE_CLEARING = 0.5
/** What stands in the country that raiders and armies would put to the torch. */
const PLUNDERED: ReadonlySet<Waymark["theme"]> = new Set([
	"village",
	"fishery",
	"loggers",
	"inn",
	"monastery",
	"camp",
])

/** Roads and towns already laid out on the current land, so that a new moment of history costs little. */
const grounds = new WeakMap<Uint8Array, KnownGround>()

function craftOf({ kind, style: look }: CraftParams): WayCraft {
	if (kind === "slightedWall")
		return RAMPART_GLYPHS.timbered.has(look) ? "stumps" : "usual"
	if (kind === "wall" || kind === "farWall")
		return RAMPART_GLYPHS.timbered.has(look) ? "logs" : "usual"
	if (kind !== "pier") return "usual"
	if (HARBOUR_GLYPHS.stoneJetties.has(look)) return "stone"
	return HARBOUR_GLYPHS.postJetties.has(look) ? "posts" : "usual"
}

function apart({ from, to }: ApartParams): number {
	return Math.hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2])
}

/** Whether a place is within some distance of the built ground of a town. */
function within({ laid, at, reach }: WithinParams): boolean {
	return apart({ from: laid.heart.at, to: at }) < laid.reach + reach
}

function knownGround({ ground, towns }: KnownGroundParams): KnownGround {
	const key = [
		ground.network ? 1 : 0,
		ground.rivers ? 1 : 0,
		...towns.map(({ id, population }) =>
			population >= uiParchment.settlement.cityFrom ? `${id}c` : id,
		),
	].join()
	const known = grounds.get(ground.world.isLand)
	if (known?.key === key && known.network === ground.network) return known
	const roads = SPRAWL_ROADS.network({ ground, towns })
	const fresh: KnownGround = {
		key,
		network: ground.network,
		roads,
		waymarks: WAYMARKS.find({ ground, towns, roads }),
		layouts: new Map(),
	}
	grounds.set(ground.world.isLand, fresh)
	return fresh
}

/** Unit vector that the view has at its top. */
function poleOf(projection: Projection | null): Vec3 {
	const pole = new THREE.Vector3(0, 0, 1)
	if (projection) pole.applyMatrix3(projection.worldRotation())
	return pole.toArray()
}

/** How much wider than it is the view draws the ground at a place. */
function stretchAt({ projection, at }: StretchParams): number {
	const lat = projection ? projection.projectCartesian(...at).lat : 0
	return 1 / Math.max(1 / MOST_STRETCH, Math.cos(lat))
}

function townsOf({
	group,
	view,
}: Pick<SprawlBuilderParams, "group" | "view">): SprawlTown[] {
	const projection =
		view.kind === "map"
			? createMapProjection(view.centerLongitudeDeg, view.projectionLatitudeDeg)
			: null
	const pole = poleOf(projection)
	return group.children
		.filter(
			({ userData }) => userData.sprawlRadius && !userData.settlementWrapOffset,
		)
		.map((marker) => {
			const { userData } = marker
			const at: Vec3 =
				userData.unit ?? marker.position.clone().normalize().toArray()
			return {
				marker,
				id: userData.province ?? userData.settlement,
				style: userData.style,
				at,
				pole,
				stretch: stretchAt({ projection, at }),
				population: userData.settlementPop ?? 0,
				isCapital: Boolean(userData.isCapital),
				walled: Boolean(userData.walled),
				wonder: null as WonderKind | null,
				famed: null as SprawlTown["famed"],
				seed: userData.province ?? userData.settlement,
			}
		})
		.sort((a, b) => b.population - a.population || a.id - b.id)
}

/** Lays out the towns and roads of a view one tile of ground at a time. */
function builder(params: SprawlBuilderParams): SprawlBuilder {
	const { view, ground, country, damage } = params
	const era = ERA_GLYPHS.of(params)
	const plain = townsOf(params)
	const { roads, waymarks, layouts } = knownGround({ ground, towns: plain })
	const camps = country
		? CAMPS.find({ ground, status: country.status, waymarks })
		: new Map<string, Waymark[]>()
	const survey = SPRAWL_GROUND.surveyor(ground)
	const coast = SPRAWL_GROUND.surveyor({ ...ground, rivers: null })
	const riversNear = SPRAWL_GROUND.rivers(ground)
	const wonders = WONDERS.assign({
		towns: plain,
		earth: Boolean(ground.world.isEarthImport),
		seed: ground.world.params.seed,
		wet: (town) =>
			!coast({ at: town.at, reach: SPRAWL_LAYOUT.radius(town) }).dry,
		crowded: ({ id, at, population }) =>
			plain.some(
				(other) =>
					other.population > population &&
					other.id !== id &&
					apart({ from: other.at, to: at }) <
						SPRAWL_LAYOUT.radius(other) +
							2 * SPRAWL_LAYOUT.radius({ population }),
			),
	})
	const famed = FAMOUS.find({
		towns: plain,
		places: ground.world.isEarthImport ? FAMOUS.shapes : [],
	})
	const towns = plain.map((town) => ({
		...town,
		wonder: wonders.get(town.id) ?? null,
		famed: famed.get(town.id) ?? null,
	}))
	const { projection, place } = SPRAWL_PLACE.of({ view })
	const styles = new Map(towns.map(({ id, style }) => [id, style]))
	const tiles = new Map<string, number[]>()
	towns.forEach(({ at }, rank) => {
		const tile = SPRAWL_TILES.keyOf(at)
		const list = tiles.get(tile) ?? []
		list.push(rank)
		tiles.set(tile, list)
	})
	const laid = new Map<number, TownLayout>()
	const bridges: Bridge[] = []
	const bridged = new Set<number>()

	const ranksNear = ({ at, reach }: Parameters<RoadNetwork["near"]>[0]) =>
		SPRAWL_TILES.around({ at, reach })
			.flatMap((tile) => tiles.get(tile) ?? [])
			.filter((rank) => apart({ from: towns[rank].at, to: at }) < reach)

	/** The larger towns close enough to matter to this one, which are laid out before it. */
	const biggerNear = (rank: number) =>
		ranksNear({ at: towns[rank].at, reach: 2 * WIDEST_TOWN })
			.filter((other) => other < rank)
			.filter(
				(other) =>
					apart({ from: towns[other].at, to: towns[rank].at }) <
					SPRAWL_LAYOUT.farthest(towns[other]) +
						SPRAWL_LAYOUT.farthest(towns[rank]),
			)

	function lay(rank: number): TownLayout {
		const known = laid.get(rank)
		if (known) return known
		const town = towns[rank]
		const { at } = town
		const reach = SPRAWL_LAYOUT.farthest(town)
		const plan = (walled: boolean) => {
			const key = [
				...at,
				...town.pole,
				town.stretch,
				town.seed,
				town.isCapital,
				walled,
				town.population,
				town.style,
				town.wonder,
				town.famed,
			].join()
			const layout =
				layouts.get(key) ??
				SPRAWL_LAYOUT.layout({
					town: { ...town, walled },
					ground: survey({ at, reach }),
					roads: roads.near({ at, reach }),
				})
			layouts.set(key, layout)
			return layout
		}
		// A town whose ring would cross a larger neighbour's goes without one.
		let layout = plan(town.walled)
		if (
			town.walled &&
			biggerNear(rank).some((other) =>
				within({ laid: lay(other), at: layout.heart.at, reach: layout.reach }),
			)
		)
			layout = plan(false)
		laid.set(rank, layout)
		return layout
	}

	const afloat = new Map<number, Barge | null>()
	/** The barge of a town, clear of every town, road and bridge, and far from the barges of larger towns. */
	function bargeOf(rank: number): Barge | null {
		const known = afloat.get(rank)
		if (known !== undefined) return known
		const town = towns[rank]
		const layout = lay(rank)
		const { at } = layout.heart
		const reach = SPRAWL_BARGES.reach({ town, layout })
		const streams = reach ? riversNear({ at, reach }) : []
		if (!reach || !streams.length) {
			afloat.set(rank, null)
			return null
		}
		const near = ranksNear({ at, reach: reach + WIDEST_TOWN })
		const layouts = near.map(lay)
		const built = layouts.flatMap(({ houses }) => houses)
		const paths = roads.near({ at, reach }).flatMap(({ points }) => points)
		const barge = SPRAWL_BARGES.float({
			town,
			others: near
				.filter((other) => other < rank)
				.map(bargeOf)
				.filter((other) => other !== null),
			streams,
			ground: survey({ at, reach }),
			coast: coast({ at, reach }),
			clear: ({ at, room }) =>
				!layouts.some((other) =>
					other.covers({ at, margin: BERTH + room / style.house }),
				) &&
				built.every(
					(other) =>
						apart({ from: other.at, to: at }) >
						room + ELBOW_ROOM * style.house * other.size,
				) &&
				paths.every((point) => apart({ from: point, to: at }) > room),
		})
		afloat.set(rank, barge)
		return barge
	}

	/** The province whose wars a waymark shares in. */
	const shires = (waymark: Waymark) =>
		PLUNDERED.has(waymark.theme)
			? (ground.world.provinces?.regionProvince[waymark.seed] ?? -1)
			: -1

	/** The wonders that other towns near this one have, which its farms make way for. */
	const sightsNear = (rank: number): House[] =>
		ranksNear({ at: towns[rank].at, reach: 2 * WIDEST_TOWN })
			.filter((other) => other !== rank && towns[other].wonder)
			.flatMap((other) =>
				lay(other).houses.filter(({ kind }) => kind === towns[other].wonder),
			)

	/** Leaves out what would stand on a larger neighbour's ground. */
	function* addTown({ rank, sprawl }: AddTownParams): Generator<void> {
		const town = towns[rank]
		const layout = lay(rank)
		yield
		const bigger: TownLayout[] = []
		for (const other of biggerNear(rank)) {
			bigger.push(lay(other))
			yield
		}
		const outlying = bigger.flatMap(({ houses }) =>
			houses.filter(({ outlying }) => outlying),
		)
		const sights = sightsNear(rank)
		const clear = ({ at }: Spot) =>
			!bigger.some((other) => other.covers({ at, margin: BERTH }))
		const roomy = ({ at, size, kind, outlying: isOutlying }: House) =>
			kind === town.wonder ||
			[...outlying, ...(isOutlying ? sights : [])].every(
				(other) =>
					apart({ from: other.at, to: at }) >
					ELBOW_ROOM * style.house * (size + other.size),
			)
		const built =
			era === "modern"
				? SPRAWL_DOWNTOWN.raise({
						houses: layout.houses,
						heart: layout.heart,
						population: town.population,
					})
				: layout.houses
		const harm = damage().get(town.id)
		const { houses, ways } = harm
			? SPRAWL_DAMAGE.wreck({
					damage: harm,
					houses: built,
					ways: layout.ways,
					seed: town.seed,
				})
			: { houses: built, ways: layout.ways }
		for (const house of houses)
			if (clear(house) && roomy(house))
				sprawl.houses.push({
					...house,
					position: place(house),
					style: town.style,
					era,
				})
		yield
		const barge = bargeOf(rank)
		if (barge)
			sprawl.barges.push({
				...barge,
				position: place(barge),
				style: town.style,
				era,
			})
		for (const way of ways)
			if (clear(way.from) && clear(way.to))
				sprawl.ways.push({
					...way,
					from: place(way.from),
					to: place(way.to),
					start: 0,
					craft: craftOf({ kind: way.kind, style: town.style }),
				})
		const { userData } = town.marker
		const open = ({ spots }: NamePlace) =>
			!spots.some((at) =>
				bigger.some((other) => other.covers({ at, margin: 0 })),
			)
		userData.sprawlName = (layout.names.find(open) ?? layout.names[0]).shift
		userData.sprawlClearings = [
			{ ...layout.heart, reach: layout.reach },
			...layout.outliers,
			...(barge
				? [{ ...barge, reach: BARGE_CLEARING * barge.size * style.house }]
				: []),
		].map((spot, k) => ({
			at: new THREE.Vector3(...place(spot)),
			reach: spot.reach,
			outlying: k > 0,
		}))
	}

	/** Puts up what stands out in the country, unless the towns have left no room for it. */
	function addWaymark({ waymark, sprawl }: AddWaymarkParams) {
		const { at, town } = waymark
		const around = { at, reach: WAYMARKS.farthest }
		// Camps belong to no town, and are built as the people of their land build.
		const province = ground.world.provinces?.regionProvince[waymark.seed] ?? -1
		const look =
			(waymark.theme === "camp"
				? country?.styles[province]
				: styles.get(town)) ?? "gabled"
		const settled = WAYMARKS.settle({
			waymark,
			pole: poleOf(projection),
			stretch: stretchAt({ projection, at }),
			style: look,
			way: country?.ways[province],
			ground:
				waymark.theme === "camp" && country
					? CAMPS.fence({
							ground,
							status: country.status,
							open: survey(around),
						})
					: survey(around),
			roads: roads.near(around),
			towns: ranksNear({ at, reach: WIDEST_TOWN + WAYMARKS.farthest })
				.filter(
					(rank) =>
						apart({ from: towns[rank].at, to: at }) <
						SPRAWL_LAYOUT.farthest(towns[rank]) + WAYMARKS.farthest,
				)
				.map(lay),
		})
		if (!settled) return
		const harm =
			waymark.theme === "shipwreck" ? undefined : damage().get(shires(waymark))
		const { houses, ways } = harm
			? SPRAWL_DAMAGE.wreck({
					damage: harm,
					houses: settled.houses,
					ways: settled.ways,
					seed: waymark.seed,
				})
			: settled
		for (const house of houses)
			sprawl.houses.push({
				...house,
				position: place(house),
				style: look,
				era: ERA_GLYPHS.inCountry({ era, kind: house.kind }),
			})
		for (const way of ways)
			sprawl.ways.push({
				...way,
				from: place(way.from),
				to: place(way.to),
				start: 0,
				craft: craftOf({ kind: way.kind, style: look }),
			})
		sprawl.clearings.push({
			at: new THREE.Vector3(...place(settled.clearing)),
			reach: settled.clearing.reach,
			outlying: true,
		})
	}

	function scars(tile: string): string {
		const harm = damage()
		return [
			...(tiles.get(tile) ?? []).map((rank) => towns[rank].id),
			...[...(waymarks.get(tile) ?? []), ...(camps.get(tile) ?? [])].map(
				shires,
			),
		]
			.map((province) => SPRAWL_DAMAGE.keyOf(harm.get(province)))
			.join()
	}

	/** Yields between towns, waymarks and roads, so that a crowded tile can be built over several frames. */
	function* fill({ tile, sprawl }: FillParams): Generator<void, void> {
		for (const rank of tiles.get(tile) ?? []) {
			yield* addTown({ rank, sprawl })
			yield
		}
		for (const waymark of [
			...(waymarks.get(tile) ?? []),
			...(camps.get(tile) ?? []),
		]) {
			addWaymark({ waymark, sprawl })
			yield
		}
		for (const stretch of roads.stretches.get(tile) ?? []) {
			const { points, id } = stretch.road
			const at = points[(stretch.from + stretch.to) >> 1]
			const reach = Math.max(
				...[stretch.from, stretch.to].map((k) =>
					apart({ from: points[k], to: at }),
				),
			)
			const near = ranksNear({ at, reach: reach + WIDEST_TOWN })
			for (const rank of near) {
				if (bridged.has(rank)) continue
				bridged.add(rank)
				bridges.push(...lay(rank).ways.filter(({ kind }) => kind === "bridge"))
				yield
			}
			const { heightAt } = survey({ at, reach: reach + 4 * style.house })
			const paved = SPRAWL_ROADS.pave({
				stretch,
				ends: near.flatMap((rank) =>
					lay(rank).roadEnds.filter((end) => end.id === id),
				),
				heightAt,
				covered: (at) =>
					near.some((rank) => lay(rank).covers({ at, margin: 0 })),
				bridges,
			})
			for (const { kind, from, to, start } of paved)
				sprawl.ways.push({
					kind,
					from: place(from),
					to: place(to),
					outlying: false,
					start: start / style.house,
					craft: "usual",
				})
			yield
		}
	}

	function build(tile: string): SprawlBuild {
		const sprawl: PlacedSprawl = {
			houses: [],
			barges: [],
			ways: [],
			clearings: [],
		}
		return { sprawl, steps: fill({ tile, sprawl }) }
	}

	return {
		tiles: [
			...new Set([
				...tiles.keys(),
				...roads.stretches.keys(),
				...waymarks.keys(),
				...camps.keys(),
			]),
		],
		build,
		place,
		scars,
	}
}

/**
 * Time in one frame for building towns, so that the view stays responsive; the rest wait for the next. Where drawing a frame
 * takes long, building takes as long in turn, up to the most, or it would hardly move on. While the view moves, building takes
 * little, so that the movement stays smooth.
 */
const FRAME_MS = { moving: 8, least: 24, most: 100 }
const ONCE = [0]
const MAP_REPEATS = [0, -MAP_REPEAT_WIDTH, MAP_REPEAT_WIDTH]
const middle = new THREE.Vector3()
const toCamera = new THREE.Vector3()

/** How far a tile is from the middle of the screen, or infinity if none of it may be on the screen. */
function fromMiddle({ centre, object, camera, flat }: InViewParams): number {
	let nearest = Number.POSITIVE_INFINITY
	for (const offset of flat ? MAP_REPEATS : ONCE) {
		middle.copy(centre)
		middle.x += offset
		middle.applyMatrix4(object.matrixWorld)
		if (!flat) {
			toCamera.setFromMatrixPosition(camera.matrixWorld)
			if (toCamera.sub(middle).dot(middle) <= 0) continue
		}
		const { elements } = camera.projectionMatrix
		const depth = flat
			? 1
			: Math.max(
					camera.position.distanceTo(middle) - SPRAWL_TILES.size,
					camera.position.length() - 1,
				)
		const size = SPRAWL_TILES.size * (flat ? MAP_UNITS_PER_RADIAN : 1)
		middle.project(camera)
		if (
			Math.abs(middle.x) < NEARBY + (size * elements[0]) / depth &&
			Math.abs(middle.y) < NEARBY + (size * elements[5]) / depth
		)
			nearest = Math.min(nearest, Math.hypot(middle.x, middle.y))
	}
	return nearest
}

/** Spreads houses, fields and roads around the towns of a settlement group, tile by tile as the view comes close enough to see them. */
function add({
	group,
	view,
	country,
	renderer,
	ground,
	techLevel,
	damage,
	requestRender,
}: AddSprawlParams): void {
	const globe = view.kind === "globe"
	const houseSize = style.house * (globe ? 1 : MAP_UNITS_PER_RADIAN)
	const object = new THREE.LOD()
	const clearings: SprawlClearing[] = []
	object.userData.sprawlClearings = clearings
	const material = SPRAWL_MARKS.material({ view, houseSize })
	const waiting = new Map<string, THREE.Vector3>()
	let source: SprawlBuilder | undefined
	/** The tiles drawn, with the damage they were drawn with. */
	const drawn = new Map<
		string,
		{ mesh: THREE.Mesh; scars: string; centre: THREE.Vector3 }
	>()
	const cleared = new Set<string>()
	let job: SprawlJob | undefined
	let rested = performance.now()
	/** Where the camera was and how close, when towns were last built. */
	const seen = {
		position: new THREE.Vector3(),
		projection: new THREE.Matrix4(),
	}
	/** Takes down a tile's drawing. */
	const remove = (mesh: THREE.Mesh) => {
		object.remove(mesh)
		mesh.traverse((child) => {
			if (child instanceof THREE.Mesh) child.geometry.dispose()
		})
	}
	const draw = (sprawl: PlacedSprawl) => {
		const mesh = SPRAWL_MARKS.mesh({ sprawl, view, houseSize, material })
		if (!globe) addMapSlideClones(mesh)
		object.add(mesh)
		return mesh
	}
	const nextTile = (camera: InViewParams["camera"]) => {
		let next: [string, THREE.Vector3] | undefined
		let least = Number.POSITIVE_INFINITY
		for (const [tile, centre] of waiting) {
			const away = fromMiddle({ centre, object, camera, flat: !globe })
			if (away >= least) continue
			least = away
			next = [tile, centre]
		}
		return next
	}
	/** Queues again whatever the wars have changed since it was drawn. */
	const scar = () => {
		if (!source) return
		for (const [tile, { mesh, scars, centre }] of drawn) {
			if (source.scars(tile) === scars) continue
			// The old drawing stays up until the new one is ready.
			waiting.set(tile, centre)
			drawn.set(tile, { mesh, scars: source.scars(tile), centre })
		}
	}
	object.userData.scar = scar
	object.update = (camera) => {
		const housePx = houseSize / worldPerPixel({ renderer, camera })
		const close = housePx > style.appearPx
		for (const tile of object.children) tile.visible = close
		material.uniforms.housePx.value = housePx
		if (!close) return
		if (!source) {
			source = builder({
				group,
				view,
				country,
				techLevel,
				ground: ground(),
				damage,
			})
			for (const tile of source.tiles)
				waiting.set(
					tile,
					new THREE.Vector3(...source.place(SPRAWL_TILES.centreOf(tile))),
				)
		}
		let changed = false
		const began = performance.now()
		const moving =
			!seen.position.equals(camera.position) ||
			!seen.projection.equals(
				(camera as InViewParams["camera"]).projectionMatrix,
			)
		seen.position.copy(camera.position)
		seen.projection.copy((camera as InViewParams["camera"]).projectionMatrix)
		const budget = moving
			? FRAME_MS.moving
			: THREE.MathUtils.clamp(began - rested, FRAME_MS.least, FRAME_MS.most)
		while (performance.now() - began < budget) {
			if (!job) {
				const next = nextTile(camera as InViewParams["camera"])
				if (!next) break
				const [tile, centre] = next
				waiting.delete(tile)
				job = {
					tile,
					centre,
					scars: source.scars(tile),
					...source.build(tile),
					part: null,
					houses: 0,
				}
			}
			if (!job.steps.next().done) continue
			const { tile, centre, scars, sprawl, part } = job
			job = undefined
			changed = true
			// Damage leaves the ground that trees keep off as it was.
			if (!cleared.has(tile)) clearings.push(...sprawl.clearings)
			cleared.add(tile)
			if (part) remove(part)
			const old = drawn.get(tile)?.mesh
			if (old) remove(old)
			drawn.set(tile, { mesh: draw(sprawl), scars, centre })
		}
		// An unfinished tile shows what it has so far, unless its old drawing is still up.
		if (job && !drawn.has(job.tile) && job.sprawl.houses.length > job.houses) {
			if (job.part) remove(job.part)
			job.part = draw(job.sprawl)
			job.houses = job.sprawl.houses.length
			changed = true
		}
		rested = performance.now()
		// The next frame takes an unfinished tile up again.
		if (job) requestRender()
		if (!changed) return
		object.updateWorldMatrix(false, true)
		// The next frame draws more, and names and trees make way for what is new.
		requestRender()
	}
	group.add(object)
}

export const SETTLEMENT_SPRAWL = { add }
