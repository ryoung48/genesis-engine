import { RELIGION_BASELINE } from "@/model/history/sim/religion/baseline"
import { CHARACTER } from "@/model/people/character"
import type { PersonalityTrait } from "@/model/people/character/types"
import type {
	AssignDoctrinesParams,
	DoctrineGroup,
	DoctrineOfParams,
	DoctrineProbabilityParams,
	MarriageType,
	ReligionDoctrine,
	ReligionDoctrineParams,
	SteerHeadsParams,
} from "@/model/people/doctrine/types"
import { HASH } from "@/model/shared/random/hash"
import { RNG } from "@/model/shared/random/rng"
import { WEIGHTED_SAMPLING } from "@/model/shared/random/weighted-sampling"

const groups: readonly DoctrineGroup[] = [
	{ name: "marriage_type", options: ["monogamy", "polygamy", "concubines"] },
	{ name: "divorce", options: ["disallowed", "approval", "allowed"] },
	{ name: "bastardry", options: ["none", "legitimization"] },
	{
		name: "consanguinity",
		options: [
			"restricted",
			"cousins",
			"aunt_nephew_and_uncle_niece",
			"unrestricted",
		],
	},
	{ name: "homosexuality", options: ["crime", "shunned", "accepted"] },
	{ name: "adultery", options: ["crime", "shunned", "accepted"] },
	{ name: "witchcraft", options: ["crime", "shunned", "accepted"] },
	{
		name: "kinslaying",
		options: [
			"extended_family_crime",
			"close_kin_crime",
			"shunned",
			"accepted",
		],
	},
	{ name: "gender", options: ["male_dominated", "equal"] },
	{
		name: "pluralism",
		options: ["fundamentalist", "righteous", "pluralistic"],
	},
	{ name: "head_of_faith", options: ["none", "spiritual", "temporal"] },
	{ name: "theocracy", options: ["temporal", "lay_clergy"] },
	{
		name: "pilgrimage",
		options: ["forbidden", "encouraged", "local_rites", "mandatory"],
	},
	{
		name: "funeral",
		options: [
			"stoic",
			"bewailment",
			"cremation",
			"sky_burial",
			"mummification",
			"family_rites",
		],
	},
	{
		name: "monasticism",
		options: ["encouraged", "accepted", "absent", "forbidden"],
	},
]
const DOCTRINE_COUNTS = [
	[
		[5, 0, 5, 22, 0],
		[6, 6, 2, 12, 5],
		[28, 1, 5, 3, 3],
	],
	[
		[1, 0, 2, 0, 0],
		[1, 0, 6, 18, 0],
		[37, 7, 4, 19, 8],
	],
	[
		[12, 7, 12, 16, 7],
		[27, 0, 0, 21, 1],
	],
	[
		[1, 5, 1, 0, 3],
		[35, 2, 10, 16, 5],
		[3, 0, 0, 20, 0],
		[0, 0, 1, 1, 0],
	],
	[
		[7, 0, 4, 8, 0],
		[21, 0, 7, 28, 1],
		[11, 7, 1, 1, 7],
	],
	[
		[19, 0, 0, 28, 2],
		[15, 6, 11, 8, 6],
		[5, 1, 1, 1, 0],
	],
	[
		[9, 0, 0, 25, 1],
		[1, 1, 8, 11, 4],
		[29, 6, 4, 1, 3],
	],
	[
		[3, 2, 4, 8, 7],
		[36, 5, 8, 19, 1],
		[0, 0, 0, 1, 0],
		[0, 0, 0, 9, 0],
	],
	[
		[26, 6, 10, 35, 8],
		[13, 1, 2, 2, 0],
	],
	[
		[2, 0, 0, 3, 0],
		[6, 0, 3, 22, 2],
		[31, 7, 9, 12, 6],
	],
	[
		[37, 7, 2, 9, 7],
		[2, 0, 10, 21, 1],
		[0, 0, 0, 7, 0],
	],
	[
		[38, 7, 12, 25, 7],
		[1, 0, 0, 12, 1],
	],
	[
		[1, 0, 0, 2, 0],
		[36, 6, 12, 29, 5],
		[2, 1, 0, 0, 3],
		[0, 0, 0, 6, 0],
	],
	[
		[16, 2, 4, 36, 2],
		[8, 0, 0, 0, 0],
		[9, 5, 0, 1, 5],
		[5, 0, 8, 0, 0],
		[1, 0, 0, 0, 0],
		[0, 0, 0, 0, 1],
	],
	[
		[1, 4, 4, 1, 5],
		[0, 1, 0, 16, 2],
		[38, 2, 0, 20, 1],
		[0, 0, 8, 0, 0],
	],
]
const FLIP_RATE = [
	0.132, 0.044, 0.015, 0.044, 0.088, 0.088, 0.088, 0.044, 0.118, 0.221, 0.294,
	0.044, 0.029, 0, 0.059,
]
const VIRTUE_COUNTS: Partial<Record<PersonalityTrait, number[]>> = {
	brave: [26, 0, 0, 2, 0],
	just: [18, 0, 1, 5, 1],
	honest: [16, 1, 2, 1, 3],
	compassionate: [2, 2, 0, 3, 4],
	humble: [4, 2, 1, 0, 1],
	temperate: [5, 1, 0, 2, 0],
	content: [4, 3, 0, 0, 1],
	generous: [4, 0, 0, 2, 1],
	calm: [4, 0, 0, 0, 2],
	diligent: [5, 0, 1, 0, 0],
	gregarious: [6, 0, 0, 0, 0],
	forgiving: [5, 0, 0, 1, 0],
	patient: [2, 0, 1, 1, 0],
	stubborn: [2, 0, 0, 0, 0],
	chaste: [0, 0, 0, 1, 0],
	wrathful: [1, 0, 0, 0, 0],
	vengeful: [1, 0, 0, 0, 0],
}
const SIN_COUNTS: Partial<Record<PersonalityTrait, number[]>> = {
	craven: [25, 0, 0, 2, 0],
	deceitful: [14, 0, 2, 2, 3],
	arbitrary: [17, 0, 0, 3, 0],
	greedy: [10, 1, 0, 3, 1],
	wrathful: [6, 1, 0, 0, 2],
	arrogant: [5, 2, 1, 0, 1],
	lazy: [5, 0, 1, 0, 1],
	sadistic: [1, 2, 1, 1, 2],
	ambitious: [3, 3, 0, 0, 1],
	vengeful: [4, 0, 0, 1, 0],
	impatient: [2, 0, 1, 0, 1],
	lustful: [1, 0, 0, 2, 0],
	gluttonous: [1, 0, 0, 2, 0],
	shy: [3, 0, 0, 0, 0],
	callous: [1, 0, 0, 1, 0],
	fickle: [2, 0, 0, 0, 0],
	forgiving: [1, 0, 0, 0, 0],
	cynical: [0, 0, 0, 1, 0],
}
const CONDUCT = new Set(["adultery", "homosexuality", "witchcraft"])
const HEAD = groups.findIndex((group) => group.name === "head_of_faith")
const CLERGY = groups.findIndex((group) => group.name === "theocracy")
const MONASTICISM = groups.findIndex((group) => group.name === "monasticism")
const MONASTICISM_ABSENT = groups[MONASTICISM].options.indexOf("absent")
const VOWS_OPTIONS = new Set(["encouraged", "accepted"])
const HEAD_SHARE = 0.22
const HEAD_TIE_CHANNEL = 7417
const HEAD_KIND_CHANNEL = 7419
const CLERGY_CHANNEL = 7423
const TEMPORAL_HEAD = 2
const LAY_CLERGY = 1

