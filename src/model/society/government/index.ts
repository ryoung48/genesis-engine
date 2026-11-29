import type {
	GovernmentEntry,
	GovernmentRowParams,
	SuccessionSystem,
} from "@/model/society/government/types"
import type { GovernmentFamily, GovernmentType } from "@/model/society/types"

function row({
	type,
	partitions = false,
	minProvinces = 1,
	maxProvinces = Number.POSITIVE_INFINITY,
	minWaterAccess = 0,
	minHabitability = 0,
	label,
	family,
	system,
	line,
	U,
	q,
}: GovernmentRowParams): [GovernmentType, GovernmentEntry] {
	return [
		type,
		{
			label,
			family,
			system,
			partitions,
			line,
			profile: { U, q },
			minProvinces,
			maxProvinces,
			minWaterAccess,
			minHabitability,
		},
	]
}

// Order is the stored government index.
const rows = [
	row({
		type: "chiefdom",
		label: "Chiefdom",
		family: "tribal",
		system: "single_heir",
		partitions: true,
		line: "One chief rules; the realm is divided among the chief's children.",
		U: 0.015,
		q: 0.9,
	}),
	row({
		type: "tribal_monarchy",
		label: "Tribal Monarchy",
		family: "tribal",
		system: "single_heir",
		partitions: true,
		line: "One house rules the tribes; the realm is divided among the ruler's children.",
		U: 0.025,
		q: 1.0,
	}),
	row({
		type: "tribal_federation",
		label: "Tribal Federation",
		family: "tribal",
		system: "election",
		line: "Allied tribes share power and elect their leader.",
		U: 0.03,
		q: 0.75,
		minProvinces: 2,
	}),
	row({
		type: "native_council",
		label: "Native Council",
		family: "tribal",
		system: "election",
		line: "A council leads and elects the next leader.",
		U: 0.015,
		q: 0.8,
	}),
	row({
		type: "feudal_monarchy",
		label: "Feudal Monarchy",
		family: "monarchy",
		system: "single_heir",
		line: "Hereditary lords serve a crown that passes to a single heir.",
		U: 0.05,
		q: 0.85,
	}),
	row({
		type: "elective_monarchy",
		label: "Elective Monarchy",
		family: "monarchy",
		system: "election",
		line: "Great lords share power and elect the monarch.",
		U: 0.07,
		q: 0.8,
	}),
	row({
		type: "absolute_monarchy",
		label: "Absolute Monarchy",
		family: "monarchy",
		system: "single_heir",
		line: "A monarch holds supreme authority and passes the crown to a single heir.",
		U: 0.12,
		q: 1.2,
	}),
	row({
		type: "warlord_state",
		label: "Warlord State",
		family: "monarchy",
		system: "appointment",
		line: "A strongman rules by force until another is installed.",
		U: 0.1,
		q: 0.85,
	}),
	row({
		type: "constitutional_monarchy",
		label: "Constitutional Monarchy",
		family: "monarchy",
		system: "single_heir",
		line: "Law and parliament govern; the crown passes to a single heir.",
		U: 0.25,
		q: 1.0,
	}),
	row({
		type: "semi_constitutional_monarchy",
		label: "Semi-Constitutional Monarchy",
		family: "monarchy",
		system: "single_heir",
		line: "The monarch keeps real power under a constitution; the crown passes to a single heir.",
		U: 0.25,
		q: 1.0,
	}),
	row({
		type: "democratic_city_state",
		label: "Democratic City-State",
		family: "republic",
		system: "election",
		line: "Citizens rule directly and elect their officers.",
		U: 0.2,
		q: 1.1,
		maxProvinces: 4,
	}),
	row({
		type: "oligarchic_republic",
		label: "Oligarchic Republic",
		family: "republic",
		system: "election",
		line: "Leading houses rule and elect the head of state.",
		U: 0.2,
		q: 1.1,
	}),
	row({
		type: "peasant_republic",
		label: "Peasant Republic",
		family: "republic",
		system: "election",
		line: "Free farmers rule themselves and elect their headman.",
		U: 0.04,
		q: 0.65,
		maxProvinces: 4,
		minHabitability: 0.3,
	}),
	row({
		type: "pirate_republic",
		label: "Pirate Republic",
		family: "republic",
		system: "election",
		line: "Crews rule a haven and elect their captain.",
		U: 0.35,
		q: 1.0,
		maxProvinces: 3,
		minWaterAccess: 2,
	}),
	row({
		type: "dynastic_signoria",
		label: "Dynastic Signoria",
		family: "republic",
		system: "single_heir",
		line: "One house dominates a former republic; power passes to a single heir.",
		U: 0.3,
		q: 1.3,
	}),
	row({
		type: "confederal_republic",
		label: "Confederal Republic",
		family: "republic",
		system: "election",
		line: "Member states share power and their delegates elect the leadership.",
		U: 0.2,
		q: 0.75,
		minProvinces: 2,
	}),
	row({
		type: "presidential_republic",
		label: "Presidential Republic",
		family: "republic",
		system: "election",
		line: "An elected president governs.",
		U: 0.4,
		q: 1.0,
	}),
	row({
		type: "parliamentary_republic",
		label: "Parliamentary Republic",
		family: "republic",
		system: "election",
		line: "Parliament governs through a leader it elects.",
		U: 0.4,
		q: 0.9,
	}),
	row({
		type: "semi_presidential_republic",
		label: "Semi-Presidential Republic",
		family: "republic",
		system: "election",
		line: "An elected president shares power with a prime minister.",
		U: 0.4,
		q: 1.0,
	}),
	row({
		type: "military_junta",
		label: "Military Junta",
		family: "republic",
		system: "appointment",
		line: "Officers rule and appoint the next leader.",
		U: 0.25,
		q: 1.2,
	}),
	row({
		type: "dictatorial_rule",
		label: "Dictatorial Rule",
		family: "republic",
		system: "appointment",
		line: "One person rules alone until a successor is installed.",
		U: 0.28,
		q: 1.15,
	}),
	row({
		type: "socialist_state",
		label: "Socialist State",
		family: "republic",
		system: "appointment",
		line: "One party rules and appoints the leader.",
		U: 0.3,
		q: 1.15,
	}),
	row({
		type: "fascist_state",
		label: "Fascist State",
		family: "republic",
		system: "appointment",
		line: "A nationalist leader holds total power until a successor is installed.",
		U: 0.32,
		q: 1.25,
	}),
	row({
		type: "theocracy",
		label: "Theocracy",
		family: "theocracy",
		system: "appointment",
		line: "Clergy rule and appoint the next head.",
		U: 0.08,
		q: 1.2,
	}),
	row({
		type: "imperial_cult",
		label: "Imperial Cult",
		family: "theocracy",
		system: "single_heir",
		line: "A sacred ruler reigns; the throne passes to a single heir.",
		U: 0.1,
		q: 1.3,
	}),
	row({
		type: "monastic_state",
		label: "Monastic State",
		family: "theocracy",
		system: "appointment",
		line: "A religious order rules and appoints its master.",
		U: 0.06,
		q: 1.3,
		maxProvinces: 9,
	}),
	row({
		type: "trading_company",
		label: "Trading Company",
		family: "colonial",
		system: "appointment",
		line: "A chartered company rules and appoints the governor.",
		U: 0.3,
		q: 1.3,
	}),
	row({
		type: "crown_colony",
		label: "Crown Colony",
		family: "colonial",
		system: "appointment",
		line: "The home state rules directly and appoints the governor.",
		U: 0.3,
		q: 1.3,
	}),
	row({
		type: "settler_colony",
		label: "Settler Colony",
		family: "colonial",
		system: "appointment",
		line: "Settlers run local affairs under an appointed governor.",
		U: 0.15,
		q: 1.0,
	}),
]

