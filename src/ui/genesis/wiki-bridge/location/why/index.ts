import type { LocationReason } from "@/model/history/location-types/types"
import type { LocationWhyParams } from "@/ui/genesis/wiki-bridge/location/why/types"

const LINES: Record<LocationReason, (params: LocationWhyParams) => string> = {
	desolate: () => "Nobody can live off this land",
	unsettled: () => "Nobody has settled here yet",
	foragers: ({ culture, names }) =>
		culture >= 0
			? `The ${names.culture(culture)} live here by foraging, without lasting settlements`
			: "Its people live by foraging, without lasting settlements",
	poor_land: () => "The land is too poor to farm",
	emptied: () => "Everyone here has moved to the town of the province",
	capital: ({ subject, names }) => `The capital of ${names.nation(subject)}`,
	metropolis: () => "Grew into a metropolis of more than 100,000 townspeople",
	market: () => "The market center that the towns around trade through",
	largest_town: ({ nation, names }) =>
		nation >= 0
			? `The largest town in this part of ${names.nation(nation)}`
			: "The largest town around",
	holy_seat: ({ subject, names }) =>
		`The ${names.religion(subject)} faith is led from here`,
	holy_site: ({ subject, names }) =>
		`A holy site of the ${names.religion(subject)} faith`,
	devout_culture: ({ subject, names }) =>
		`Raised by the devout ${names.culture(subject)}`,
	theocracy: ({ subject, names }) =>
		`Raised by the clergy who rule ${names.nation(subject)}`,
	faith: ({ subject, names }) =>
		`Serves the ${names.religion(subject)} faithful of the countryside`,
	war: ({ subject, names }) =>
		`Holds the front against ${names.nation(subject)}`,
	pass: () => "Guards a road over the mountains",
	crossing: ({ subject, names }) =>
		`Guards the crossing of the ${names.river(subject)} River`,
	border: ({ subject, names }) =>
		`Guards the border with ${names.nation(subject)}`,
	district: () => "The seat of its district",
	old_town: () => "Protects a market town that larger neighbors outgrew",
	lordship: () => "The seat of the lord of the land around",
	castle_culture: ({ subject, names }) =>
		`Built by the ${names.culture(subject)}, who hold their land from strongholds`,
	tribe: ({ subject, names }) => `Home to a clan of ${names.nation(subject)}`,
	stateless: ({ subject, names }) =>
		subject >= 0
			? `Home to a ${names.culture(subject)} clan that answers to no nation`
			: "Home to a clan that answers to no nation",
	livelihood: ({ smallTown, good }) =>
		smallTown
			? "A market town that larger neighbors outgrew"
			: good
				? `People settled here for its ${good}`
				: "People settled here to work the land",
}

function describe(params: LocationWhyParams): string {
	const { reason, sacredTo, names } = params
	const line = LINES[reason](params)
	return sacredTo >= 0
		? `${line}, and a holy site of the ${names.religion(sacredTo)} faith.`
		: `${line}.`
}

export const LOCATION_WHY = { describe }
