import { GOVERNMENT_AXES } from "@/model/society/government"
import type {
	GovernmentAuthority,
	GovernmentAxes,
	GovernmentForm,
	GovernmentSuccession,
} from "@/model/society/government/types"
import { hslToRgb } from "@/ui/genesis/shared/title-colors"

const hue: Record<GovernmentForm, number> = {
	tribal: 30,
	monarchy: 215,
	republic: 140,
	theocracy: 277,
	colonial: 8,
}
const lightness: Record<GovernmentAuthority, number> = {
	autocratic: 0.34,
	assembly: 0.44,
	oligarchic: 0.54,
	confederate: 0.64,
}
const saturation: Record<GovernmentSuccession, number> = {
	partition: 0.44,
	single_heir: 0.6,
	elected: 0.76,
	appointment: 0.92,
}

export function aggregateGovernmentColor({
	form,
	authority,
}: Pick<GovernmentAxes, "form" | "authority">) {
	return hslToRgb([hue[form] / 360, 0.68, lightness[authority]])
}

export const GOVERNMENT_COLORS = new Map(
	GOVERNMENT_AXES.governments.map((axes) => [
		GOVERNMENT_AXES.encode(axes),
		hslToRgb([
			hue[axes.form] / 360,
			saturation[axes.succession],
			lightness[axes.authority],
		]),
	]),
)