const types: GovernmentType[] = rows.map(([type]) => type)

const entries = Object.fromEntries(rows) as Record<
	GovernmentType,
	GovernmentEntry
>

const indices = Object.fromEntries(
	types.map((type, index) => [type, index]),
) as Record<GovernmentType, number>

function indexOf(type: GovernmentType): number {
	return indices[type]
}

function familyOfIndex(index: number): GovernmentFamily {
	return entries[types[index]]?.family ?? "monarchy"
}

function systemOfIndex(index: number): SuccessionSystem {
	return entries[types[index]]?.system ?? "single_heir"
}

// Realms held as the dynasty's patrimony are divided among the ruler's heirs.
function partitionsOfIndex(index: number): boolean {
	return entries[types[index]]?.partitions ?? false
}

// Royal marriages bind realms only where a house holds the throne: single-heir
// realms and non-republican elections. Republic and appointed rulers marry
// privately.
function marriageAlliancesOfIndex(index: number): boolean {
	const system = systemOfIndex(index)
	return (
		system === "single_heir" ||
		(system === "election" && familyOfIndex(index) !== "republic")
	)
}

function line(type: string | null): string | null {
	return type && Object.hasOwn(entries, type)
		? entries[type as GovernmentType].line
		: null
}

export const GOVERNMENT_CATALOG = {
	line,
	types,
	entries,
	indexOf,
	familyOfIndex,
	systemOfIndex,
	partitionsOfIndex,
	marriageAlliancesOfIndex,
}
