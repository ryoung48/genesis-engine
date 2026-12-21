import { drawCore, galaxySprites, palette } from "../galaxy-light"
import React, { useEffect, useRef } from "react"
import { RNG } from "@/model/shared/random/rng"
import { TABLES } from "@/model/starreach/tables"
import type { DrawParams, PreviewProps } from "./types"

function draw({ canvas, shape, seed, compact }: DrawParams) {
	const ctx = canvas.getContext("2d")
	if (!ctx) return
	const random = RNG.createStringRng({ seed: seed || "starreach" }).random
	const arms =
		TABLES.galaxyShapes().shapes.find((row) => row.id === shape)?.numArms ?? 1
	const spiral = shape.startsWith("spiral")
	const size = canvas.width
	const tau = Math.PI * 2
	const noise = () => random() + random() + random() + random() - 2
	ctx.resetTransform()
	ctx.clearRect(0, 0, size, size)
	ctx.translate(size / 2, size / 2)
	ctx.scale(size / 2, size / 2)
	ctx.rotate(compact ? -0.45 : -0.38)
	ctx.scale(1, compact ? 0.85 : 0.69)
	ctx.globalCompositeOperation = "lighter"
	const sprites = galaxySprites()
	const count = compact ? 2200 : 100000
	for (let i = 0; i < count; i++) {
		const dust = i < count * 0.11
		const ring = shape === "ring" || (shape === "cartwheel" && random() < 0.6)
		const r = ring ? 0.69 + noise() * 0.075 : random() ** 0.82 * 0.93
		let a = (Math.floor(random() * arms) * tau) / arms
		if (spiral) a += 6.4 * Math.log(1 + 1.65 * r) - 1.75
		if (shape === "starburst") a += noise() * 0.38 + 0.65 * r
		if (shape === "bar") a += Math.max(0, r - 0.46) * 5
		if (ring || shape === "elliptical" || random() < 0.25) a = random() * tau
		const spread = (0.052 + 0.1 * r) * (random() < 0.78 ? 0.66 : 1.9)
		const x = r * Math.cos(a) + noise() * spread
		const y =
			(r * Math.sin(a) + noise() * spread) * (shape === "elliptical" ? 0.65 : 1)
		const warm = r < 0.24 && random() > r * 4
		const color = warm ? (random() < 0.72 ? 4 : 5) : Math.floor(random() ** 1.7 * 4)
		if (dust) {
			const radius = (compact ? 0.13 : 0.085) * (0.25 + random())
			ctx.globalAlpha = compact ? 0.11 : 0.012
			ctx.drawImage(
				sprites[color]!,
				x - radius,
				y - radius,
				radius * 2,
				radius * 2,
			)
		} else {
			const bright = random() ** 8
			const dot = compact ? 0.011 + bright * 0.021 : 0.00085 + bright * 0.0026
			ctx.fillStyle = palette[bright > 0.72 ? 6 : color]!
			ctx.globalAlpha =
				(compact ? 0.5 : 0.28) * (0.3 + bright) * Math.min(1, (1 - r) * 4)
			ctx.fillRect(x, y, dot, dot)
			if (!compact && bright > 0.955) {
				const radius = 0.009 + random() ** 6 * 0.016
				ctx.globalAlpha = 0.58
				ctx.drawImage(
					sprites[color]!,
					x - radius,
					y - radius,
					radius * 2,
					radius * 2,
				)
				ctx.fillStyle = "#fff"
				ctx.fillRect(x - 0.0015, y - 0.002, 0.003, 0.004)
			}
		}
	}
	ctx.globalCompositeOperation = "source-over"
	if (shape !== "ring") drawCore({ ctx, scale: 2.4 })
}

export const Preview = React.memo(({ shape, seed, compact }: PreviewProps) => {
	const ref = useRef<HTMLCanvasElement>(null)
	useEffect(() => {
		const canvas = ref.current
		if (!canvas) return
		const timer = window.setTimeout(
			() => draw({ canvas, shape, seed, compact }),
			compact ? 0 : 90,
		)
		return () => window.clearTimeout(timer)
	}, [shape, seed, compact])
	const size = compact ? 112 : 1700
	return <canvas ref={ref} width={size} height={size} aria-hidden="true" />
})
