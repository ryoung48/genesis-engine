import type { TectonicType } from "@/model/celestial/orbit-body/types"

interface TectonicTypeText {
	label: string
	description: string
}

export const TECTONIC_TYPE_TEXT: Record<TectonicType, TectonicTypeText> = {
	mature: {
		label: "Mature Plate Tectonics",
		description:
			"Today's Earth. Stiff plates drift across the globe, pulled along where old sea floor sinks. Expect long mountain chains, deep trenches, curved island arcs and wide oceans.",
	},
	earlyPlates: {
		label: "Early Plate Tectonics",
		description:
			"The first lasting plates, on a planet hotter inside than Earth. Warm crust sags under its own weight, so mountains are broad but low, with wide shallow seas behind the island arcs.",
	},
	episodicLid: {
		label: "Episodic Mobile Lid",
		description:
			"Plates that start, stall and start again. Mountains, trenches and island arcs come in broken stretches around a few early continents, with quiet ground between them.",
	},
	sluggishLid: {
		label: "Sluggish Lid",
		description:
			"Slow plates, carried along by the hot rock flowing beneath them. Land is squeezed over a wide area into very broad highlands, and trenches have island arcs on both sides.",
	},
	ridgeOnly: {
		label: "Ridge-Only Sluggish Lid",
		description:
			"Plates spread apart at ridges in the sea but never sink back down. The crust has to pile up somewhere, so land is squeezed into plateaus with long arms, without trenches or island arcs.",
	},
	distributed: {
		label: "Distributed Deformation",
		description:
			"Many small plates that bend all the way through, not only at their edges. Long island arcs link up around them, with knots of mountains and land pulled apart into strips.",
	},
	squishyLid: {
		label: "Squishy Lid",
		description:
			"Melt rising from below keeps the crust soft, so it stretches and folds instead of breaking into lasting plates. Look for crumpled plateaus, crossing rifts and huge ringed ridges.",
	},
	deformableLid: {
		label: "Deformable Lid",
		description:
			"Crust too weak to form plates or hold up tall mountains. The slow flow beneath drags it along, leaving low, streaky folds, thin curved islands and volcanoes almost everywhere.",
	},
	dripPlume: {
		label: "Drip and Plume",
		description:
			"One unbroken shell with no moving plates. Plumes of hot rock lift wide volcanic highlands, while cold, heavy patches of crust sink away and leave basins.",
	},
	heatPipe: {
		label: "Heat Pipes",
		description:
			"A very hot interior that cools through volcanoes instead of moving plates. Lava keeps burying the surface, building wide, gentle land, while the squeezed crust pushes up long ridges.",
	},
	stagnantLid: {
		label: "Stagnant Lid",
		description:
			"A world that has lost most of its heat. The crust is one thick, still shell, so a few giant volcanic bulges, long rifts and worn craters can last for billions of years.",
	},
	young: {
		label: "Young World",
		description:
			"A crust that has only just hardened. Nothing has reshaped the ground yet, so old cratered highlands stand above shallow seas, cut by one long belt of rifts.",
	},
}

export const TECTONIC_TYPES = Object.keys(TECTONIC_TYPE_TEXT) as TectonicType[]
