import { CELLS } from "@/model/starreach/panels/cells"
import { TICK } from "@/model/starreach/tick"
import { VIEWS } from "@/model/starreach/views"
import { uiStarreach } from "@/ui/components/tokens"
import { FORMAT } from "@/ui/starreach/format"
import { ICONS } from "@/ui/starreach/icons/paths"
import type { IconId } from "@/ui/starreach/icons/paths/types"
import { BATTLE_MARKERS } from "@/ui/starreach/map/battles"
import type { RingKind } from "@/ui/starreach/map/battles/types"
import { MAP_LABELS } from "@/ui/starreach/map/labels"
import type { LabelBox } from "@/ui/starreach/map/labels/types"
import { FLEET_MOTION } from "@/ui/starreach/map/motion"
import type {
	BadgeLayerParams,
	Camera,
	DeltaParams,
	DrawParams,
	EmpireAnchor,
	EmpireLabelParams,
	FleetLayerParams,
	IconParams,
	InitParams,
	OverlayState,
	PaceParams,
	PaceSource,
	PlacedFleet,
	Projection,
	RingLayerParams,
	SystemLabelParams,
	TextParams,
	ViewParams,
	WidthParams,
} from "@/ui/starreach/map/overlay/types"

const ICON_GRID = uiStarreach.icon.grid
const PATH_CACHE = new Map<IconId, Path2D>()
const STATIONARY_RADIUS_PX = 16
const RING_COLORS: Record<RingKind, string> = {
	space: uiStarreach.map.battleSpaceColor,
	ground: uiStarreach.map.battleGroundColor,
	bombard: uiStarreach.map.battleBombardColor,
}
const SCREEN_MARGIN_PX = 40
const LABEL_BOLD = "600"
const FONT = uiStarreach.map.fontFamily
const NO_OWNER = -1
const BADGE_STRIDE = VIEWS.BADGE_STRIDE

function anchorsOf({ map, input }: InitParams): EmpireAnchor[] {
	const sizes = new Map<number, { system: number; size: number }>()
	input.systemOwner.forEach((owner, system) => {
		if (owner < 0) return
		const known = sizes.get(owner)
		if (known === undefined) sizes.set(owner, { system, size: 1 })
		else known.size += 1
	})
	return [...sizes].map(([empire, entry]) => {
		const home = map.homes[empire]!
		return {
			empire,
			system: input.systemOwner[home] === empire ? home : entry.system,
			size: entry.size,
		}
	})
}

function init({ map, input }: InitParams): OverlayState {
	const anchors = anchorsOf({ map, input })
	return {
		map,
		input,
		anchors,
		maxSize: Math.max(1, ...anchors.map((anchor) => anchor.size)),
		empireCss: map.empireNames.map((_, empire) =>
			`color-mix(in srgb, ${FORMAT.empireColor({ map, empire })} 76%, ${uiStarreach.map.fleetOutlineColor})`,
		),
		capitals: new Set(map.homes),
		widths: new Map(),
		cache: null,
		tracks: null,
		tracksAt: 0,
		daysPerSecond: 0,
		day: 0,
		ledger: BATTLE_MARKERS.empty(),
		viewVersion: 0,
	}
}

function setView({ state, input }: ViewParams): void {
	state.input = input
	state.anchors = anchorsOf({ map: state.map, input })
	state.maxSize = Math.max(1, ...state.anchors.map((anchor) => anchor.size))
	state.viewVersion += 1
	state.cache = null
}

function pushDelta({ state, day, battles, tracks, nowMs }: DeltaParams): void {
	state.day = day
	BATTLE_MARKERS.update({ ledger: state.ledger, marks: battles, day })
	if (tracks !== null) {
		state.tracks = tracks
		state.tracksAt = nowMs
	}
}

function setPace({ state, daysPerSecond, nowMs }: PaceParams): void {
	state.daysPerSecond = daysPerSecond
	state.tracksAt = nowMs
}

