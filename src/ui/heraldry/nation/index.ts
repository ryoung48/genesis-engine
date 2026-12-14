import * as THREE from "three"
import type {
	NationArmsParams,
	NationHueParams,
} from "@/ui/heraldry/nation/types"
import type { HeraldryShape } from "@/ui/heraldry/shield/types"
import { FLAG_GENERATOR } from "@/ui/heraldry/simple"

const HUE_BUCKET_DEGREES = 15
const MIN_NATION_CHROMA = 0.08
const FLAG_TECH_LEVEL = 5

function hue({ colors, index }: NationHueParams): number | null {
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

function render({
	name,
	hue,
	shape,
	width,
}: NationArmsParams): HTMLCanvasElement | null {
	return FLAG_GENERATOR.render({
		design: FLAG_GENERATOR.sample({ seed: name, pattern: "map", hue }),
		width,
		shape,
	})
}

export const HERALDRY_NATION = { hue, shapeForTechLevel, render }
