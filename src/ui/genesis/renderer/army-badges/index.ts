import * as THREE from "three"
import { formatCount } from "@/ui/components/format-count"
import { ARMY_ICON_PATHS } from "@/ui/components/primitives/icons/army-icon-paths"
import { SWORD_CROSS_ICON_PATH } from "@/ui/components/primitives/icons/sword-cross-icon-path"
import {
	uiArmyMarkers as army,
	uiWeatherBadges as style,
} from "@/ui/components/tokens"
import type {
	ArmyBadge,
	ArmyStack,
	ArmySwatch,
	BadgeParams,
	BadgeWidthParams,
	DrawColumnParams,
	DrawStackParams,
	IconParams,
	PillParams,
	PlaceParams,
	SwatchParams,
} from "@/ui/genesis/renderer/army-badges/types"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { SCREEN_OVERLAY } from "@/ui/genesis/renderer/screen-overlay"
import type { ArmyOverlayData } from "@/ui/genesis/renderer/types"

const COPIES = [-1, 0, 1]

function swatch({ nation, rebel, data }: SwatchParams): ArmySwatch {
	const color = data.colors.get(nation) ?? army.fallbackColor
	return {
		color: rebel
			? army.rebelSwatch
			: `rgb(${color[0]}, ${color[1]}, ${color[2]})`,
		outlined: rebel,
	}
}

function badge({ realms, count, losses, icon, data }: BadgeParams): ArmyBadge {
	return {
		swatches: realms
			.slice(0, army.maxSwatches)
			.map((realm) => swatch({ ...realm, data })),
		more:
			realms.length > army.maxSwatches
				? `+${realms.length - army.maxSwatches}`
				: "",
		count: formatCount(count),
		losses: losses >= 1 ? `−${formatCount(losses)}` : "",
		icon,
	}
}

function place({ stacks, unit, theatre, center, badge: item }: PlaceParams) {
	const engaged = unit.site >= 0
	const key = engaged
		? `${theatre}:${unit.site}`
		: `at:${unit.position.join(",")}`
	let stack = stacks.get(key)
	if (!stack) {
		stack = {
			position: unit.position,
			engaged,
			clash: false,
			center: SWORD_CROSS_ICON_PATH,
			left: [],
			right: [],
		}
		stacks.set(key, stack)
	}
	stack.clash = stack.clash || unit.state === "fighting"
	if (center !== SWORD_CROSS_ICON_PATH) stack.center = center
	const column = engaged && unit.role === "defending" ? stack.right : stack.left
	column.push(item)
}

function build(data: ArmyOverlayData): ArmyStack[] {
	const stacks = new Map<string, ArmyStack>()
	for (const unit of data.armies) {
		if (unit.soldiers < 1) continue
		const attacking =
			unit.role === "none"
				? unit.side === "attacker"
				: unit.role === "attacking"
		place({
			stacks,
			unit,
			theatre: unit.afloat ? "sea" : "land",
			center: unit.phase > 0 ? ARMY_ICON_PATHS.castle : SWORD_CROSS_ICON_PATH,
			badge: badge({
				realms: [unit, ...unit.allies],
				count: unit.soldiers,
				losses: unit.losses,
				icon: attacking ? ARMY_ICON_PATHS.sword : ARMY_ICON_PATHS.shield,
				data,
			}),
		})
	}
	for (const unit of data.fleets)
		place({
			stacks,
			unit,
			theatre: "sea",
			center:
				unit.state === "blockading"
					? ARMY_ICON_PATHS.lock
					: SWORD_CROSS_ICON_PATH,
			badge: badge({
				realms: [unit],
				count: unit.ships,
				losses: unit.losses,
				icon: ARMY_ICON_PATHS.ship,
				data,
			}),
		})
	for (const unit of data.raids) {
		if (unit.soldiers < 1) continue
		const party = {
			stacks,
			unit,
			theatre: `raid ${unit.raidId}`,
			center:
				unit.success && unit.site >= 0
					? ARMY_ICON_PATHS.fire
					: SWORD_CROSS_ICON_PATH,
		}
		const realms = [{ nation: unit.nation, rebel: false }]
		place({
			...party,
			badge: badge({
				realms,
				count: unit.soldiers,
				losses: unit.losses,
				icon:
					unit.role === "attacking"
						? ARMY_ICON_PATHS.torch
						: ARMY_ICON_PATHS.shield,
				data,
			}),
		})
		if (unit.ships > 0)
			place({
				...party,
				badge: badge({
					realms,
					count: unit.ships,
					losses: 0,
					icon: ARMY_ICON_PATHS.ship,
					data,
				}),
			})
	}
	return [...stacks.values()]
}

function columnHeight(count: number): number {
	return count * style.heightPx + Math.max(0, count - 1) * army.rowGapPx
}

