import { RNG } from "@/model/shared/random/rng"
import { TEXT } from "@/model/shared/text"
import { BODIES } from "@/model/starreach/generation/bodies"
import type { BodyNameParams, SystemNameParams } from "@/model/starreach/names/types"
import { TABLES } from "@/model/starreach/tables"

const PHRASES = TABLES.eventPhrases()
const ROMAN: readonly string[] = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"]
const FIRST_LETTER = 97

function system({ state, system: index }: SystemNameParams): string {
	const rng = RNG.createStringRng({ seed: `${state.seed}:place:${index}` })
	return `${rng.choice(PHRASES.placeStarts)}${rng.choice(PHRASES.placeEnds)}`
}

function body({ state, body: target }: BodyNameParams): string {
	const { bodies } = state.worlds
	const owner = bodies.system[target]!
	const base = system({ state, system: owner })
	if (BODIES.isStar({ state, body: target })) return base
	const siblings = BODIES.ofSystem({ state, system: owner }).filter((entry) => bodies.parent[entry] === bodies.parent[target] && !BODIES.isStar({ state, body: entry }))
	const rank = siblings.indexOf(target)
	if (bodies.parent[target]! >= 0) return `${body({ state, body: bodies.parent[target]! })} ${String.fromCharCode(FIRST_LETTER + rank)}`
	return `${base} ${ROMAN[rank] ?? String(rank + 1)}`
}

const PLANET_CLASSES = new Map([
	["dune", "Desert World"],
	["scrub", "Arid World"],
	["grassland", "Savanna World"],
	["jungle", "Tropical World"],
	["temperate", "Continental World"],
	["oceanic", "Ocean World"],
	["taiga", "Tundra World"],
	["glacial", "Arctic World"],
	["highland", "Alpine World"],
	["volcanic", "Volcanic World"],
	["tomb", "Tomb World"],
	["garden", "Gaia World"],
	["hive", "Hive World"],
	["machine", "Machine World"],
	["nanotech", "Nanite World"],
	["relic", "Relic World"],
	["ecumenopolis", "Ecumenopolis"],
	["habitat", "Orbital Habitat"],
	["ark", "Arkship"],
	["ring-segment", "Ring Segment"],
	["ring-shattered-habitable", "Shattered Ring Segment"],
])

function planetClass(id: string): string {
	return PLANET_CLASSES.get(id) ?? TEXT.words(id)
}

function settlement(home: boolean): string {
	return home ? "Homeworld" : "Colony"
}

export const NAMES = { system, body, planetClass, settlement }
