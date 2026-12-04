import { useState } from "react"
import { TRANSCRIBE } from "@/ui/conscripts/transcribe"

const DEFAULT_TEXT = "The quick brown fox jumps over the lazy dog"

export function useScriptText() {
	const [text, setText] = useState(DEFAULT_TEXT)
	const transcript = TRANSCRIBE.words(text).join(" ")
	const sounds = TRANSCRIBE.words(text)
		.map((word) => TRANSCRIBE.phonemes(word).join("·"))
		.join(" ")
	return { text, setText, transcript, caption: `${transcript} → /${sounds}/` }
}