function badgeWidth({ context, badge: item }: BadgeWidthParams): number {
	return (
		style.paddingPx * 2 +
		item.swatches.length * style.swatchPx +
		(item.swatches.length - 1) * army.swatchGapPx +
		style.gapPx +
		(item.more ? context.measureText(item.more).width + style.gapPx : 0) +
		context.measureText(item.count).width +
		(item.losses ? style.gapPx + context.measureText(item.losses).width : 0) +
		style.gapPx +
		army.iconPx
	)
}

const paths = new Map<string, Path2D>()

function iconPath(d: string): Path2D {
	let path = paths.get(d)
	if (!path) {
		path = new Path2D(d)
		paths.set(d, path)
	}
	return path
}

function drawIcon({ context, path, x, y, size, color }: IconParams) {
	context.save()
	context.translate(x - size / 2, y - size / 2)
	context.scale(size / 24, size / 24)
	context.fillStyle = color
	context.fill(path)
	context.restore()
}

function pill({ context, left, top, width }: PillParams) {
	context.beginPath()
	context.roundRect(left, top, width, style.heightPx, style.radiusPx)
	context.fillStyle = style.background
	context.fill()
	context.strokeStyle = style.border
	context.lineWidth = 1
	context.stroke()
}

function drawColumn({ context, badges, x, y, align }: DrawColumnParams) {
	let top = y - columnHeight(badges.length) / 2
	for (const item of badges) {
		const width = badgeWidth({ context, badge: item })
		const left =
			align === "left" ? x : align === "right" ? x - width : x - width / 2
		const middle = top + style.heightPx / 2
		pill({ context, left, top, width })
		let cursor = left + style.paddingPx
		for (const tile of item.swatches) {
			context.fillStyle = tile.color
			context.fillRect(
				cursor,
				middle - style.swatchPx / 2,
				style.swatchPx,
				style.swatchPx,
			)
			if (tile.outlined) {
				context.strokeStyle = style.text
				context.strokeRect(
					cursor + 0.5,
					middle - style.swatchPx / 2 + 0.5,
					style.swatchPx - 1,
					style.swatchPx - 1,
				)
			}
			cursor += style.swatchPx + army.swatchGapPx
		}
		cursor += style.gapPx - army.swatchGapPx
		context.fillStyle = style.text
		if (item.more) {
			context.fillText(item.more, cursor, middle)
			cursor += context.measureText(item.more).width + style.gapPx
		}
		context.fillStyle = style.text
		context.fillText(item.count, cursor, middle)
		if (item.losses) {
			cursor += context.measureText(item.count).width + style.gapPx
			context.fillStyle = army.lossText
			context.fillText(item.losses, cursor, middle)
			cursor += context.measureText(item.losses).width + style.gapPx
		} else cursor += context.measureText(item.count).width + style.gapPx
		drawIcon({
			context,
			path: iconPath(item.icon),
			x: cursor + army.iconPx / 2,
			y: middle,
			size: army.iconPx,
			color: style.text,
		})
		top += style.heightPx + army.rowGapPx
	}
}

function create(ctx: GenesisContext) {
	const overlay = SCREEN_OVERLAY.create(ctx)
	const point = new THREE.Vector3()
	let source: ArmyOverlayData | null = null
	let current: ArmyStack[] = []

	function drawStack({ frame, stack, copy }: DrawStackParams) {
		const { context, width, height, project } = frame
		point.set(...stack.position)
		const screen = project({ point, copy })
		if (
			!screen ||
			screen.x < 0 ||
			screen.y < 0 ||
			screen.x > width ||
			screen.y > height
		)
			return
		if (!stack.engaged) {
			drawColumn({
				context,
				badges: stack.left,
				x: screen.x,
				y: screen.y,
				align: "center",
			})
			return
		}
		const half = army.centerPx / 2 + army.sideGapPx
		drawColumn({
			context,
			badges: stack.left,
			x: screen.x - half,
			y: screen.y,
			align: "right",
		})
		drawColumn({
			context,
			badges: stack.right,
			x: screen.x + half,
			y: screen.y,
			align: "left",
		})
		context.beginPath()
		context.arc(screen.x, screen.y, army.centerPx / 2, 0, Math.PI * 2)
		context.fillStyle = style.background
		context.fill()
		drawIcon({
			context,
			path: iconPath(stack.center),
			x: screen.x,
			y: screen.y,
			size: army.clashIconPx,
			color: stack.clash ? army.clashColor : style.text,
		})
	}

	function draw() {
		const frame = overlay.begin()
		const data = ctx.armiesData
		if (!frame || !data) return
		if (source !== data) {
			source = data
			current = build(data)
		}
		frame.context.font = style.font
		frame.context.textAlign = "left"
		frame.context.textBaseline = "middle"
		for (const stack of current)
			for (const copy of frame.map ? COPIES : [0])
				drawStack({ frame, stack, copy })
	}

	return { draw, dispose: overlay.dispose }
}

export const ARMY_BADGES = { create }
