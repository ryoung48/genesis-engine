import * as THREE from "three"
import { uiSigils } from "@/ui/components/tokens"
import { LABEL_OUTLINE_COLOR } from "@/ui/genesis/renderer/nation-label-overlay/constants"
import type { SigilTextureParams } from "@/ui/genesis/renderer/sigil-overlay/types"
import { SIGIL_GENERATOR } from "@/ui/heraldry/sigil/generator"
import { SIGIL_GEOMETRY } from "@/ui/heraldry/sigil/geometry"

export function renderSigilTexture({
	religion,
	family,
}: SigilTextureParams): THREE.CanvasTexture | null {
	const params = {
		seed: `religion:${religion}`,
		complexity: "regular" as const,
		root: "mixed",
	}
	const design = family
		? SIGIL_GENERATOR.family({ ...params, family })
		: SIGIL_GENERATOR.sample(params)
	const canvas = document.createElement("canvas")
	canvas.width = canvas.height = uiSigils.textureSize
	const ctx = canvas.getContext("2d")
	if (!ctx) return null
	const [x, y, size] = design.viewBox.split(" ").map(Number)
	const padding = uiSigils.textureSize * uiSigils.paddingFraction
	const contentSize = uiSigils.textureSize - padding * 2
	ctx.translate(padding, padding)
	ctx.scale(contentSize / size, contentSize / size)
	ctx.translate(-x, -y)
	ctx.lineCap = ctx.lineJoin = "round"
	function draw(multiplier: number) {
		for (const part of design.parts) {
			ctx.save()
			ctx.transform(...part.transform)
			ctx.lineWidth = (uiSigils.strokeWidth * multiplier) / part.scale
			ctx.stroke(
				new Path2D(
					SIGIL_GEOMETRY.path({ part, strokeWidth: uiSigils.strokeWidth }),
				),
			)
			ctx.restore()
		}
	}
	ctx.strokeStyle = new THREE.Color(LABEL_OUTLINE_COLOR).getStyle()
	draw(uiSigils.outlineWidthMultiplier)
	ctx.strokeStyle = uiSigils.glowColor
	ctx.shadowColor = uiSigils.glowColor
	ctx.shadowBlur = uiSigils.textureSize * uiSigils.glowBlurFraction
	ctx.globalAlpha = uiSigils.glowOpacity
	draw(1)
	ctx.shadowBlur = uiSigils.textureSize * uiSigils.innerGlowBlurFraction
	ctx.globalAlpha = 1
	draw(1)
	ctx.shadowBlur = 0
	ctx.strokeStyle = uiSigils.coreColor
	draw(1)
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	return texture
}
