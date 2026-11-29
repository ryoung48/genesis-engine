import type {
	GovernmentAuthority,
	GovernmentAxes,
	GovernmentForm,
	GovernmentKey,
	GovernmentSuccession,
	SuccessionSystem,
} from "@/model/society/government/types"

const forms = [
	"tribal",
	"monarchy",
	"republic",
	"theocracy",
	"colonial",
] as const
const authorities = [
	"autocratic",
	"assembly",
	"oligarchic",
	"confederate",
] as const
const successions = [
	"partition",
	"single_heir",
	"elected",
	"appointment",
] as const

function encode({ form, authority, succession }: GovernmentAxes): number {
	const formIndex = forms.indexOf(form)
	const authorityIndex = authorities.indexOf(authority)
	const successionIndex = successions.indexOf(succession)
	if (formIndex < 0 || authorityIndex < 0 || successionIndex < 0)
		throw new RangeError(
			`Invalid government: ${form}/${authority}/${succession}`,
		)
	return (
		(formIndex * authorities.length + authorityIndex) * successions.length +
		successionIndex
	)
}

function form(code: number): GovernmentForm {
	return forms[Math.floor(code / (authorities.length * successions.length))]
}

function decode(code: number): GovernmentAxes | null {
	if (!Number.isInteger(code) || code < 0) return null
	const governmentForm = form(code)
	const authority =
		authorities[Math.floor(code / successions.length) % authorities.length]
	if (!governmentForm) return null
	return {
		form: governmentForm,
		authority,
		succession: successions[code % successions.length],
	}
}

const governments = forms.flatMap((form) =>
	authorities.flatMap((authority) =>
		successions.map((succession) => ({ form, authority, succession })),
	),
)

function axesKey({
	form,
	authority,
	succession,
}: GovernmentAxes): GovernmentKey {
	return `${form}/${authority}/${succession}`
}

const keys = new Map<string, GovernmentAxes>(
	governments.map((government) => [axesKey(government), government]),
)

function key(code: number): GovernmentKey {
	const government = decode(code)
	if (!government) throw new RangeError(`Invalid government code: ${code}`)
	return axesKey(government)
}

function parse(value: string | null): GovernmentAxes | null {
	const government = value === null ? undefined : keys.get(value)
	return government ? { ...government } : null
}

const formLabels: Record<GovernmentForm, string> = {
	tribal: "Tribal",
	monarchy: "Monarchy",
	republic: "Republic",
	theocracy: "Theocracy",
	colonial: "Colonial",
}
const authorityLabels: Record<GovernmentAuthority, string> = {
	autocratic: "Autocratic",
	assembly: "Assembly",
	oligarchic: "Oligarchic",
	confederate: "Confederate",
}
const successionLabels: Record<GovernmentSuccession, string> = {
	partition: "Partition",
	single_heir: "Single heir",
	elected: "Elected",
	appointment: "Appointment",
}

function label({ form, authority, succession }: GovernmentAxes): string {
	return `${formLabels[form]} (${authorityLabels[authority]}, ${successionLabels[succession]})`
}

function system(code: number): SuccessionSystem {
	const succession = successions[code % successions.length]
	if (succession === "elected") return "election"
	return succession === "appointment" ? "appointment" : "single_heir"
}

function partitions(code: number): boolean {
	return code % successions.length === successions.indexOf("partition")
}

function marriageAlliances(code: number): boolean {
	const succession = system(code)
	return (
		succession === "single_heir" ||
		(succession === "election" && form(code) !== "republic")
	)
}

export const GOVERNMENT_AXES = {
	forms,
	authorities,
	successions,
	governments,
	formLabels,
	authorityLabels,
	successionLabels,
	encode,
	decode,
	form,
	key,
	parse,
	label,
	system,
	partitions,
	marriageAlliances,
}
