import type { LegendQuery } from "@/model/starreach/paragons/legends/types"
import type { Legend } from "@/model/starreach/paragons/types"

function of({ state, empire, leader }: LegendQuery): Legend | undefined {
	return state.paragons.legends.find((legend) => legend.empire === empire && legend.leader === leader)
}

function legendary({ state, empire, leader }: LegendQuery): boolean {
	return of({ state, empire, leader })?.tier === "legendary"
}

function immortal({ state, empire, leader }: LegendQuery): boolean {
	return of({ state, empire, leader })?.immortal === true
}

export const LEGENDS = { of, legendary, immortal }
