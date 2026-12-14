import type {
	TenetCondition,
	TenetEntry,
	TenetRow,
} from "@/model/history/sim/religion/tenets/catalog/types"

const CK3_FAITHS = 104
const FAITHS_PER_TYPE = [38, 9, 12, 37, 8]
const PRIOR_FAITH_USES = 1
const PRIOR_COUNTS = FAITHS_PER_TYPE.map(
	(faiths) => (PRIOR_FAITH_USES * faiths) / CK3_FAITHS,
)
const HOMELAND_COUNTS = [2, 3, 0, 0, 0]
const SYNCRETISM_COUNTS = [5, 1, 5, 5, 0]
const NOT_MONOTHEISTIC = [0, 1, 2, 4]

const CK3_ROWS: readonly TenetRow[] = [
	{
		key: "communal_identity",
		label: "Communal Identity",
		counts: [9, 1, 6, 16, 0],
		description:
			"The faith binds its people into one community, and belonging to it is part of who they are.",
	},
	{
		key: "ancestor_worship",
		label: "Ancestor Worship",
		counts: [27, 2, 1, 1, 0],
		description:
			"The dead of the family remain present and are honoured, consulted and fed with offerings.",
	},
	{
		key: "sanctity_of_nature",
		label: "Sanctity of Nature",
		counts: [15, 2, 0, 3, 0],
		description:
			"Groves, rivers and wild places are holy, and harming them without need is a sin.",
	},
	{
		key: "esotericism",
		label: "Esotericism",
		counts: [6, 3, 3, 3, 3],
		description:
			"The deepest truths are hidden, revealed only to initiates who pass through secret teachings.",
	},
	{
		key: "ritual_celebrations",
		label: "Ritual Celebrations",
		counts: [8, 3, 2, 2, 0],
		description:
			"Feasts and festivals mark the sacred calendar, and celebrating together is itself worship.",
	},
	{
		key: "asceticism",
		label: "Asceticism",
		counts: [1, 2, 1, 4, 3],
		description:
			"Holiness is found by denying the body comfort, wealth and pleasure.",
	},
	{
		key: "literalism",
		label: "Literalism",
		counts: [1, 0, 0, 9, 1],
		description:
			"Sacred texts mean exactly what they say, and interpretation that strays from the words is error.",
	},
	{
		key: "reincarnation",
		label: "Reincarnation",
		counts: [4, 3, 1, 2, 0],
		description:
			"Souls are reborn into new lives, and the deeds of one life shape the next.",
	},
	{
		key: "religious_law",
		label: "Religious Law",
		counts: [3, 0, 0, 7, 0],
		description:
			"Learned clergy issue binding rulings on how believers must live.",
	},
	{
		key: "communion",
		label: "Communion",
		counts: [0, 0, 0, 8, 1],
		description:
			"Believers share a sacred meal that joins them to the divine and to one another.",
	},
	{
		key: "mendicant_preachers",
		label: "Mendicant Preaching",
		counts: [0, 0, 1, 6, 2],
		description:
			"Wandering preachers live on alms and carry the faith from village to village.",
	},
	{
		key: "unrelenting_faith",
		label: "Unrelenting Faith",
		counts: [3, 0, 2, 3, 1],
		description:
			"Believers hold fast under persecution and never abandon the faith, whatever it costs.",
	},
	{
		key: "astrology",
		label: "Astrology",
		counts: [5, 0, 1, 0, 1],
		description:
			"The movements of the stars reveal fate, and their signs guide decisions great and small.",
	},
	{
		key: "spirit_possession",
		label: "Spirit Possession",
		counts: [5, 1, 0, 0, 0],
		description:
			"Spirits are invited to enter willing hosts, who speak and act for them in ritual.",
	},
	{
		key: "flawed_creation",
		label: "Flawed Creation",
		counts: [0, 0, 1, 5, 0],
		description:
			"The material world is a flawed or false creation, and salvation lies in knowledge that frees the soul from it.",
	},
	{
		key: "inner_journey",
		label: "Inner Journey",
		counts: [1, 1, 1, 1, 2],
		description:
			"Enlightenment is reached through meditation and the long discipline of the mind.",
	},
	{
		key: "legalism",
		label: "Legalism",
		counts: [0, 0, 0, 6, 0],
		description:
			"Divine law covers every part of life, and keeping its rules is the heart of devotion.",
	},
	{
		key: "adaptive",
		label: "Adaptability",
		counts: [2, 0, 2, 1, 0],
		description:
			"The faith absorbs the customs and spirits of the peoples it meets rather than stamping them out.",
	},
	{
		key: "aniconism",
		label: "Aniconism",
		counts: [0, 0, 0, 5, 0],
		description:
			"The divine may not be pictured, and images of holy beings are forbidden.",
	},
	{
		key: "false_conversion_sanction",
		label: "Sanctioned False Conversions",
		counts: [0, 0, 1, 4, 0],
		description:
			"Believers may outwardly accept another faith to survive, so long as they keep the true one in their hearts.",
	},
	{
		key: "mountain_worship",
		label: "Sacred Mountains",
		counts: [2, 3, 0, 0, 0],
		description:
			"High peaks are the dwellings of the gods, and climbing them is a pilgrimage.",
	},
	{
		key: "pacifism",
		label: "Pacifism",
		counts: [0, 0, 2, 3, 3],
		description:
			"Violence defiles the soul, and believers should never start a war or take a life.",
	},
	{
		key: "sun_worship",
		label: "Sun Worship",
		counts: [2, 1, 1, 1, 0],
		description:
			"The sun is the highest divine power, giver of light, warmth and life.",
	},
	{
		key: "human_sacrifice",
		label: "Human Sacrifice",
		counts: [4, 0, 0, 0, 0],
		description:
			"The gods demand human lives, offered to keep the world in balance.",
	},
	{
		key: "communal_possessions",
		label: "Communal Possessions",
		counts: [0, 0, 2, 1, 0],
		description:
			"Property belongs to the community of believers, and hoarding wealth for oneself is a sin.",
	},
	{
		key: "mystical_birthright",
		label: "Auspicious Birthright",
		counts: [2, 0, 1, 0, 0],
		description:
			"Some bloodlines are touched by the divine, and their children are born with sacred gifts.",
	},
	{
		key: "ritual_hospitality",
		label: "Ritual Hospitality",
		counts: [0, 0, 1, 0, 2],
		description:
			"Guests and strangers are sacred, and turning away someone in need offends the divine.",
	},
	{
		key: "struggle_submission",
		label: "Struggle and Submission",
		counts: [0, 0, 0, 3, 0],
		description:
			"Life is a struggle to submit wholly to the divine will, within oneself and in the world.",
	},
	{
		key: "vows_of_poverty",
		label: "Vows of Poverty",
		counts: [0, 0, 0, 2, 1],
		description:
			"The devout give up all possessions, and the clergy own nothing of their own.",
	},
	{
		key: "warmonger",
		label: "Warmongering",
		counts: [2, 0, 0, 1, 0],
		description: "War is holy, and glory won in battle pleases the gods.",
	},
	{
		key: "armed_pilgrimages",
		label: "Armed Pilgrimages",
		counts: [0, 0, 0, 2, 0],
		description:
			"Pilgrims may take up arms to reach or reclaim the holy places.",
	},
	{
		key: "patron_devotion",
		label: "Patron Devotion",
		counts: [0, 2, 0, 0, 0],
		description:
			"Each believer devotes themselves above all to one patron deity among the many.",
	},
	{
		key: "rite_of_perfection",
		label: "Rite of Perfection",
		counts: [1, 0, 0, 1, 0],
		description:
			"A final rite cleanses the believer of all sin, after which they must live without fault or forfeit salvation.",
	},
	{
		key: "cthonic_redoubts",
		label: "Chthonic Redoubts",
		counts: [2, 0, 0, 0, 0],
		description:
			"Caves and the underworld are sacred, and the holiest rites take place beneath the earth.",
	},
	{
		key: "sacred_childbirth",
		label: "Sacred Childbirth",
		counts: [1, 0, 0, 1, 0],
		description:
			"Birth is a holy act, and mothers and newborns are under divine protection.",
	},
	{
		key: "sacrificial_ceremonies",
		label: "Sacrificial Ceremonies",
		counts: [2, 0, 0, 0, 0],
		description:
			"Animals and goods are offered to the gods in public ceremonies to win their favour.",
	},
	{
		key: "benevolent_governance",
		label: "Benevolent Governance",
		counts: [0, 0, 0, 0, 1],
		description:
			"Rulers are judged by their virtue, and a just ruler governs for the good of the people.",
	},
	{
		key: "divine_marriage",
		label: "Divine Marriage",
		counts: [0, 0, 1, 0, 0],
		description:
			"Rulers marry within their own sacred line to keep its holiness pure.",
	},
	{
		key: "waning_age",
		label: "Waning Age",
		counts: [0, 0, 0, 0, 1],
		description:
			"The true teaching is fading from the world, and believers must preserve it through a dark age.",
	},
	{
		key: "filial_piety",
		label: "Filial Piety",
		counts: [0, 0, 0, 0, 1],
		description:
			"Honouring and obeying one's parents and elders is the root of all virtue.",
	},
	{
		key: "harmonious_society",
		label: "Harmonious Society",
		counts: [0, 0, 0, 0, 1],
		description:
			"Order comes from everyone keeping their proper place and duties.",
	},
	{
		key: "megaliths",
		label: "Megalithic Constructions",
		counts: [1, 0, 0, 0, 0],
		description:
			"Great standing stones and monuments are raised to honour the gods and the dead.",
	},
	{
		key: "natural_primitivism",
		label: "Natural Primitivism",
		counts: [0, 0, 0, 1, 0],
		description:
			"Believers reject the corruptions of civilization and live simply, close to the land.",
	},
	{
		key: "pastoral_isolation",
		label: "Pastoral Isolation",
		counts: [0, 0, 0, 1, 0],
		description:
			"Each congregation governs itself, apart from any distant hierarchy.",
	},
	{
		key: "preservation",
		label: "Preservation",
		counts: [0, 1, 0, 0, 0],
		description:
			"The divine sustains the world, and the faithful protect what exists from ruin.",
	},
	{
		key: "pursuit_of_knowledge",
		label: "Pursuit of Knowledge",
		counts: [0, 0, 0, 1, 0],
		description:
			"Study and learning are holy work that bring the believer closer to the truth.",
	},
	{
		key: "sacred_destruction",
		label: "Sacred Destruction",
		counts: [0, 1, 0, 0, 0],
		description:
			"Destruction clears the way for renewal, and the divine destroys so the world can be reborn.",
	},
]

