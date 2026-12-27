import { LOCATION_FORMS } from "@/model/history/location-types/forms"
import type {
	Devotion,
	DevotionParams,
	PlaceSanctuariesParams,
	SacredProvince,
	SanctuaryForm,
	SanctuaryFormParams,
} from "@/model/history/location-types/sanctuaries/types"
import { LOCATION_TRIBAL } from "@/model/history/location-types/tribal"
import type { LocationTypesContext } from "@/model/history/location-types/types"
import { CULTURE_TRADITIONS } from "@/model/history/sim/culture/traditions"
import { TRADITION_CATALOG } from "@/model/history/sim/culture/traditions/catalog"
import { RELIGION } from "@/model/history/sim/religion"
import { HOLY_SITES } from "@/model/history/sim/religion/holy-sites"
import { RELIGION_DOCTRINE } from "@/model/people/doctrine"
import { MATH } from "@/model/shared/math/core"
import { HASH } from "@/model/shared/random/hash"
import { GOVERNMENT_CATALOG } from "@/model/society/government"

const ANIMISTIC = RELIGION.religionTypeNames.indexOf("Animistic")
const CHANNEL = 4120
// Share of farmed or herded provinces without a holy site that get a sanctuary.
const FAITH_RATE = 0.1
const SPIRITUAL_RATE = 0.2
const TRADITION_RATE = 0.35
// Western Europe's monasteries multiplied from the 900s to the 1200s, held their
// number until the 1500s, and many closed by about 1800.
const FOUNDING_LEVELS = [2.5, 3.15, 3.6, 4.1, 5]
const FOUNDING_RATES = [1, 1.25, 2, 2, 1]
// Temples replace shrines from about 3000 BC and the first monasteries stand
// from about 500 BC: the leading TL at those dates.
const TEMPLE_LEVEL = 1.4
const MONASTERY_LEVEL = 2.25
const BUILDERS = new Set(
	["fervent_temple_builders", "monastic_communities"].map((key) =>
		TRADITION_CATALOG.entries.findIndex((entry) => entry.key === key),
	),
)
const SPIRITUAL = TRADITION_CATALOG.ethoses.findIndex(
	(ethos) => ethos.key === "spiritual",
)

function sacredProvinces({
	world,
}: LocationTypesContext): Map<number, SacredProvince> {
	const { sites, eminent, religiousSeat, headKind } = world.holySites
	const sacred = new Map<number, SacredProvince>()
	const slots = Array.from(sites.keys())
		.filter((slot) => sites[slot] >= 0)
		.sort((a, b) => eminent[a] - eminent[b] || b - a)
	for (const slot of slots)
		sacred.set(sites[slot], {
			reason: "holy_site",
			religion: Math.floor(slot / HOLY_SITES.sitesPerReligion),
		})
	for (let religion = headKind.length - 1; religion >= 0; religion--)
		if (
			headKind[religion] === HOLY_SITES.headKind.spiritual &&
			religiousSeat[religion] >= 0
		)
			sacred.set(religiousSeat[religion], { reason: "holy_seat", religion })
	return sacred
}

function formOf({
	context: { world, frame, leadingLevel },
	province,
	religion,
	reason,
}: SanctuaryFormParams): SanctuaryForm {
	if (leadingLevel < TEMPLE_LEVEL) return "shrine"
	if (religion < 0) return "temple"
	if (world.religionTypes[religion] === ANIMISTIC) return "shrine"
	if (
		leadingLevel < MONASTERY_LEVEL ||
		reason === "holy_seat" ||
		LOCATION_TRIBAL.holds({ frame, province })
	)
		return "temple"
	const { religionTypes, religionFamilies, holySites, seed } = world
	const monastic = RELIGION_DOCTRINE.takesVows({
		doctrine: RELIGION_DOCTRINE.of({
			religionTypes,
			religionFamilies,
			forager: holySites.forager,
			seed,
		}),
		religion,
	})
	return monastic ? "monastery" : "temple"
}

function devotion({ context, province }: DevotionParams): Devotion | null {
	const { frame, world } = context
	const culture = frame.provinceCulture[province]
	const religion = frame.provinceReligion[province]
	if (religion < 0) return null
	const { traditions, ethos } = world.cultureTraditions
	const { slots } = CULTURE_TRADITIONS
	const builds =
		culture >= 0 &&
		traditions
			.subarray(culture * slots, (culture + 1) * slots)
			.some((tradition) => BUILDERS.has(tradition))
	if (builds)
		return { reason: "devout_culture", subject: culture, rate: TRADITION_RATE }
	const nation = frame.provinceNation[province]
	const government = frame.nations.get(nation)?.government ?? null
	if (GOVERNMENT_CATALOG.familyOf(government) === "theocracy")
		return { reason: "theocracy", subject: nation, rate: TRADITION_RATE }
	return culture >= 0 && ethos[culture] === SPIRITUAL
		? { reason: "devout_culture", subject: culture, rate: SPIRITUAL_RATE }
		: { reason: "faith", subject: religion, rate: FAITH_RATE }
}

function place({ context }: PlaceSanctuariesParams): void {
	const { world, types, members, seats, seatLocation } = context
	const { settled, towns, ground, frame } = context
	const sacred = sacredProvinces(context)
	const founding = MATH.piecewise({
		domain: FOUNDING_LEVELS,
		range: FOUNDING_RATES,
		x: context.leadingLevel,
	})
	const summitOf = (locations: number[]) =>
		locations.reduce((a, b) =>
			world.elevation_km[ground.summit[b]] >
			world.elevation_km[ground.summit[a]]
				? b
				: a,
		)
	members.forEach((locations, province) => {
		if (locations.length === 0 || world.provinces.desolate[province]) return
		const seat = seatLocation[province]
		const holy = sacred.get(province)
		if (holy) {
			const location = seats[province] ? seat : summitOf(locations)
			types.sacredTo[location] = holy.religion
			if (!settled[province] || towns[province]) return
			LOCATION_FORMS.place({
				types,
				location,
				form: formOf({
					context,
					province,
					religion: holy.religion,
					reason: holy.reason,
				}),
				reason: holy.reason,
				subject: holy.religion,
				site: seats[province]
					? world.settlementRegions[province]
					: ground.summit[location],
			})
			return
		}
		if (!settled[province]) return
		const devout = devotion({ context, province })
		if (
			!devout ||
			HASH.unit({ seed: world.seed, channel: CHANNEL, salt: province }) >=
				devout.rate * founding
		)
			return
		const atSeat = seats[province] === 1 && !towns[province]
		const remote = locations.filter((location) => location !== seat)
		if (!atSeat && remote.length === 0) return
		const location = atSeat ? seat : summitOf(remote)
		LOCATION_FORMS.place({
			types,
			location,
			form: formOf({
				context,
				province,
				religion: frame.provinceReligion[province],
				reason: devout.reason,
			}),
			reason: devout.reason,
			subject: devout.subject,
			site: atSeat
				? world.settlementRegions[province]
				: ground.summit[location],
		})
	})
}

export const LOCATION_SANCTUARIES = { place }
