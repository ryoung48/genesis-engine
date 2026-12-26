import type {
	RecordGeologyParams,
	SedimentSettings,
} from "@/model/geography/tectonics/geologic-record/types"

export interface LidSedimentSettings extends SedimentSettings {
	craterFillKm: number
	quietMyr: number
}

export interface LaySedimentParams extends RecordGeologyParams {
	settings: LidSedimentSettings
}

export type FillCratersParams = Pick<
	LaySedimentParams,
	"space" | "sample" | "crust" | "craters" | "settings"
>
