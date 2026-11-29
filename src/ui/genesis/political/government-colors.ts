import { GOVERNMENT_CATALOG } from "@/model/society/government"
import { GovernmentType } from "@/model/society/types"

export const GOVERNMENT_COLORS_BY_TYPE: Record<
	GovernmentType,
	[number, number, number]
> = {
	// tribal — orange / brown family
	chiefdom: [0.8, 0.56, 0.28],
	tribal_monarchy: [0.55, 0.35, 0.14],
	tribal_federation: [0.93, 0.76, 0.5],
	native_council: [0.44, 0.24, 0.11],
	// monarchy — blue family
	feudal_monarchy: [0.42, 0.54, 0.72],
	elective_monarchy: [0.55, 0.78, 0.95],
	absolute_monarchy: [0.06, 0.16, 0.44],
	constitutional_monarchy: [0.13, 0.4, 0.85],
	// republic — green family
	oligarchic_republic: [0.1, 0.56, 0.46],
	dynastic_signoria: [0.36, 0.6, 0.28],
	presidential_republic: [0.24, 0.64, 0.34],
	parliamentary_republic: [0.48, 0.84, 0.46],
	// theocracy — purple / magenta family
	theocracy: [0.52, 0.24, 0.7],
	monastic_state: [0.28, 0.11, 0.46],
	imperial_cult: [0.82, 0.18, 0.58],
	// republic extensions
	military_junta: [0.3, 0.46, 0.16],
	one_party_state: [0.06, 0.4, 0.18],
	// colonial
	trading_company: [0.902, 0.329, 0.239],
	settler_colony: [0.961, 0.549, 0.502],
	semi_constitutional_monarchy: [0.3, 0.55, 0.8],
	semi_presidential_republic: [0.16, 0.76, 0.6],
	crown_colony: [0.75, 0.24, 0.16],
}

export const GOVERNMENT_COLORS_CSS: Record<number, string> = Object.fromEntries(
	GOVERNMENT_CATALOG.types.map((type, index) => {
		const [r, g, b] = GOVERNMENT_COLORS_BY_TYPE[type]
		return [
			index,
			`rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)})`,
		]
	}),
) as Record<number, string>
