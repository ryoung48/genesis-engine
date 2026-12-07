import type { WorldFrame } from "@/model/history/world-frame/types"

export type DiseaseRgb = [number, number, number]

export interface DiseaseProvinceParams {
	frame: WorldFrame
	province: number
}

export interface DiseaseHover {
	label: string
	value: string
	color: DiseaseRgb | null
}
