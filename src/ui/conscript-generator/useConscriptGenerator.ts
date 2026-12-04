import { useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import type {
	ConscriptQueryUpdate,
	ConscriptStyleFilter,
} from "@/ui/conscript-generator/types"
import { useScriptText } from "@/ui/conscript-generator/useScriptText"
import { CONSCRIPT } from "@/ui/conscripts"

export function useConscriptGenerator() {
	const [params, setParams] = useSearchParams()
	const { text, setText, transcript, caption } = useScriptText()
	const seed = params.get("seed") ?? "1"
	const style: ConscriptStyleFilter =
		CONSCRIPT.styles.find((entry) => entry.value === params.get("style"))
			?.value ?? "all"
	const script = useMemo(
		() =>
			CONSCRIPT.sample({
				seed,
				style: style === "all" ? CONSCRIPT.batchStyles(seed)[0] : style,
			}),
		[seed, style],
	)
	const preview = useMemo(
		() => (transcript ? script.write(transcript) : null),
		[script, transcript],
	)

	function updateQuery({ key, value }: ConscriptQueryUpdate) {
		setParams(
			(previous) => {
				const next = new URLSearchParams(previous)
				next.set(key, value)
				return next
			},
			{ replace: true },
		)
	}

	function setSeed(value: string) {
		updateQuery({ key: "seed", value })
	}

	function randomize() {
		setSeed(String(crypto.getRandomValues(new Uint32Array(1))[0]))
	}

	function setStyle(value: string) {
		updateQuery({ key: "style", value })
	}

	return {
		seed,
		style,
		script,
		text,
		preview,
		caption,
		setSeed,
		randomize,
		setStyle,
		setText,
	}
}
