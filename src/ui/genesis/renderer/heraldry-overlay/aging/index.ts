import * as THREE from "three"
import { HASH } from "@/model/shared/random/hash"
import { uiParchment } from "@/ui/components/tokens"

const style = uiParchment.heraldry
const LUMA = [0.2126, 0.7152, 0.0722]
const WEAR_SEED = 11
/** Speckles of worn paint are this many pixels wide. */
const WEAR_PX = 2

const channels = (color: string) =>
	new THREE.Color(color).convertLinearToSRGB().toArray()

/** Turns bright arms into faded paint on paper: muted, worn in specks, black softened to ink, hatched on the right. */
function apply(canvas: HTMLCanvasElement): void {
	const context = canvas.getContext("2d")
	if (!context) return
	const { width, height } = canvas
	const image = context.getImageData(0, 0, width, height)
	const { data } = image
	const paper = channels(uiParchment.tint)
	const ink = channels(style.ink)
	const spacing = style.hatchSpacing * width
	for (let y = 0; y < height; y++)
		for (let x = 0; x < width; x++) {
			const at = 4 * (y * width + x)
			if (data[at + 3] === 0) continue
			const luma = LUMA.reduce(
				(sum, weight, k) => sum + (weight * data[at + k]) / 255,
				0,
			)
			const wear =
				style.wear *
				HASH.unit({
					seed: WEAR_SEED,
					channel: Math.floor(y / WEAR_PX),
					salt: Math.floor(x / WEAR_PX),
				})
			const hatched =
				x > style.hatchStart * width &&
				(x + y) % spacing < style.hatchWidth * width
			for (let k = 0; k < 3; k++) {
				const muted = luma + (data[at + k] / 255 - luma) * style.saturation
				const painted = ink[k] + (paper[k] - ink[k]) * muted
				const worn = painted + (paper[k] - painted) * wear
				const drawn = hatched
					? worn + (ink[k] - worn) * style.hatchStrength
					: worn
				data[at + k] = 255 * drawn
			}
		}
	context.putImageData(image, 0, 0)
}

export const HERALDRY_AGING = { apply }
