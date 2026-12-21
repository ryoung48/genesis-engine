import type { CoreParams } from "./types"

export const palette = [
	"#586eff",
	"#518dd9",
	"#a150ba",
	"#4aa4bc",
	"#ffe6bb",
	"#ff9763",
	"#bcd6ff",
]

export function galaxySprites() {
	return palette.map((color) => {
		const sprite = document.createElement("canvas")
		sprite.width = sprite.height = 128
		const brush = sprite.getContext("2d")!
		const glow = brush.createRadialGradient(64, 64, 0, 64, 64, 64)
		glow.addColorStop(0, color)
		glow.addColorStop(0.28, color + "77")
		glow.addColorStop(1, color + "00")
		brush.fillStyle = glow
		brush.fillRect(0, 0, 128, 128)
		return sprite
	})
}

export function drawCore({ ctx, scale }: CoreParams) {
	const light = ctx.createRadialGradient(0, 0, 0, 0, 0, scale * 0.16)
	light.addColorStop(0, "#fffde9")
	light.addColorStop(0.055, "#fff2c7")
	light.addColorStop(0.16, "#ffb46dc9")
	light.addColorStop(0.34, "#ff825780")
	light.addColorStop(0.62, "#a24d7d39")
	light.addColorStop(1, "#38287500")
	ctx.globalAlpha = 1
	ctx.fillStyle = light
	ctx.fillRect(-scale / 2, -scale / 2, scale, scale)
}
