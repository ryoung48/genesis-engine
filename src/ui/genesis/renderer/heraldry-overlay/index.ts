import * as THREE from "three"
import type { Text } from "troika-three-text"
import { HERALDRY_AGING } from "@/ui/genesis/renderer/heraldry-overlay/aging"
import type {
	HeraldryOverlayUpdate,
	TextureParams,
} from "@/ui/genesis/renderer/heraldry-overlay/types"
import { LABEL_SYMBOL_OVERLAY } from "@/ui/genesis/renderer/label-symbol-overlay"
import { SCRIPT_BLOCK_HEIGHT_FACTOR } from "@/ui/genesis/renderer/nation-script-overlay"
import { HERALDRY_NATION } from "@/ui/heraldry/nation"
import { HERALDRY_SHIELD } from "@/ui/heraldry/shield"

const STYLE = {
	textureSize: 128,
	heightInFontSizes: 1.5,
	gapInFontSizes: 0.35,
}

function renderTexture({
	name,
	hue,
	shape,
	parchment,
}: TextureParams): THREE.CanvasTexture | null {
	const canvas = HERALDRY_NATION.render({
		name,
		hue,
		shape,
		width: STYLE.textureSize,
	})
	if (!canvas) return null
	if (parchment) HERALDRY_AGING.apply(canvas)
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
		parchment,
	}: HeraldryOverlayUpdate) {
		const hues = names.map((_, index) => HERALDRY_NATION.hue({ colors, index }))
		const keyFor = (index: number) =>
			`${names[index]}|${hues[index]}|${shape}|${parchment}`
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
					render: () =>
						renderTexture({ name, hue: hues[index], shape, parchment }),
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

export const HERALDRY_OVERLAY = { create }