function animating(state: OverlayState): boolean {
	return (
		(state.tracks !== null &&
			state.tracks.length > 0 &&
			state.daysPerSecond > 0) ||
		state.ledger.size > 0
	)
}

function projectionOf({
	camera,
	width,
	height,
}: {
	camera: Camera
	width: number
	height: number
}): Projection {
	const spanX = camera.right - camera.left
	const spanY = camera.top - camera.bottom
	return {
		x: (world) => ((world - camera.left) / spanX) * width,
		y: (world) => ((camera.top - world) / spanY) * height,
	}
}

function widthOf({ ctx, state, text, px }: WidthParams): number {
	const key = `${px}:${text}`
	let width = state.widths.get(key)
	if (width === undefined) {
		ctx.font = `${LABEL_BOLD} ${px}px ${FONT}`
		width = ctx.measureText(text).width
		state.widths.set(key, width)
	}
	return width
}

function text({ ctx, text: value, x, y, px, color, bold }: TextParams): void {
	ctx.font = `${bold ? LABEL_BOLD : "400"} ${px}px ${FONT}`
	ctx.lineWidth = uiStarreach.map.haloWidthPx
	ctx.strokeStyle = uiStarreach.map.haloColor
	ctx.strokeText(value, x, y)
	ctx.fillStyle = color
	ctx.fillText(value, x, y)
}

function pathOf(icon: IconId): Path2D {
	let path = PATH_CACHE.get(icon)
	if (path === undefined) {
		path = new Path2D(ICONS.PATHS[icon])
		PATH_CACHE.set(icon, path)
	}
	return path
}

function icon({ ctx, icon: id, x, y, px, color }: IconParams): void {
	const scale = px / ICON_GRID
	ctx.save()
	ctx.translate(x, y)
	ctx.scale(scale, scale)
	ctx.lineWidth = uiStarreach.icon.strokeWidth
	ctx.lineCap = "round"
	ctx.lineJoin = "round"
	ctx.strokeStyle = color
	ctx.stroke(pathOf(id as IconId))
	ctx.restore()
}

function onScreen({
	x,
	y,
	width,
	height,
}: {
	x: number
	y: number
	width: number
	height: number
}): boolean {
	return (
		x > -SCREEN_MARGIN_PX &&
		y > -SCREEN_MARGIN_PX &&
		x < width + SCREEN_MARGIN_PX &&
		y < height + SCREEN_MARGIN_PX
	)
}

