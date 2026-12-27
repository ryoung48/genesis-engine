import type { PersonKey } from "@/model/people/query/types"

export interface ProvinceSelection {
	kind: "province"
	id: number
	originNation: number | null
}

export type WikiSelection =
	| { kind: "nation"; id: number }
	| { kind: "organization"; id: string }
	| { kind: "war"; id: number }
	| { kind: "person"; id: PersonKey }
	| { kind: "religion"; id: number }
	| { kind: "culture"; id: number }
	| ProvinceSelection
	| { kind: "location"; id: number; originProvince: ProvinceSelection | null }
	| null
