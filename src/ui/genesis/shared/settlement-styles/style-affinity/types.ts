import type {
	SettlementStyle,
	StyleClimate,
} from "@/ui/genesis/shared/settlement-styles/types"

export interface ClimatePair {
	a: StyleClimate
	b: StyleClimate
}

export interface StylePair {
	a: SettlementStyle
	b: SettlementStyle
}

export interface FootingParams {
	style: SettlementStyle
	/** Share of the land that is high or broken, from 0 to 1. */
	highland: number
}

export interface FitParams {
	style: SettlementStyle
	climate: StyleClimate
}
