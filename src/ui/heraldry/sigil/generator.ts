import { SIGIL_COMPOSITION } from "@/ui/heraldry/sigil/composition"
import { SIGIL_GEOMETRY } from "@/ui/heraldry/sigil/geometry"
import { sigilMotifs } from "@/ui/heraldry/sigil/motifs"
import type {
	SigilDesign,
	SigilFamilyParams,
	SigilFlattenParams,
	SigilPart,
	SigilSampleParams,
	SigilSvgParams,
	SigilTreeParams,
} from "@/ui/heraldry/sigil/types"
import { SIGIL_VARIANTS } from "@/ui/heraldry/sigil/variants"

const PADDING = 0.25

function viewBox(parts: readonly SigilPart[]): string {
	const minX = Math.min(
		...parts.map((part) => part.transform[4] - part.scale * part.radius),
	)
	const maxX = Math.max(
		...parts.map((part) => part.transform[4] + part.scale * part.radius),
	)
	const minY = Math.min(
		...parts.map((part) => part.transform[5] - part.scale * part.radius),
	)
	const maxY = Math.max(
		...parts.map((part) => part.transform[5] + part.scale * part.radius),
	)
	const size = Math.max(maxX - minX, maxY - minY) + PADDING * 2
	return `${(minX + maxX - size) / 2} ${(minY + maxY - size) / 2} ${size} ${size}`
}

function fromTree({ root, seed }: SigilTreeParams): SigilDesign {
	const parts: SigilPart[] = []
	function flatten(input: SigilFlattenParams) {
		const { node } = input
		const transform = SIGIL_GEOMETRY.transform(input)
		if (node.motif.path)
			parts.push({
				motif: node.motif.id,
				path: node.motif.path,
				transform,
				scale: node.totalScale,
				radius: node.motif.radius,
			})
		for (const child of node.children) flatten({ node: child, transform })
	}
	flatten({ node: root, transform: [1, 0, 0, 1, 0, 0] })
	return {
		seed,
		root: root.motif.id,
		parts,
		viewBox: viewBox(parts),
	}
}

function sample(params: SigilSampleParams): SigilDesign {
	return fromTree({ root: SIGIL_COMPOSITION.build(params), seed: params.seed })
}

function family({
	family: familySeed,
	seed,
	complexity,
	root,
}: SigilFamilyParams): SigilDesign {
	const tree = SIGIL_COMPOSITION.build({
		seed: `religion-family:${familySeed}`,
		complexity,
		root,
	})
	const base = fromTree({ root: tree, seed })
	SIGIL_VARIANTS.apply({
		root: tree,
		seed: JSON.stringify([familySeed, seed]),
		complexity,
	})
	const variant = fromTree({ root: tree, seed })
	return { ...variant, viewBox: viewBox([...base.parts, ...variant.parts]) }
}

function svg({ design, strokeWidth }: SigilSvgParams): string {
	const paths = design.parts
		.map((part) => {
			const path = SIGIL_GEOMETRY.path({ part, strokeWidth })
			return `<path d="${path}" transform="matrix(${part.transform.join(" ")})" stroke-width="${strokeWidth / part.scale}"/>`
		})
		.join("")
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${design.viewBox}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
}

export const SIGIL_GENERATOR = { sample, family, svg, motifs: sigilMotifs }
