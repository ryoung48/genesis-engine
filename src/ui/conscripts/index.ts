import type { SharedRng } from "@/model/shared/random/rng"
import { RNG } from "@/model/shared/random/rng"
import { ABJAD } from "@/ui/conscripts/abjad"
import { ABUGIDA } from "@/ui/conscripts/abugida"
import { ALPHABET } from "@/ui/conscripts/alphabet"
import { BLADED } from "@/ui/conscripts/bladed"
import { FEATURAL } from "@/ui/conscripts/featural"
import { GEOMETRIC } from "@/ui/conscripts/geometric"
import { LOGOGRAPHIC } from "@/ui/conscripts/logographic"
import { OGHAM } from "@/ui/conscripts/ogham"
import { ROUNDED } from "@/ui/conscripts/rounded"
import { RUNIC } from "@/ui/conscripts/runic"
import { SQUARE_ABJAD } from "@/ui/conscripts/square-abjad"
import { STEM_BOW } from "@/ui/conscripts/stem-bow"
import { SYLLABICS } from "@/ui/conscripts/syllabics"
import type {
	Conscript,
	ConscriptSampleParams,
	ConscriptStyle,
	ConscriptStyleOption,
	ScriptSample,
} from "@/ui/conscripts/types"

const STYLES: ConscriptStyleOption[] = [
	{ value: "logographic", label: "Logographic", cues: "Chinese hanzi, Tangut" },
	{ value: "abjad", label: "Cursive abjad", cues: "Arabic, Syriac" },
	{
		value: "alphabet",
		label: "Linear alphabet",
		cues: "Latin, Greek, Cyrillic",
	},
	{ value: "runic", label: "Runic", cues: "Elder Futhark, Tolkien's Cirth" },
	{
		value: "abugida",
		label: "Headline abugida",
		cues: "Devanagari, Bengali, Gurmukhi",
	},
	{ value: "rounded", label: "Rounded", cues: "Burmese, Georgian, Sinhala" },
	{ value: "featural", label: "Featural blocks", cues: "Hangul" },
	{
		value: "syllabics",
		label: "Rotated syllabics",
		cues: "Canadian Aboriginal syllabics",
	},
	{ value: "stemBow", label: "Stem and bow", cues: "Tolkien's Tengwar" },
	{
		value: "bladed",
		label: "Bladed",
		cues: "Daedric (The Elder Scrolls), blackletter",
	},
	{ value: "ogham", label: "Notched stemline", cues: "Ogham (Old Irish)" },
	{ value: "geometric", label: "Geometric", cues: "Tifinagh, Libyco-Berber" },
	{
		value: "squareAbjad",
		label: "Square abjad",
		cues: "Hebrew square script, Aramaic",
	},
]
const SAMPLERS: Record<ConscriptStyle, (rng: SharedRng) => ScriptSample> = {
	logographic: LOGOGRAPHIC.sample,
	abjad: ABJAD.sample,
	alphabet: ALPHABET.sample,
	runic: RUNIC.sample,
	abugida: ABUGIDA.sample,
	rounded: ROUNDED.sample,
	featural: FEATURAL.sample,
	syllabics: SYLLABICS.sample,
	stemBow: STEM_BOW.sample,
	bladed: BLADED.sample,
	ogham: OGHAM.sample,
	geometric: GEOMETRIC.sample,
	squareAbjad: SQUARE_ABJAD.sample,
}
const ONSETS = [
	"k",
	"t",
	"s",
	"m",
	"n",
	"r",
	"l",
	"v",
	"sh",
	"d",
	"q",
	"h",
	"y",
	"z",
]
const VOWELS = ["a", "e", "i", "o", "u", "ai", "ou"]
const CODAS = ["", "", "n", "r", "s", "l", "th"]

function sampleName(rng: SharedRng): string {
	const syllables = Array.from(
		{ length: rng.randint(2, 3) },
		() => rng.choice(ONSETS) + rng.choice(VOWELS),
	).join("")
	const name = syllables + rng.choice(CODAS)
	return name[0].toUpperCase() + name.slice(1)
}

function sample({ seed, style }: ConscriptSampleParams): Conscript {
	const rng = RNG.createStringRng({ seed })
	const name = sampleName(rng)
	const option = STYLES.find((entry) => entry.value === style)
	return {
		style,
		label: option.label,
		cues: option.cues,
		name,
		...SAMPLERS[style](rng),
	}
}

function batchStyles(seed: string): ConscriptStyle[] {
	return RNG.createStringRng({ seed })
		.shuffle(STYLES)
		.map((entry) => entry.value)
}

export const CONSCRIPT = { styles: STYLES, sample, batchStyles }
