import * as THREE from "three"
import type { Text } from "troika-three-text"
import type {
	HeraldryOverlayUpdate,
	NationHueParams,
	TextureParams,
} from "@/ui/genesis/renderer/heraldry-overlay/types"
import { LABEL_SYMBOL_OVERLAY } from "@/ui/genesis/renderer/label-symbol-overlay"
import { SCRIPT_BLOCK_HEIGHT_FACTOR } from "@/ui/genesis/renderer/nation-script-overlay"
import { HERALDRY_SHIELD } from "@/ui/heraldry/shield"
import type { HeraldryShape } from "@/ui/heraldry/shield/types"
import { FLAG_GENERATOR } from "@/ui/heraldry/simple"

const HUE_BUCKET_DEGREES = 15
const MIN_NATION_CHROMA = 0.08
const FLAG_TECH_LEVEL = 5

const STYLE = {
	textureSize: 128,
	heightInFontSizes: 1.5,
	gapInFontSizes: 0.35,
}

function nationHue({ colors, index }: NationHueParams): number | null {
	if (!colors || colors.length < (index + 1) * 3) return null
	const r = colors[index * 3]
	const g = colors[index * 3 + 1]
	const b = colors[index * 3 + 2]
	if (Math.max(r, g, b) - Math.min(r, g, b) < MIN_NATION_CHROMA) return null
	const hsl = { h: 0, s: 0, l: 0 }
	new THREE.Color()
		.setRGB(r, g, b, THREE.SRGBColorSpace)
		.getHSL(hsl, THREE.SRGBColorSpace)
	return (
		(Math.round((hsl.h * 360) / HUE_BUCKET_DEGREES) * HUE_BUCKET_DEGREES) % 360
	)
}

function shapeForTechLevel(techLevel: number | undefined): HeraldryShape {
	return techLevel !== undefined && techLevel >= FLAG_TECH_LEVEL
		? "flag"
		: "shield"
}

function renderTexture({
	name,
	hue,
	shape,
}: TextureParams): THREE.CanvasTexture | null {
	const canvas = FLAG_GENERATOR.render({
		design: FLAG_GENERATOR.sample({ seed: name, pattern: "map", hue }),
		width: STYLE.textureSize,
		shape,
	})
	if (!canvas) return null
	const texture = new THREE.CanvasTexture(canvas)
	texture.colorSpace = THREE.SRGBColorSpace
	return texture
}

function create() {
	const symbols = LABEL_SYMBOL_OVERLAY.create()

	function update({
		groups,
		names,
		colors,
		shape,
		showHeraldry,
		showNames,
		showScript,
	}: HeraldryOverlayUpdate) {
		const hues = names.map((_, index) => nationHue({ colors, index }))
		const keyFor = (index: number) => `${names[index]}|${hues[index]}|${shape}`
		const activeKeys = new Set(names.map((_, index) => keyFor(index)))
		symbols.prepare(activeKeys)
		for (const group of groups) {
			if (!group) continue
			for (const child of group.children) {
				if (child.userData.nationIdx === undefined) continue
				const label = child as Text
				const index: number = label.userData.nationIdx
				const name = names[index]
				if (!showNames) {
					label.text = ""
					label.sync()
				}
				if (!showHeraldry || !name) continue
				const key = keyFor(index)
				const height = label.userData.heraldryFontSize * STYLE.heightInFontSizes
				const scriptBlock =
					showScript && showNames
						? label.fontSize * SCRIPT_BLOCK_HEIGHT_FACTOR
						: 0
				symbols.attach({
					label,
					key,
					render: () => renderTexture({ name, hue: hues[index], shape }),
					width: height * HERALDRY_SHIELD.aspect(shape),
					height,
					y: showNames
						? -height / 2 - label.fontSize * STYLE.gapInFontSizes - scriptBlock
						: height / 2,
				})
			}
		}
	}

	return { update, dispose: symbols.dispose }
}

export const HERALDRY_OVERLAY = { create, shapeForTechLevel }
