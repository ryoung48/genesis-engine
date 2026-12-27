import type { ReadLocationParams } from "@/model/history/location-types/forms/types"
import type {
	LocationForm,
	LocationFormEntry,
	LocationReason,
	PlaceLocationParams,
} from "@/model/history/location-types/types"

const entries: readonly LocationFormEntry[] = [
	{ form: "wasteland", type: "wasteland", label: "Wasteland" },
	{ form: "wild", type: "wild", label: "Wild land" },
	{ form: "town", type: "town", label: "Town" },
	{ form: "city", type: "town", label: "City" },
	{ form: "metropolis", type: "town", label: "Metropolis" },
	{ form: "temple", type: "temple", label: "Temple" },
	{ form: "monastery", type: "temple", label: "Monastery" },
	{ form: "shrine", type: "temple", label: "Shrine" },
	{ form: "castle_1", type: "castle", label: "Castle, level 1" },
	{ form: "castle_2", type: "castle", label: "Castle, level 2" },
	{ form: "castle_3", type: "castle", label: "Castle, level 3" },
	{ form: "fort_1", type: "castle", label: "Fort, level 1" },
	{ form: "fort_2", type: "castle", label: "Fort, level 2" },
	{ form: "fort_3", type: "castle", label: "Fort, level 3" },
	{ form: "tribal_camp", type: "tribal", label: "Tribal camp" },
	{ form: "tribal_stronghold", type: "tribal", label: "Tribal stronghold" },
	{ form: "small_town", type: "village", label: "Small town" },
	{ form: "village", type: "village", label: "Village" },
	{ form: "hamlet", type: "village", label: "Hamlet" },
]

const reasons: readonly LocationReason[] = [
	"desolate",
	"unsettled",
	"foragers",
	"poor_land",
	"emptied",
	"capital",
	"metropolis",
	"largest_town",
	"holy_seat",
	"holy_site",
	"devout_culture",
	"theocracy",
	"faith",
	"war",
	"pass",
	"crossing",
	"border",
	"district",
	"old_town",
	"castle_culture",
	"tribe",
	"stateless",
	"livelihood",
]

const formIndex = Object.fromEntries(
	entries.map(({ form }, index) => [form, index]),
) as Record<LocationForm, number>
const reasonIndex = Object.fromEntries(
	reasons.map((reason, index) => [reason, index]),
) as Record<LocationReason, number>

function entryOf({ types, location }: ReadLocationParams): LocationFormEntry {
	return entries[types.form[location]]
}

function reasonOf({ types, location }: ReadLocationParams): LocationReason {
	return reasons[types.reason[location]]
}

function place({
	types,
	location,
	form,
	reason,
	subject,
	site,
}: PlaceLocationParams): void {
	types.form[location] = formIndex[form]
	types.reason[location] = reasonIndex[reason]
	types.subject[location] = subject
	types.site[location] = site
}

export const LOCATION_FORMS = { entries, entryOf, reasonOf, place }
