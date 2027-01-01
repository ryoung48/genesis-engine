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

export interface FitParams {
	style: SettlementStyle
	climate: StyleClimate
}