function systemBoxes({
	ctx,
	state,
	camera,
	project,
	width,
	height,
}: SystemLabelParams): LabelBox[] {
	const key = `${state.viewVersion}:${camera.highlights.colonies}:${camera.highlights.deposits}:${camera.left}:${camera.right}:${camera.top}:${width}:${height}`
	if (state.cache?.key === key) return state.cache.boxes
	const { map, input } = state
	const px = uiStarreach.map.systemLabelPx
	const rows = new Map<number, ReturnType<typeof ICONS.yieldRow>[]>()
	const boxes: LabelBox[] = []
	for (let system = 0; system < map.systemCount; system++) {
		if (input.surveyed[system] !== 1) continue
		const x = project.x(map.positions[2 * system]!)
		const y = project.y(map.positions[2 * system + 1]!)
		if (!onScreen({ x, y, width, height })) continue
		const label = map.systemNames[system]!
		const w =
			widthOf({ ctx, state, text: label, px }) +
			2 * uiStarreach.map.labelPaddingPx
		const base = system * BADGE_STRIDE
		const amounts = new Map<string, number>()
		if (camera.highlights.deposits) {
			VIEWS.resources.forEach((key, index) => {
				const amount = VIEWS.resourceAmount({ data: input.badges, base, index })
				if (amount) amounts.set(key, amount)
			})
		}
		const lines = [ICONS.yieldRow({ amounts, plain: [] })]
		if (camera.highlights.colonies) {
			lines.push(ICONS.yieldRow({ plain: ["enclave", "wormhole", "nebula"], amounts: [
				["settled", input.badges[base]!],
				["unsettled", input.badges[base + VIEWS.UNSETTLED]!],
				["pre-ftl", input.badges[base + VIEWS.PRE_FTL]!],
				["enclave", input.badges[base + VIEWS.ENCLAVE]!],
				["wormhole", input.badges[base + VIEWS.WORMHOLE]!],
				["nebula", input.badges[base + VIEWS.NEBULA]!],
				["terraform", input.badges[base + VIEWS.TERRAFORM]!],
				["archaeology", input.badges[base + VIEWS.ARCHAEOLOGY]!],
				["anomaly", input.badges[base + VIEWS.ANOMALY]!],
				["archaeology-done", input.badges[base + VIEWS.ARCHAEOLOGY_DONE]!],
				["anomaly-done", input.badges[base + VIEWS.ANOMALY_DONE]!],
			] }))
		}
		const visibleRows = lines.filter((line) => line.width)
		if (visibleRows.length) rows.set(system, visibleRows)
		const h = px + 2 * uiStarreach.map.labelPaddingPx + visibleRows.length * uiStarreach.map.yieldHeightPx
		const priority = MAP_LABELS.priority({
			capital: state.capitals.has(system),
			colonies: input.badges[system * BADGE_STRIDE]!,
			owned: input.systemOwner[system]! !== NO_OWNER,
		})
		boxes.push({
			id: system,
			x,
			y: y + uiStarreach.map.labelOffsetPx + h / 2,
			width: Math.max(w, ...visibleRows.map((line) => line.width)),
			height: h,
			priority,
		})
	}
	state.cache = { key, boxes, rows }
	return boxes
}

function empireBoxes({ ctx, state, project }: EmpireLabelParams): LabelBox[] {
	return state.anchors.map((anchor) => {
		const px = empirePx(state, anchor)
		const w =
			widthOf({ ctx, state, text: state.map.empireNames[anchor.empire]!, px }) +
			2 * uiStarreach.map.labelPaddingPx
		const x = project.x(state.map.positions[2 * anchor.system]!)
		const y =
			project.y(state.map.positions[2 * anchor.system + 1]!) -
			uiStarreach.map.labelOffsetPx -
			px / 2
		return {
			id: -1 - anchor.empire,
			x,
			y,
			width: w,
			height: px + 2 * uiStarreach.map.labelPaddingPx,
			priority: MAP_LABELS.PRIORITY_EMPIRE,
		}
	})
}

function empirePx(state: OverlayState, anchor: EmpireAnchor): number {
	const share = Math.sqrt(anchor.size / state.maxSize)
	return Math.round(
		uiStarreach.map.empireLabelMinPx +
			(uiStarreach.map.empireLabelMaxPx - uiStarreach.map.empireLabelMinPx) *
				share,
	)
}

