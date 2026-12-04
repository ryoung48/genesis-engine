import type {
	SpellingRule,
	SyllableUnit,
} from "@/ui/conscripts/transcribe/types"

const VOWELS = ["a", "e", "i", "o", "u"]
const CONSONANTS = [
	"b",
	"d",
	"f",
	"g",
	"h",
	"j",
	"k",
	"l",
	"m",
	"n",
	"p",
	"r",
	"s",
	"t",
	"v",
	"w",
	"y",
	"z",
	"th",
	"sh",
	"ch",
	"ng",
]
const SOUNDS = [...CONSONANTS, ...VOWELS]
const RULES: SpellingRule[] = [
	{ pattern: "tch", sounds: ["ch"] },
	{ pattern: "sch", sounds: ["sh"] },
	{ pattern: "ck", sounds: ["k"] },
	{ pattern: "ph", sounds: ["f"] },
	{ pattern: "qu", sounds: ["k", "w"] },
	{ pattern: "th", sounds: ["th"] },
	{ pattern: "sh", sounds: ["sh"] },
	{ pattern: "ch", sounds: ["ch"] },
	{ pattern: "ng", sounds: ["ng"] },
	{ pattern: "wh", sounds: ["w"] },
	{ pattern: "wr", sounds: ["r"] },
	{ pattern: "gh", sounds: [] },
	{ pattern: "ee", sounds: ["i"] },
	{ pattern: "oo", sounds: ["u"] },
	{ pattern: "ea", sounds: ["e"] },
	{ pattern: "ai", sounds: ["e"] },
	{ pattern: "ay", sounds: ["e"] },
	{ pattern: "x", sounds: ["k", "s"] },
	{ pattern: "q", sounds: ["k"] },
]

function words(text: string): string[] {
	return text
		.toLowerCase()
		.split(/[^a-z]+/)
		.filter(Boolean)
}

function isVowel(sound: string): boolean {
	return VOWELS.includes(sound)
}

function phonemes(word: string): string[] {
	const out: string[] = []
	let i = 0
	while (i < word.length) {
		const rule = RULES.find((entry) => word.startsWith(entry.pattern, i))
		if (rule) {
			out.push(...rule.sounds)
			i += rule.pattern.length
			continue
		}
		const letter = word[i]
		const next = word[i + 1] ?? ""
		const silentE =
			letter === "e" &&
			i === word.length - 1 &&
			word.length > 3 &&
			!isVowel(word[i - 1])
		if (letter === "c") out.push("eiy".includes(next) && next ? "s" : "k")
		else if (letter === "y") out.push(i === 0 || isVowel(next) ? "y" : "i")
		else if (!silentE) out.push(letter)
		i++
	}
	return out.filter((sound, index) => sound !== out[index - 1])
}

function syllables(word: string): SyllableUnit[] {
	const sounds = phonemes(word)
	const units: SyllableUnit[] = []
	let i = 0
	while (i < sounds.length) {
		const unit = { onset: "", nucleus: "", coda: "" }
		if (!isVowel(sounds[i])) unit.onset = sounds[i++]
		if (i < sounds.length && isVowel(sounds[i])) unit.nucleus = sounds[i++]
		const closes =
			i < sounds.length &&
			!isVowel(sounds[i]) &&
			(i + 1 >= sounds.length || !isVowel(sounds[i + 1]))
		if (unit.nucleus && closes) unit.coda = sounds[i++]
		units.push(unit)
	}
	return units
}

export const TRANSCRIBE = {
	sounds: SOUNDS,
	vowels: VOWELS,
	consonants: CONSONANTS,
	words,
	isVowel,
	phonemes,
	syllables,
}
