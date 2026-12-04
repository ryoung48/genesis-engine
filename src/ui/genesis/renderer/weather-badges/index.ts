import * as THREE from "three"
import { uiWeatherBadges as style } from "@/ui/components/tokens"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { SCREEN_OVERLAY } from "@/ui/genesis/renderer/screen-overlay"
import type {
	DrawBadgeParams,
	PlacedBadge,
} from "@/ui/genesis/renderer/weather-badges/types"
import type { WeatherBadge } from "@/ui/genesis/shared/weather-display/types"

const COPIES = [-1, 0, 1]

function priority(province: number): number {
	return Math.imul(province + 1, 2654435761) >>> 0
}

function overlaps(a: PlacedBadge, b: PlacedBadge): boolean {
	return (
		a.left < b.right + style.spacingPx &&
		b.left < a.right + style.spacingPx &&
		a.top < b.bottom + style.spacingPx &&
		b.top < a.bottom + style.spacingPx
	)
}

function badgeWidth(textWidth: number): number {
	return (
		style.paddingPx * 2 +
		style.swatchPx +
		style.gapPx * 2 +
		textWidth +
		style.iconPx
	)
}

function create(ctx: GenesisContext) {
	const overlay = SCREEN_OVERLAY.create(ctx)
	const paths = new Map<string, Path2D>()
	const widths = new Map<string, number>()
	let source: WeatherBadge[] | null = null
	let ordered: WeatherBadge[] = []

	function path(d: string): Path2D {
		let shape = paths.get(d)
		if (!shape) {
			shape = new Path2D(d)
			paths.set(d, shape)
		}
		return shape
	}

	function drawBadge({
		context,
		badge,
		left,
		top,
		textWidth,
	}: DrawBadgeParams) {
		const width = badgeWidth(textWidth)
		const middle = top + style.heightPx / 2
		context.beginPath()
		context.roundRect(left, top, width, style.heightPx, style.radiusPx)
		context.fillStyle = style.background
		context.fill()
		context.strokeStyle = style.border
		context.stroke()
		let x = left + style.paddingPx
		context.fillStyle = badge.swatch
		context.fillRect(
			x,
			middle - style.swatchPx / 2,
			style.swatchPx,
			style.swatchPx,
		)
		x += style.swatchPx + style.gapPx
		context.fillStyle = style.text
		context.fillText(badge.temperature, x, middle)
		x += textWidth + style.gapPx
		context.save()
		context.translate(x, middle - style.iconPx / 2)
		context.scale(style.iconPx / 24, style.iconPx / 24)
		context.fillStyle = badge.iconColor
		context.fill(path(badge.icon))
		context.restore()
	}

	function draw() {
		const frame = overlay.begin()
		const badges = ctx.weatherBadges
		if (!frame || !badges?.length) return
		const { context, width, height, map, project } = frame
		if (source !== badges) {
			source = badges
			ordered = [...badges].sort(
				(a, b) => priority(a.province) - priority(b.province),
			)
		}
		context.font = style.font
		context.textAlign = "left"
		context.textBaseline = "middle"
		context.lineWidth = 1
		const placed: PlacedBadge[] = []
		const point = new THREE.Vector3()
		for (const badge of ordered) {
			let textWidth = widths.get(badge.temperature)
			if (textWidth === undefined) {
				textWidth = context.measureText(badge.temperature).width
				widths.set(badge.temperature, textWidth)
			}
			const lat = THREE.MathUtils.degToRad(badge.latitude)
			const lon = THREE.MathUtils.degToRad(badge.longitude)
			for (const copy of map ? COPIES : [0]) {
				point.set(
					Math.cos(lat) * Math.cos(lon),
					Math.cos(lat) * Math.sin(lon),
					Math.sin(lat),
				)
				const screen = project({ point, copy })
				if (!screen) continue
				const w = badgeWidth(textWidth)
				const rect = {
					left: screen.x - w / 2,
					top: screen.y - style.heightPx / 2,
					right: screen.x + w / 2,
					bottom: screen.y + style.heightPx / 2,
				}
				if (
					rect.left < style.edgePx ||
					rect.top < style.edgePx ||
					rect.right > width - style.edgePx ||
					rect.bottom > height - style.edgePx ||
					placed.some((other) => overlaps(rect, other))
				)
					continue
				placed.push(rect)
				drawBadge({ context, badge, left: rect.left, top: rect.top, textWidth })
			}
		}
	}

	return { draw, dispose: overlay.dispose }
}

export const WEATHER_BADGES = { create }
