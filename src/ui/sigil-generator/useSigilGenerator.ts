import { useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import { SIGIL_GENERATOR } from "@/ui/heraldry/sigil/generator"
import type { SigilComplexity } from "@/ui/heraldry/sigil/types"
import type { SigilPreview, SigilQueryUpdate } from "@/ui/sigil-generator/types"

export function useSigilGenerator() {
	const [params, setParams] = useSearchParams()
	const seed = params.get("seed") ?? "sigils-1"
	const family = params.get("family") ?? ""
	const complexityParam = params.get("complexity")
	const complexity: SigilComplexity =
		complexityParam === "simple" || complexityParam === "complex"
			? complexityParam
			: "regular"
	const root =
		SIGIL_GENERATOR.motifs.find((motif) => motif.id === params.get("root"))
			?.id ?? "mixed"
	const count =
		params.get("count") === "1" ? 1 : params.get("count") === "49" ? 49 : 9
	const strokeParam = Number(params.get("stroke"))
	const stroke = [0.025, 0.04, 0.06].includes(strokeParam) ? strokeParam : 0.04
	const previews = useMemo<SigilPreview[]>(
		() =>
			Array.from({ length: count }, (_, index) => {
				const sample = {
					seed: index === 0 ? seed : `${seed}:${index + 1}`,
					complexity,
					root,
				}
				const design = family
					? SIGIL_GENERATOR.family({ ...sample, family })
					: SIGIL_GENERATOR.sample(sample)
				return {
					design,
					imageUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SIGIL_GENERATOR.svg({ design, strokeWidth: stroke }))}`,
				}
			}),
		[seed, family, complexity, root, count, stroke],
	)

	function updateQuery({ key, value }: SigilQueryUpdate) {
		setParams(
			(previous) => {
				const next = new URLSearchParams(previous)
				next.set(key, value)
				return next
			},
			{ replace: true },
		)
	}
	function resample() {
		updateQuery({ key: "seed", value: crypto.randomUUID() })
	}
	return {
		seed,
		family,
		complexity,
		root,
		count,
		stroke,
		previews,
		updateQuery,
		resample,
	}
}