function steerHeads({
	options,
	religionTypes,
	probabilities,
	conditionalClergy,
	seed,
}: SteerHeadsParams): void {
	const width = groups.length
	const count = religionTypes.length
	const headWeight = (religion: number) => {
		const [, spiritual, temporal] = probabilities[religionTypes[religion]][HEAD]
		return { spiritual, temporal, total: spiritual + temporal }
	}
	const ranked = Array.from({ length: count }, (_, religion) => ({
		religion,
		weight: headWeight(religion).total,
		rolled: options[religion * width + HEAD] === 0 ? 0 : 1,
		tie: HASH.unit({ seed, channel: HEAD_TIE_CHANNEL, salt: religion }),
	})).sort(
		(a, b) =>
			b.weight - a.weight ||
			b.rolled - a.rolled ||
			b.tie - a.tie ||
			a.religion - b.religion,
	)
	const headed = Math.round(HEAD_SHARE * count)
	ranked.forEach(({ religion }, rank) => {
		const slot = religion * width + HEAD
		const wasTemporal = options[slot] === TEMPORAL_HEAD
		if (rank >= headed) options[slot] = 0
		else if (options[slot] === 0) {
			const { spiritual, temporal } = headWeight(religion)
			options[slot] =
				1 +
				WEIGHTED_SAMPLING.pick({
					weights: [spiritual, temporal],
					roll: HASH.unit({ seed, channel: HEAD_KIND_CHANNEL, salt: religion }),
				})
		}
		const isTemporal = options[slot] === TEMPORAL_HEAD
		if (isTemporal) options[religion * width + CLERGY] = LAY_CLERGY
		else if (wasTemporal)
			options[religion * width + CLERGY] = WEIGHTED_SAMPLING.pick({
				weights: conditionalClergy[religionTypes[religion]],
				roll: HASH.unit({ seed, channel: CLERGY_CHANNEL, salt: religion }),
			})
	})
}
function assign({
	religionTypes,
	religionFamilies,
	forager,
	seed,
}: AssignDoctrinesParams): ReligionDoctrine {
	const width = groups.length
	const familyTypes = RELIGION_BASELINE.familyTypes({
		religionTypes,
		religionFamilies,
	})
	const groupOptions = new Uint8Array(familyTypes.length * width)
	const baselineOptions = new Uint8Array(religionTypes.length * width)
	const options = new Uint8Array(religionTypes.length * width)
	const groupVirtues: PersonalityTrait[][] = []
	const groupSins: PersonalityTrait[][] = []
	const probabilities = Array.from({ length: 5 }, (_, type) =>
		DOCTRINE_COUNTS.map((counts) =>
			WEIGHTED_SAMPLING.weights({ counts, type }),
		),
	)
	const conditionalClergy = Array.from({ length: 5 }, (_, type) =>
		WEIGHTED_SAMPLING.weights({
			counts: [
				[38, 7, 12, 25, 7],
				[1, 0, 0, 5, 1],
			],
			type,
		}),
	)
	const virtueTraits = Object.keys(VIRTUE_COUNTS) as PersonalityTrait[]
	const sinTraits = [
		...new Set([
			...(Object.keys(SIN_COUNTS) as PersonalityTrait[]),
			...virtueTraits.flatMap((trait) => CHARACTER.opposites({ trait })),
		]),
	]
	for (let group = 0; group < familyTypes.length; group++) {
		const type = familyTypes[group]
		const rng = RNG.createRng({ seed: seed + 7411 + group * 8191 })
		const shared = rng.random()
		for (let option = 0; option < width; option++) {
			const own = rng.random(),
				coin = rng.random()
			const roll =
				CONDUCT.has(groups[option].name) && coin < 0.55 ? shared : own
			const temporal = groupOptions[group * width + HEAD] === 2
			groupOptions[group * width + option] =
				option === CLERGY
					? temporal
						? 1
						: WEIGHTED_SAMPLING.pick({ weights: conditionalClergy[type], roll })
					: WEIGHTED_SAMPLING.pick({
							weights: probabilities[type][option],
							roll,
						})
		}
		const traitRng = RNG.createRng({ seed: seed + 7413 + group * 8191 })
		const virtueWeights = WEIGHTED_SAMPLING.weights({
			counts: virtueTraits.map((trait) => VIRTUE_COUNTS[trait]!),
			type,
		})
		const sinWeights = WEIGHTED_SAMPLING.weights({
			counts: sinTraits.map((trait) => SIN_COUNTS[trait] ?? [0, 0, 0, 0, 0]),
			type,
		})
		const virtues: PersonalityTrait[] = [],
			sins: PersonalityTrait[] = []
		for (let slot = 0; slot < 3; slot++) {
			const eligible = virtueTraits.filter(
				(trait) =>
					!virtues.some(
						(virtue) =>
							virtue === trait ||
							CHARACTER.opposites({ trait: virtue }).includes(trait),
					),
			)
			virtues.push(
				eligible[
					WEIGHTED_SAMPLING.pick({
						weights: eligible.map(
							(trait) => virtueWeights[virtueTraits.indexOf(trait)],
						),
						roll: traitRng.random(),
					})
				],
			)
		}
		for (const virtue of virtues) {
			const coin = traitRng.random(),
				roll = traitRng.random()
			const eligible = sinTraits.filter(
				(trait) => !virtues.includes(trait) && !sins.includes(trait),
			)
			const opposites = CHARACTER.opposites({ trait: virtue }).filter((trait) =>
				eligible.includes(trait),
			)
			const candidates = coin < 0.82 && opposites.length ? opposites : eligible
			sins.push(
				candidates[
					WEIGHTED_SAMPLING.pick({
						weights: candidates.map(
							(trait) => sinWeights[sinTraits.indexOf(trait)],
						),
						roll,
					})
				],
			)
		}
		groupVirtues.push(virtues)
		groupSins.push(sins)
	}
	const virtues: PersonalityTrait[][] = [],
		sins: PersonalityTrait[][] = []
	for (let religion = 0; religion < religionTypes.length; religion++) {
		const group = religionFamilies[religion],
			type = religionTypes[religion]
		const rng = RNG.createRng({ seed: seed + 7412 + religion * 8191 })
		for (let option = 0; option < width; option++) {
			const attempt = rng.random() < FLIP_RATE[option],
				roll = rng.random()
			const original = groupOptions[group * width + option]
			baselineOptions[religion * width + option] = original
			const temporal = options[religion * width + HEAD] === 2
			options[religion * width + option] =
				option === CLERGY && temporal
					? 1
					: attempt
						? WEIGHTED_SAMPLING.pick({
								weights: probabilities[type][option].map((weight, index) =>
									index === original ? 0 : weight,
								),
								roll,
							})
						: original
		}
		if (forager[religion]) {
			baselineOptions[religion * width + MONASTICISM] = MONASTICISM_ABSENT
			options[religion * width + MONASTICISM] = MONASTICISM_ABSENT
		}
		virtues.push(groupVirtues[group])
		sins.push(groupSins[group])
	}
	steerHeads({
		options,
		religionTypes,
		probabilities,
		conditionalClergy,
		seed,
	})
	return { options, baselineOptions, virtues, sins }
}
function probabilities({ group, type }: DoctrineProbabilityParams): number[] {
	return WEIGHTED_SAMPLING.weights({ counts: DOCTRINE_COUNTS[group], type })
}