function fleetsOf({
	civilian,
	state,
	project,
	width,
	height,
	nowMs,
}: FleetLayerParams): PlacedFleet[] {
	const tracks = state.tracks
	if (tracks === null) return []
	const days = FLEET_MOTION.elapsedDays({
		daysPerSecond: state.daysPerSecond,
		elapsedMs: nowMs - state.tracksAt,
	})
	const parked = new Map<number, PlacedFleet[]>()
	const placed: PlacedFleet[] = []
	for (let index = 0; index < FLEET_MOTION.count({ tracks }); index++) {
		const item = FLEET_MOTION.place({ tracks, index, positions: state.map.positions, elapsedDays: days })
		if (!civilian && item.role !== "military" && item.role !== "transport") continue
		const x = project.x(item.x)
		const y = project.y(item.y) - (item.moving ? 0 : STATIONARY_RADIUS_PX)
		if (!onScreen({ x, y, width, height })) continue
		const row = item.moving ? undefined : parked.get(item.system)
		const existing = row?.find((group) => group.item.empire === item.empire && group.role === item.role)
		const fill = state.empireCss[item.empire] ?? uiStarreach.map.textColor
		if (existing) {
			existing.members.push(item)
			existing.power += item.power
			continue
		}
		const fleet: PlacedFleet = {
			x, y, item, fill, members: [item], power: item.power,
			size: FLEET_MOTION.markerPx({ power: item.power, min: uiStarreach.map.fleetMarkerMinPx, max: uiStarreach.map.fleetMarkerMaxPx }),
			role: item.role,
		}
		if (row) row.push(fleet)
		else if (!item.moving) parked.set(item.system, [fleet])
		placed.push(fleet)
	}
	for (const row of parked.values()) {
		const gap = uiStarreach.map.badgeGapPx
		const widths = row.map((fleet) => Math.max(uiStarreach.map.fleetMarkerMaxPx + 2 * gap,
			FLEET_MOTION.powerStars(fleet.power).length * uiStarreach.map.badgePx))
		let offset = -widths.reduce((sum, width) => sum + width + gap, -gap) / 2
		for (const [index, fleet] of row.entries()) {
			fleet.size = uiStarreach.map.fleetMarkerMaxPx
			fleet.x += offset + widths[index]! / 2
			offset += widths[index]! + gap
		}
	}
	return placed
}

function drawRings({ ctx, state, project, nowMs }: RingLayerParams): void {
	for (const ring of BATTLE_MARKERS.rings({
		ledger: state.ledger,
		day: state.day,
		nowMs,
	})) {
		const x = project.x(state.map.positions[2 * ring.system]!)
		const y = project.y(state.map.positions[2 * ring.system + 1]!)
		ctx.globalAlpha = ring.alpha
		ctx.beginPath()
		ctx.arc(x, y, uiStarreach.map.systemMarkerPx * ring.scale, 0, 2 * Math.PI)
		ctx.lineWidth = uiStarreach.map.ringWidthPx
		ctx.strokeStyle = RING_COLORS[ring.kind]
		ctx.stroke()
	}
	ctx.globalAlpha = 1
}

function drawBadges({
	fleetEdges,
	camera,
	ctx,
	state,
	project,
	width,
	height,
}: BadgeLayerParams): void {
	const { map, input } = state
	const px = uiStarreach.map.badgePx
	if (!MAP_LABELS.layers({ zoom: camera.zoom }).badges) return
	for (let system = 0; system < map.systemCount; system++) {
		if (input.surveyed[system] !== 1) continue
		if (input.badges[system * BADGE_STRIDE + 2]! <= 0) continue
		const x = project.x(map.positions[2 * system]!)
		const y = project.y(map.positions[2 * system + 1]!)
		if (!onScreen({ x, y, width, height })) continue
		const items: { icon: IconId; color: string; count: number }[] = [
			{ icon: "war", color: uiStarreach.map.badgeWarColor, count: 0 },
		]
		let cursor = fleetEdges.get(system) ?? x + uiStarreach.map.fleetMarkerMaxPx
		const top =
			y - uiStarreach.map.systemMarkerPx - px - uiStarreach.map.badgeGapPx
		for (const item of items) {
			icon({ ctx, icon: item.icon, x: cursor, y: top, px, color: item.color })
			cursor += px + uiStarreach.map.badgeGapPx
			if (item.count > 0) {
				text({
					ctx,
					text: String(item.count),
					x: cursor,
					y: top + px - 1,
					px,
					color: uiStarreach.map.textColor,
					bold: false,
				})
				cursor += px / 2 + uiStarreach.map.badgeGapPx
			}
		}
	}
}