const GENERIC_ROWS: readonly TenetRow[] = [
	{
		key: "carnal_exaltation",
		label: "Carnal Exaltation",
		counts: PRIOR_COUNTS,
		description:
			"Bodily pleasure is a gift of the divine, and desire is celebrated rather than restrained.",
	},
	{
		key: "tax_nonbelievers",
		label: "Taxation of Nonbelievers",
		counts: PRIOR_COUNTS,
		description:
			"Those outside the faith may live among believers, but they pay a special tax for the privilege.",
	},
	{
		key: "hedonistic",
		label: "Hedonism",
		counts: PRIOR_COUNTS,
		description:
			"Joy and pleasure are the purpose of life, and denying them insults the gods who gave them.",
	},
	{
		key: "gruesome_festivals",
		label: "Gruesome Festivals",
		counts: PRIOR_COUNTS,
		description:
			"Holy days are marked by bloody rites and spectacles that show the faithful the power of the gods.",
	},
	{
		key: "household_gods",
		label: "Household Gods",
		counts: PRIOR_COUNTS,
		description:
			"Every home keeps its own small gods at the hearth, honoured daily by the family.",
	},
	{
		key: "exaltation_of_pain",
		label: "Exaltation of Pain",
		counts: PRIOR_COUNTS,
		description:
			"Suffering purifies, and pain willingly endured brings the believer closer to the divine.",
	},
	{
		key: "pursuit_of_power",
		label: "Pursuit of Power",
		counts: PRIOR_COUNTS,
		description:
			"The divine favours the strong, and gaining power is itself a sign of holiness.",
	},
	{
		key: "ritual_cannibalism",
		label: "Ritual Cannibalism",
		counts: PRIOR_COUNTS,
		description:
			"Eating the flesh of the dead, in sacred rites, keeps their strength and spirit among the living.",
	},
	{
		key: "sacred_shadows",
		label: "Sacred Lies",
		counts: PRIOR_COUNTS,
		description:
			"Deception in the service of the faith is no sin, and the holy may hide truths from the unworthy.",
	},
	{
		key: "polyamory",
		label: "Polyamory",
		counts: PRIOR_COUNTS,
		description:
			"Love is not owed to one partner alone, and believers may freely keep several.",
	},
	{
		key: "cranial_trophies",
		label: "Cranial Trophies",
		counts: PRIOR_COUNTS,
		description:
			"The skulls of honoured enemies and ancestors hold power and are kept and displayed with reverence.",
	},
]