const MARRIAGE_GROUP = groups.findIndex(
	(group) => group.name === "marriage_type",
)
const MARRIAGE_TYPES: readonly MarriageType[] = [
	"monogamy",
	"polygamy",
	"concubines",
]
const CONSANGUINITY_GROUP = groups.findIndex(
	(group) => group.name === "consanguinity",
)
const cache = new WeakMap<Uint8Array, ReligionDoctrine>()

function marriageType({
	doctrine,
	religion,
}: ReligionDoctrineParams): MarriageType {
	if (religion < 0 || religion * groups.length >= doctrine.options.length)
		return "monogamy"
	return MARRIAGE_TYPES[
		doctrine.options[religion * groups.length + MARRIAGE_GROUP]
	]
}

function of({
	religionTypes,
	religionFamilies,
	forager,
	seed,
}: DoctrineOfParams): ReligionDoctrine {
	const cached = cache.get(religionTypes)
	if (cached) return cached
	const doctrine = assign({ religionTypes, religionFamilies, forager, seed })
	cache.set(religionTypes, doctrine)
	return doctrine
}

function consanguinity({ doctrine, religion }: ReligionDoctrineParams): number {
	if (religion < 0 || religion * groups.length >= doctrine.options.length)
		return 0
	return doctrine.options[religion * groups.length + CONSANGUINITY_GROUP]
}

function takesVows({ doctrine, religion }: ReligionDoctrineParams): boolean {
	const width = groups.length
	if (religion < 0 || religion * width >= doctrine.options.length) return false
	return VOWS_OPTIONS.has(
		groups[MONASTICISM].options[
			doctrine.options[religion * width + MONASTICISM]
		],
	)
}

export const RELIGION_DOCTRINE = {
	groups,
	assign,
	of,
	probabilities,
	marriageType,
	consanguinity,
	takesVows,
}