function draw({
	ctx,
	state,
	camera,
	width,
	height,
	dpr,
	nowMs,
}: DrawParams): void {
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
	ctx.clearRect(0, 0, width, height)
	ctx.textBaseline = "middle"
	ctx.textAlign = "center"
	const project = projectionOf({ camera, width, height })
	const layers = MAP_LABELS.layers({ zoom: camera.zoom })
	drawRings({ ctx, state, project, nowMs })
	const fleets =
		layers.systems
			? fleetsOf({
					civilian: layers.systems,
					state,
					project,
					width,
					height,
					nowMs,
				})
			: []
	const fleetEdges = new Map<number, number>()
	const markers: LabelBox[] = []
	for (const fleet of fleets) {
		const stars = FLEET_MOTION.powerStars(fleet.power)
		if (stars) text({
			ctx, text: stars, x: fleet.x, y: fleet.y - fleet.size,
			px: uiStarreach.map.badgePx, color: uiStarreach.map.depositTint, bold: true,
		})
		if (!fleet.item.moving) {
			fleetEdges.set(fleet.item.system, fleet.x + fleet.size)
			markers.push({
				id: fleet.item.system,
				x: fleet.x,
				y: fleet.y - (stars ? fleet.size / 2 : 0),
				width: Math.max(fleet.size + 2 * uiStarreach.map.badgeGapPx, stars.length * uiStarreach.map.badgePx),
				height: (stars ? 2 : 1) * fleet.size,
				priority: MAP_LABELS.PRIORITY_FLEET,
			})
		}
		const px = fleet.size + 2 * uiStarreach.map.badgeGapPx
		const x = fleet.x - px / 2
		const y = fleet.y - px / 2
		ctx.fillStyle = uiStarreach.map.markerInk
		ctx.beginPath()
		ctx.arc(fleet.x, fleet.y, px / 2, 0, Math.PI * 2)
		ctx.fill()
		icon({ ctx, x, y, px, color: fleet.fill, icon: fleet.role === "military" ? "warships" : ICONS.fleetIcon(fleet.role) })
	}
	drawBadges({ fleetEdges, camera, ctx, state, project, width, height })
	const empires = empireBoxes({ ctx, state, project, camera, width, height })
	for (const [index, box] of empires.entries()) {
		if (fleetEdges.has(state.anchors[index]!.system)) box.y -= STATIONARY_RADIUS_PX * 2 + uiStarreach.map.fleetMarkerMaxPx / 2
	}
	const systems = layers.systems
		? systemBoxes({ ctx, state, project, camera, width, height })
		: []
	const boxes = [...empires, ...systems].filter(
		(box) => !markers.some((area) => MAP_LABELS.overlaps(box, area)),
	)
	const visible = new Set(MAP_LABELS.cull({ boxes }))
	for (const box of boxes) {
		if (!visible.has(box.id)) continue
		if (box.id < 0) {
			const anchor = state.anchors.find(
				(entry) => entry.empire === -1 - box.id,
			)!
			text({
				ctx,
				text: state.map.empireNames[anchor.empire]!,
				x: box.x,
				y: box.y,
				px: empirePx(state, anchor),
				color: uiStarreach.map.textColor,
				bold: true,
			})
		} else {
			const rows = state.cache?.rows.get(box.id) ?? []
			const {
				yieldHeightPx: h,
				yieldIconPx: size,
				yieldTextPx: font,
				markerInk,
				textColor,
				yieldGapPx,
			} = uiStarreach.map
			let top = box.y + box.height / 2 - rows.length * h
			for (const row of rows) {
				const left = box.x - row.width / 2
				ctx.fillStyle = markerInk
				ctx.beginPath()
				ctx.roundRect(left, top, row.width, h, yieldGapPx)
				ctx.fill()
				for (const item of row.items) {
					icon({
						ctx,
						icon: item.icon,
						color: item.color,
						x: left + item.x,
						y: top + (h - size) / 2,
						px: size,
					})
					if (item.value) text({
						ctx,
						text: item.value,
						x: left + item.center,
						y: top + h / 2,
						px: font,
						color: textColor,
						bold: true,
					})
				}
				top += h
			}
			text({
				ctx,
				text: state.map.systemNames[box.id]!,
				x: box.x,
				y: box.y - rows.length * h / 2,
				px: uiStarreach.map.systemLabelPx,
				color:
					box.priority === MAP_LABELS.PRIORITY_CAPITAL
						? uiStarreach.map.textColor
						: uiStarreach.map.textMutedColor,
				bold: box.priority === MAP_LABELS.PRIORITY_CAPITAL,
			})
		}
	}
	for (const { x, y, size, members } of fleets) {
		const working = members.filter((item) => item.workPercent >= 0)
		for (const [index, item] of working.entries()) {
			const width = (size + 2 * uiStarreach.map.badgeGapPx) / working.length
			const left = x + (index - working.length / 2) * width
			const top = Math.round(y + size / 2 + 1)
			ctx.fillStyle = uiStarreach.map.markerInk
			ctx.fillRect(left, top - 1, width, 5)
			ctx.fillStyle = uiStarreach.map.haloColor
			ctx.fillRect(left + 1, top, width - 2, 3)
			ctx.fillStyle = FORMAT.workColor(item.role)
			ctx.fillRect(left + 1, top, (width - 2) * item.workPercent / 100, 3)
		}
	}
	const id = camera.hovered
	const pointer = camera.pointer
	const hovered =
		pointer &&
		fleets.findLast(
			(f) => Math.hypot(pointer.x - f.x, pointer.y - f.y) <= f.size / 2 + 3,
		)
	if (hovered || id >= 0) {
		const x = hovered?.x ?? project.x(state.map.positions[id * 2]!)
		const y = hovered?.y ?? project.y(state.map.positions[id * 2 + 1]!)
		const name = state.map.systemNames[id]!
		const data = state.input.badges
		const base = id * BADGE_STRIDE
		const seen = state.input.surveyed[id] === 1
		const { colonyTint, depositTint, textMutedColor } = uiStarreach.map
		const owner = state.input.systemOwner[id]!
		const lines = [{ value: name, color: "#eefaff" }]
		if (hovered && !hovered.item.moving) {
			const { members, power, item } = hovered
			lines[0] = { value: state.map.systemNames[item.system]! + " · " + CELLS.number(Math.round(power)) + " power", color: "#eefaff" }
			const count = Math.max(1, Math.floor((height - 110) / 19))
			for (const fleet of members.slice(0, count)) {
				const work = fleet.workPercent < 0 ? "" : " · " + fleet.workPercent + "%"
				const strength = fleet.power ? " · " + CELLS.number(Math.round(fleet.power)) + " power" : ""
				lines.push({
					value: FORMAT.empireName({ map: state.map, empire: fleet.empire }) + " · " +
						FORMAT.fleetTitle({ role: fleet.role, title: state.map.empireFleetNames[fleet.empire] ?? null }) + " #" + fleet.id + " · " + fleet.ships + (fleet.ships === 1 ? " ship" : " ships") + strength + work,
					color: state.empireCss[fleet.empire] ?? textMutedColor,
				})
			}
			if (members.length > count) lines.push({ value: "+" + (members.length - count) + " more fleets", color: textMutedColor })
		} else if (hovered) {
			const { item } = hovered
			lines[0] = {
				value: FORMAT.fleetTitle({ role: item.role, title: state.map.empireFleetNames[item.empire] ?? null }) + " #" + item.id,
				color: "#eefaff",
			}
			lines.push(
				{
					value: FORMAT.empireName({ map: state.map, empire: item.empire }),
					color: hovered.fill,
				},
				{
					value:
						item.ships +
						(item.ships === 1 ? " ship" : " ships") +
						(hovered.role === "military" ? " · " + Math.round(hovered.power) + " power" : ""),
					color: textMutedColor,
				},
				{
					value:
						state.map.systemNames[item.system]! +
						(item.moving ? " \u2192 " + state.map.systemNames[item.to] : ""),
					color: textMutedColor,
				},
			)
			if (item.workPercent >= 0)
				lines.push({
					value:
						(item.role === "survey" ? "Surveying " : "Construction ") +
						item.workPercent +
						"%",
					color: textMutedColor,
				})
		} else if (seen) {
			lines.push({ value: owner < 0 ? "Unclaimed" : state.map.empireNames[owner]!, color: textMutedColor })
			const details = [
				data[base] && data[base] + " settled",
				data[base + VIEWS.UNSETTLED] && data[base + VIEWS.UNSETTLED] + " habitable, unsettled",
				data[base + VIEWS.PRE_FTL] && data[base + VIEWS.PRE_FTL] + " pre-FTL",
				data[base + VIEWS.TERRAFORM] && data[base + VIEWS.TERRAFORM] + " terraforming " + (data[base + VIEWS.TERRAFORM] === 1 ? "candidate" : "candidates"),
				data[base + VIEWS.ENCLAVE] && "Enclave",
				data[base + VIEWS.WORMHOLE] && "Wormhole",
				data[base + VIEWS.NEBULA] && "Nebula",
				data[base + VIEWS.ARCHAEOLOGY] && "Dig sites " + data[base + VIEWS.ARCHAEOLOGY],
				data[base + VIEWS.ANOMALY] && "Anomalies " + data[base + VIEWS.ANOMALY],
				data[base + VIEWS.ARCHAEOLOGY_DONE] && "Finished dig sites " + data[base + VIEWS.ARCHAEOLOGY_DONE],
				data[base + VIEWS.ANOMALY_DONE] && "Finished anomalies " + data[base + VIEWS.ANOMALY_DONE],
			].filter(Boolean)
			if (details.length) lines.push({ value: details.join(" · "), color: colonyTint })
			lines.push({
				value:
					"Orbital deposits " +
					data[base + VIEWS.ORBITAL] +
					"  ·  Surface " +
					data[base + VIEWS.SURFACE],
				color: depositTint,
			})
			const names = VIEWS.resources.flatMap((key, index) => {
				const amount = VIEWS.resourceAmount({ data, base, index })
				return amount
					? [CELLS.resource(key) + " " + Number(amount.toFixed(2))]
					: []
			})
			for (let i = 0; i < names.length; i += 2)
				lines.push({
					value: names.slice(i, i + 2).join("  /  "),
					color: textMutedColor,
				})
		} else lines.push({ value: "Not surveyed", color: textMutedColor })
		const px = 13
		const w =
			Math.max(
				...lines.map((line) => widthOf({ ctx, state, text: line.value, px })),
			) + 26
		const h = lines.length * 19 + 16
		const left = Math.max(4, Math.min(x - w / 2, width - w - 4))
		const top = y < h + 84 ? y + 18 : y - h - 18
		ctx.lineWidth = 1.5
		ctx.strokeStyle = "#91ecff"
		ctx.beginPath()
		ctx.arc(x, y, 11, 0, Math.PI * 2)
		ctx.stroke()
		ctx.fillStyle = "#091325"
		ctx.beginPath()
		ctx.roundRect(left, top, w, h, 7)
		ctx.fill()
		ctx.stroke()
		lines.forEach((line, index) =>
			text({
				ctx,
				text: line.value,
				x: left + w / 2,
				y: top + 17 + index * 19,
				px,
				color: line.color,
				bold: index === 0,
			}),
		)
	}
}

function daysPerSecondOf({ speedIndex, paused }: PaceSource): number {
	return paused ? 0 : TICK.SPEEDS_DAYS_PER_SECOND[speedIndex]!
}

export const OVERLAY = {
	init,
	setView,
	pushDelta,
	setPace,
	animating,
	draw,
	daysPerSecondOf,
}