const HOMELAND_ROWS: readonly TenetRow[] = [
	{
		key: "sea_worship",
		label: "Sea Worship",
		counts: HOMELAND_COUNTS,
		description:
			"The sea is a living god that gives food and takes lives, and sailors honour it before every voyage.",
	},
	{
		key: "sacred_hunt",
		label: "Sacred Hunt",
		counts: HOMELAND_COUNTS,
		description:
			"The hunt is a holy pact with the animals, who give their lives only to those who honour them.",
	},
	{
		key: "animal_totems",
		label: "Animal Totems",
		counts: HOMELAND_COUNTS,
		description:
			"Each clan descends from an animal spirit, which guards its members and whose kind they may not harm.",
	},
]

const PATTERN_ROWS: readonly TenetRow[] = [
	{
		key: "oracles",
		label: "Oracles and Divination",
		counts: PRIOR_COUNTS,
		description:
			"Chosen seers read the will of the gods in signs and omens, and no great matter is decided without them.",
	},
	{
		key: "end_of_days",
		label: "End of Days",
		counts: PRIOR_COUNTS,
		description:
			"The world will end in a final judgement, when the faithful are saved and the wicked destroyed.",
	},
	{
		key: "sacred_kingship",
		label: "Sacred Kingship",
		counts: PRIOR_COUNTS,
		description:
			"The ruler is a sacred person, standing between the people and the gods.",
	},
]

