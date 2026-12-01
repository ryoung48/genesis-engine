import { HASH } from "@/model/shared/random/hash"
import { SIGIL_COMPOSITION } from "@/ui/heraldry/sigil/composition"
import { sigilMotifs } from "@/ui/heraldry/sigil/motifs"
import type {
	SigilNode,
	SigilVariantChoice,
	SigilVariantGroup,
	SigilVariationParams,
} from "@/ui/heraldry/sigil/types"

const MAX_DECORATION_GROUPS = 2

function apply({ root, seed, complexity }: SigilVariationParams): void {
	const groups = new Map<string, SigilVariantGroup>()
	function visit(parent: SigilNode) {
		for (const node of parent.children) {
			if (node.children.length || node.socket === "root") {
				visit(node)
				continue
			}
			const choices: SigilVariantChoice[] = []
			for (const motif of sigilMotifs) {
				if (
					!SIGIL_COMPOSITION.compatible({
						motif,
						socket: node.socket,
						parent: parent.motif.id,
					})
				)
					continue
				if (
					node.socket !== "center" &&
					SIGIL_COMPOSITION.base(motif.id) !==
						SIGIL_COMPOSITION.base(node.motif.id)
				)
					continue
				const offset = SIGIL_COMPOSITION.offset({
					motif,
					socket: node.socket,
					scale: node.scale,
				})
				if (offset > 0 !== node.offset > 0) continue
				const radius = node.socket === "center" ? 1 : node.motif.radius
				if (node.offset > 0 && motif.radius > radius) continue
				choices.push({
					motif,
					scale: node.scale * Math.min(1, radius / motif.radius),
				})
			}
			if (!choices.length) continue
			const key = JSON.stringify([
				parent.motif.id,
				node.motif.id,
				node.socket,
				node.level,
				node.scale,
				node.totalScale,
			])
			const group = groups.get(key)
			if (group) group.nodes.push(node)
			else groups.set(key, { parent, nodes: [node], choices })
		}
	}
	visit(root)
	const variantSeed = HASH.keyed({ seed: 0, key: seed })
	const selected = [...groups]
		.map(([key, group]) => ({
			group,
			hash: HASH.keyed({ seed: variantSeed, key }) >>> 0,
		}))
		.sort((a, b) => a.hash - b.hash)
		.slice(0, MAX_DECORATION_GROUPS)
	for (const { group, hash } of selected) {
		const choice = group.choices[hash % group.choices.length]
		for (const node of group.nodes) {
			const pose = {
				x: node.x,
				y: node.y,
				rotation: node.rotation,
				flipY: node.flipY,
			}
			const replacement = SIGIL_COMPOSITION.decoration({
				parent: group.parent,
				motif: choice.motif,
				socket: node.socket,
				scale: choice.scale,
				seed: String((hash % 2147483646) + 1),
				complexity,
			})
			Object.assign(node, replacement, pose)
		}
	}
}

export const SIGIL_VARIANTS = { apply }
