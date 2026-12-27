import * as THREE from "three"
import type { Text } from "troika-three-text"
import { HERALDRY_PAINTER } from "@/ui/genesis/renderer/heraldry-overlay/painter"
import type {
	CreateHeraldryOverlayParams,
	HeraldryOverlayUpdate,
	HeraldryPlacement,
	NationArms,
} from "@/ui/genesis/renderer/heraldry-overlay/types"
import { LABEL_SYMBOL_OVERLAY } from "@/ui/genesis/renderer/label-symbol-overlay"
import { SCRIPT_BLOCK_HEIGHT_FACTOR } from "@/ui/genesis/renderer/nation-script-overlay"
import { HERALDRY_NATION } from "@/ui/heraldry/nation"
import { HERALDRY_SHIELD } from "@/ui/heraldry/shield"

const STYLE = {
	heightInFontSizes: 1.5,
	gapInFontSizes: 0.35,
}
// Each batch costs a redraw, so batches grow after the first.
const FIRST_BATCH = 24
const LARGEST_BATCH = 96

function nationLabels(groups: HeraldryOverlayUpdate["groups"]): Text[] {
	return groups
		.flatMap((group) => group?.children ?? [])
		.filter((child) => child.userData.nationIdx !== undefined) as Text[]
}

function textureOf(image: ImageData): THREE.Texture {
	const texture = new THREE.Texture(image)
	texture.colorSpace = THREE.SRGBColorSpace
	texture.needsUpdate = true
	return texture
}

const designOf = ({ name, shape }: NationArms) => `${name}|${shape}`

// A nation whose colour or paper changes keeps its last shield until the new one is ready.
function create({ requestRender }: CreateHeraldryOverlayParams) {
	const symbols = LABEL_SYMBOL_OVERLAY.create()
	const finished = new Map<string, ImageData>()
	const latest = new Map<string, string>()
	let painter: ReturnType<typeof HERALDRY_PAINTER.create> | null = null
	let placement: HeraldryPlacement | null = null
	let queue: NationArms[] = []
	let working: Promise<void> | null = null
	let disposed = false

	function shownKey(arms: NationArms): string | undefined {
		return finished.has(arms.key) ? arms.key : latest.get(designOf(arms))
	}

	function prune(arms: readonly NationArms[]) {
		const kept = new Set(
			arms.flatMap((entry) => [entry.key, shownKey(entry) ?? entry.key]),
		)
		for (const key of finished.keys()) if (!kept.has(key)) finished.delete(key)
		for (const [design, key] of latest)
			if (!finished.has(key)) latest.delete(design)
		symbols.prepare(kept)
	}

	function place({ update, arms }: HeraldryPlacement) {
		const { groups, shape, showHeraldry, showNames, showScript } = update
		const missing = new Map<string, { arms: NationArms; height: number }>()
		prune(arms)
		for (const label of showHeraldry ? nationLabels(groups) : []) {
			const entry = arms[label.userData.nationIdx]
			if (!entry?.name) continue
			const height = label.userData.heraldryFontSize * STYLE.heightInFontSizes
			if (!finished.has(entry.key) && !missing.has(entry.key))
				missing.set(entry.key, { arms: entry, height })
			const key = shownKey(entry)
			const image = key && finished.get(key)
			if (!key || !image) continue
			const scriptBlock =
				showScript && showNames
					? label.fontSize * SCRIPT_BLOCK_HEIGHT_FACTOR
					: 0
			symbols.attach({
				label,
				key,
				render: () => textureOf(image),
				width: height * HERALDRY_SHIELD.aspect(shape),
				height,
				y: showNames
					? -height / 2 - label.fontSize * STYLE.gapInFontSizes - scriptBlock
					: height / 2,
			})
		}
		queue = [...missing.values()]
			.sort((a, b) => b.height - a.height)
			.map((entry) => entry.arms)
	}

	async function paintQueue() {
		painter ??= HERALDRY_PAINTER.create()
		try {
			let size = FIRST_BATCH
			while (queue.length > 0) {
				const batch = queue.slice(0, size)
				size = Math.min(size * 2, LARGEST_BATCH)
				const images = await painter.paint(batch)
				if (disposed || !placement) return
				for (const [index, arms] of batch.entries()) {
					finished.set(arms.key, images[index])
					latest.set(designOf(arms), arms.key)
				}
				place(placement)
				requestRender()
			}
		} finally {
			working = null
		}
	}

	function update(next: HeraldryOverlayUpdate) {
		const { groups, names, colors, shape, showNames, parchment } = next
		if (!showNames)
			for (const label of nationLabels(groups)) {
				label.text = ""
				label.sync()
			}
		placement = {
			update: next,
			arms: names.map((name, index) => {
				const hue = HERALDRY_NATION.hue({ colors, index })
				const key = `${name}|${hue}|${shape}|${parchment}`
				return { key, name, hue, shape, parchment }
			}),
		}
		place(placement)
		if (queue.length > 0) working ??= paintQueue()
	}

	function finish(): Promise<void> {
		return working ?? Promise.resolve()
	}

	function dispose() {
		disposed = true
		painter?.terminate()
		symbols.dispose()
	}

	return { update, finish, dispose }
}

export const HERALDRY_OVERLAY = { create }
