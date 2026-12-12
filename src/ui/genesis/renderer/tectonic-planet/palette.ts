import * as THREE from "three"
import { RNG } from "@/model/shared/random/rng"
import type {
	TectonicPalette,
	TectonicPaletteColors,
	TectonicPaletteColorsInput,
	TectonicPaletteInput,
	TectonicPaletteKind,
} from "@/ui/genesis/renderer/tectonic-planet/types"

const FLORA_HUE_SHIFTS = [0.3, 0.45, 0.55, 0.68, 0.8] as const
const OCEAN_HUE_SHIFTS = [0.28, 0.4, 0.5, 0.58, 0.72, -0.18] as const
const DESERT_HUES = [0.03, 0.08, 0.13, 0.75, 0.95, 0.5] as const
const SKY_HUES = [0.5, 0.56, 0.6, 0.64, 0.7, 0.78] as const
const STORM_COUNT = 6

function wrapHue(hue: number): number {
	return ((hue % 1) + 1) % 1
}

function hsl(color: { h: number; s: number; l: number }): THREE.Color {
	return new THREE.Color().setHSL(
		wrapHue(color.h),
		color.s,
		color.l,
		THREE.SRGBColorSpace,
	)
}

function alienColors(input: TectonicPaletteColorsInput): TectonicPaletteColors {
	const { rng, swatchHue } = input
	const floraHue =
		swatchHue + rng.choice(FLORA_HUE_SHIFTS) + rng.uniform(-0.04, 0.04)
	const floraSaturation = rng.uniform(0.6, 0.9)
	const oceanHue = floraHue + rng.choice(OCEAN_HUE_SHIFTS)
	const desertHue = rng.choice(DESERT_HUES) + rng.uniform(-0.03, 0.03)
	const skyHue = rng.choice(SKY_HUES) + rng.uniform(-0.02, 0.02)
	return {
		oceanDeep: hsl({
			h: oceanHue,
			s: rng.uniform(0.35, 0.6),
			l: rng.uniform(0.18, 0.26),
		}),
		oceanShallow: hsl({
			h: oceanHue + 0.03,
			s: rng.uniform(0.35, 0.6),
			l: 0.45,
		}),
		reef: hsl({ h: oceanHue - 0.05, s: 0.45, l: 0.5 }),
		floraDeep: hsl({
			h: floraHue,
			s: floraSaturation,
			l: rng.uniform(0.22, 0.3),
		}),
		floraBright: hsl({ h: floraHue + 0.04, s: floraSaturation, l: 0.46 }),
		desert: hsl({
			h: desertHue,
			s: rng.uniform(0.25, 0.5),
			l: rng.uniform(0.5, 0.62),
		}),
		desertAlt: hsl({ h: desertHue + 0.06, s: 0.35, l: 0.36 }),
		rock: hsl({ h: desertHue - 0.04, s: 0.1, l: 0.36 }),
		highland: hsl({
			h: desertHue + 0.02,
			s: rng.uniform(0.35, 0.6),
			l: rng.uniform(0.58, 0.7),
		}),
		ice: hsl({ h: oceanHue, s: 0.25, l: 0.9 }),
		sky: hsl({ h: skyHue, s: 0.7, l: 0.62 }),
		cloud: hsl({ h: skyHue + 0.5, s: 0.18, l: 0.94 }),
		hazeStrength: rng.uniform(0.45, 0.8),
	}
}

function earthlikeColors(
	input: TectonicPaletteColorsInput,
): TectonicPaletteColors {
	const { rng } = input
	const oceanHue = rng.uniform(0.59, 0.63)
	const floraHue = rng.uniform(0.26, 0.31)
	const desertHue = rng.uniform(0.07, 0.11)
	const skyHue = rng.uniform(0.57, 0.6)
	return {
		oceanDeep: hsl({
			h: oceanHue,
			s: rng.uniform(0.55, 0.7),
			l: rng.uniform(0.12, 0.16),
		}),
		oceanShallow: hsl({ h: oceanHue - 0.06, s: 0.5, l: 0.36 }),
		reef: hsl({ h: 0.48, s: 0.45, l: 0.5 }),
		floraDeep: hsl({
			h: floraHue,
			s: rng.uniform(0.35, 0.5),
			l: rng.uniform(0.16, 0.21),
		}),
		floraBright: hsl({ h: floraHue - 0.07, s: 0.38, l: 0.36 }),
		desert: hsl({
			h: desertHue,
			s: rng.uniform(0.35, 0.5),
			l: rng.uniform(0.56, 0.64),
		}),
		desertAlt: hsl({ h: desertHue - 0.04, s: 0.38, l: 0.38 }),
		rock: hsl({ h: desertHue - 0.02, s: 0.08, l: 0.36 }),
		highland: hsl({ h: desertHue, s: 0.2, l: rng.uniform(0.46, 0.54) }),
		ice: hsl({ h: 0.58, s: 0.1, l: 0.92 }),
		sky: hsl({ h: skyHue, s: 0.65, l: 0.62 }),
		cloud: hsl({ h: 0.6, s: 0.05, l: 0.96 }),
		hazeStrength: rng.uniform(0.4, 0.55),
	}
}

const COLORS_BY_KIND: Record<
	TectonicPaletteKind,
	(input: TectonicPaletteColorsInput) => TectonicPaletteColors
> = {
	alien: alienColors,
	earthlike: earthlikeColors,
}

export function buildTectonicPalette(
	input: TectonicPaletteInput,
): TectonicPalette {
	const rng = RNG.createStringRng({ seed: `tectonic-planet:${input.seed}` })
	const colorRng = RNG.createStringRng({
		seed: `tectonic-planet-colors:${input.seed}`,
	})
	const swatch = { h: 0, s: 0, l: 0 }
	new THREE.Color(input.hex).getHSL(swatch, THREE.SRGBColorSpace)
	const storms = Array.from({ length: STORM_COUNT }, () => {
		const hemisphere = rng.random() < 0.5 ? -1 : 1
		const latitude = hemisphere * rng.uniform(0.18, 0.95)
		const longitude = rng.uniform(0, Math.PI * 2)
		const ring = Math.cos(latitude)
		return new THREE.Vector4(
			ring * Math.cos(longitude),
			Math.sin(latitude),
			ring * Math.sin(longitude),
			hemisphere * rng.uniform(0.6, 1.4),
		)
	})
	const offset = () =>
		new THREE.Vector3(
			rng.uniform(-40, 40),
			rng.uniform(-40, 40),
			rng.uniform(-40, 40),
		)

	const colors = COLORS_BY_KIND[input.paletteKind]({
		rng: colorRng,
		swatchHue: swatch.h,
	})
	return {
		...colors,
		floraDeep: input.barren ? colors.desertAlt.clone() : colors.floraDeep,
		floraBright: input.barren ? colors.desert.clone() : colors.floraBright,
		lava: hsl({ h: 0.05, s: 1, l: 0.5 }),
		cloudCover: rng.uniform(-0.24, -0.04),
		craterSeed: rng.uniform(0, 100),
		pole: new THREE.Vector3(
			rng.uniform(-1, 1),
			rng.uniform(-1, 1),
			rng.uniform(-1, 1),
		).normalize(),
		seedOffset: offset(),
		cloudOffset: offset(),
		storms,
	}
}