const SYNCRETISM_ROW: TenetRow = {
	key: "syncretism",
	label: "Syncretism",
	counts: SYNCRETISM_COUNTS,
	description:
		"The faith honours the beliefs of a neighbouring family as partial truths and borrows from their rites.",
}

const entries: readonly TenetEntry[] = [
	...CK3_ROWS.map((row): TenetEntry => ({ ...row, eligibility: "always" })),
	{ ...SYNCRETISM_ROW, eligibility: "syncretism" },
	...GENERIC_ROWS.map((row): TenetEntry => ({ ...row, eligibility: "always" })),
	...HOMELAND_ROWS.map(
		(row): TenetEntry => ({
			...row,
			eligibility: row.key as TenetEntry["eligibility"],
		}),
	),
	...PATTERN_ROWS.map((row): TenetEntry => ({ ...row, eligibility: "always" })),
]

const exclusive: readonly (readonly [string, string])[] = [
	["pacifism", "armed_pilgrimages"],
	["pacifism", "human_sacrifice"],
	["pacifism", "sacrificial_ceremonies"],
	["pacifism", "warmonger"],
	["pacifism", "waning_age"],
	["pacifism", "sacred_destruction"],
	["pacifism", "gruesome_festivals"],
	["human_sacrifice", "sacrificial_ceremonies"],
	["human_sacrifice", "gruesome_festivals"],
	["sacrificial_ceremonies", "gruesome_festivals"],
	["rite_of_perfection", "sacrificial_ceremonies"],
	["sacred_destruction", "preservation"],
	["pastoral_isolation", "false_conversion_sanction"],
	["flawed_creation", "syncretism"],
	["mendicant_preachers", "hedonistic"],
	["communion", "sacred_shadows"],
	["asceticism", "hedonistic"],
	["asceticism", "carnal_exaltation"],
	["end_of_days", "waning_age"],
]

const conditions: readonly TenetCondition[] = [
	{
		kind: "doctrine",
		key: "communion",
		group: "head_of_faith",
		options: ["spiritual", "temporal"],
	},
	{
		kind: "doctrine",
		key: "pastoral_isolation",
		group: "head_of_faith",
		options: ["none"],
	},
	{
		kind: "doctrine",
		key: "adaptive",
		group: "pluralism",
		options: ["pluralistic"],
	},
	{
		kind: "doctrine",
		key: "divine_marriage",
		group: "consanguinity",
		options: ["unrestricted"],
	},
	{
		kind: "doctrine",
		key: "armed_pilgrimages",
		group: "pilgrimage",
		options: ["encouraged", "local_rites", "mandatory"],
	},
	{
		kind: "doctrine",
		key: "aniconism",
		group: "funeral",
		options: ["stoic", "bewailment", "cremation", "sky_burial", "family_rites"],
	},
	{
		kind: "doctrine",
		key: "natural_primitivism",
		group: "adultery",
		options: ["shunned", "accepted"],
	},
	{
		kind: "doctrine",
		key: "natural_primitivism",
		group: "homosexuality",
		options: ["shunned", "accepted"],
	},
	{
		kind: "doctrine",
		key: "natural_primitivism",
		group: "witchcraft",
		options: ["shunned", "accepted"],
	},
	{
		kind: "doctrine",
		key: "natural_primitivism",
		group: "kinslaying",
		options: ["extended_family_crime", "close_kin_crime"],
	},
	{ kind: "type", key: "patron_devotion", types: NOT_MONOTHEISTIC },
	{ kind: "type", key: "household_gods", types: NOT_MONOTHEISTIC },
	{
		kind: "doctrine",
		key: "polyamory",
		group: "adultery",
		options: ["accepted"],
	},
	{
		kind: "doctrine",
		key: "syncretism",
		group: "pluralism",
		options: ["righteous", "pluralistic"],
	},
]

export const TENET_CATALOG = { entries, exclusive, conditions }
