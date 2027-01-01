export const uiWeatherMap = {
	land: [0.0232, 0.0284, 0.0356] as [number, number, number],
	ocean: [0.008, 0.0194, 0.0423] as [number, number, number],
}

export const uiPalette = {
	war: "#b91c1c",
	siege: "#7f1d1d",
	treasury: {
		critical: "#b91c1c",
		caution: "#f59e0b",
		healthy: "#22c55e",
	},
	army: {
		regulars: "#1d4ed8",
		levies: "#ca8a04",
		mercenaries: "#7c3aed",
		tribesmen: "#15803d",
	},
	giantStar: "#ef4444",
	moonHighland: "#c2c2c2",
	martianHighland: "#d7724d",
	brownDwarfL: "#a95632",
	brownDwarfT: "#895949",
	brownDwarfY: "#685b60",
	neutronStarGlow: "#8cecff",
	accent: "#4f46e5",
	sectorBoundary: "#cbd5e1",
	sectorCapital: "#38bdf8",
	colony: "#f0abfc",
	station: {
		industry: "#fb923c",
		outpost: "#e2e8f0",
		trade: "#2dd4bf",
		habitat: "#a3e635",
		independent: "#60a5fa",
		pirate: "#f87171",
	},
	nationCapital: "#fbbf24",
	galaxySearchMatch: "#4ade80",
	rebel: "#000000",
	activeDark: "#0f172a",
	person: {
		noHouse: "#94a3b8",
		deceased: "#000000",
		health: {
			Excellent: "#15803d",
			Good: "#22c55e",
			Fine: "#84cc16",
			Poor: "#f59e0b",
			"Near death": "#ea580c",
			Dying: "#b91c1c",
		},
		trait: {
			virtue: "#0d9488",
			vice: "#e11d48",
			neutral: "#7c3aed",
			gift: "#0284c7",
			defect: "#ea580c",
			lineage: "#ca8a04",
		},
		kinship: {
			cousin: "#fca5a5",
			"uncle-niece": "#ef4444",
			"half-sibling": "#b91c1c",
			sibling: "#7f1d1d",
		},
		condition: ["#eab308", "#f59e0b", "#f97316", "#ea580c", "#b91c1c"],
		opinion: {
			positive: "#0d9488",
			negative: "#e11d48",
			neutral: "#94a3b8",
		},
	},
	swatch: {
		stripeBackground: "rgba(15, 23, 42, 0.85)",
		stripedBorder: "rgba(255, 255, 255, 0.15)",
		plainBorder: "rgba(203, 213, 225, 0.8)",
	},
} as const

export const uiGalaxyMap = {
	matchMarkerMinSizePx: 12,
	matchMarkerStarSizeRatio: 2.6,
	matchMarkerStrokePx: 1.5,
} as const

export const uiWindMap = {
	maxSpeedMs: 20,
	columns: 32,
	fullLengthFraction: 0.9,
	headLengthFraction: 0.35,
	headHalfAngleRad: 0.5,
	arrowColor: uiPalette.activeDark,
	globeRadius: 1.02,
	raisedGlobeRadius: 1.06,
	mapDepth: 0.003,
} as const

export const uiWaterSymbols = {
	radiusRad: 0.003,
	globeRadius: 1.02,
	raisedGlobeRadius: 1.06,
	mapDepth: 0.003,
} as const

export const uiSiteSymbols = {
	radiusRad: 0.0035,
	globeRadius: 1.021,
	raisedGlobeRadius: 1.061,
	mapDepth: 0.0032,
} as const

export const uiTerrainIcons = {
	relief: { color: "#2b1c12", widthPx: 0.65 },
	plant: { color: "#4a3022", widthPx: 0.55 },
	/** Grass, shrubs and sand: fainter than trees, so open country stays quiet. */
	ground: { color: "#523a2b", widthPx: 0.62 },
	/** Ink strength of the smallest relief; the largest is 1. */
	faintestInk: 0.82,
	sizePx: {
		mountain: 17,
		snowPeak: 17,
		volcano: 15,
		hill: 15,
		hillWooded: 15,
		hillPine: 15,
		hillRocky: 15,
		hillTerraced: 15,
		dune: 26,
		stipple: 2.2,
		rainforest: 8,
		palm: 8,
		acacia: 8.5,
		baobab: 9,
		laurel: 7,
		oak: 7,
		redwood: 8.5,
		spruce: 7.5,
		larch: 7.5,
		cypress: 7.5,
		snag: 7.5,
		grass: 4.6,
		tundra: 4.6,
		scrub: 4.4,
		cactus: 7,
		cracks: 5,
		marsh: 7,
		canyon: 24,
		gorge: 20,
		waterfall: 18,
		seaCliffs: 20,
		towerKarst: 20,
		stoneForest: 19,
		sinkholes: 20,
		badlands: 24,
		geyser: 17,
		crater: 20,
		caldera: 24,
		lavaLake: 22,
		bog: 7,
		fen: 7,
		saltMarsh: 7,
		floodplain: 7,
		mangrove: 7,
		swamp: 7,
		peatForest: 7,
		caveSolution: 13,
		caveSinkhole: 12,
		caveGrotto: 13,
		caveLava: 13,
		caveSea: 13,
		caveTalus: 12,
		caveGlacier: 13,
	},
	/** Plants are drawn in tiles this many plants wide, so one icon can hold a whole grove. */
	groveWidth: 4,
	/** Ground cover is drawn in patches this many marks wide. */
	patchWidth: {
		grass: 12,
		tundra: 12,
		scrub: 12,
		stipple: 28,
		cracks: 6,
		marsh: 7,
	},
	spacingPx: {
		mountain: 5.2,
		volcano: 9,
		hill: 10,
		dune: 14,
		open: 13,
		bare: 10,
	},
	/** Spacing of grass, shrub and sand patches; close enough that large ones run together. */
	patchSpacingPx: { single: 9, few: 16, grove: 25 },
	cracksSpacingPx: { single: 7, few: 11, grove: 16 },
	marshSpacingPx: { single: 7, few: 12, grove: 18 },
	/** Spacing in forest and woodland by group; single trees only fill coasts too narrow for a grove. */
	woodSpacingPx: { single: 8, few: 9.5, grove: 11 },
	/** Icons scattered inside one mesh region, so close-up forests and ranges stay packed. */
	perRegion: {
		mountain: 3,
		volcano: 1,
		hill: 1,
		dune: 1,
		forest: 3,
		woodland: 3,
		open: 2,
		bare: 2,
		cracks: 2,
		marsh: 3,
	},
	/** Extra groves in each region of these covers, which show only up close so forests close over. */
	infillPerRegion: { forest: 7, woodland: 3 },
	/** The first few extra groves of a region, and then the rest, each find room at icons this many region widths wide. */
	infillFirst: 3,
	infillSizeRegions: [2, 0.75],
	/** They fade in as a mesh region grows from the first width on screen to the second, in pixels. */
	infillFadePx: [18, 36],
	reliefScale: [0.68, 1.75],
	volcanoScale: [1.05, 1.4],
	plantScale: [0.9, 1.15],
	tilePx: 160,
	tileMargin: 6,
	/** Width on screen of a rock among the ground cover. */
	rockPx: 8,
	/** Tile size of the close-up drawings. */
	nearTilePx: 156,
	/** Detail fades in as icons grow from the first to the second of these times their size. */
	detailGrowth: [1.15, 1.6],
	/** How much larger relief stands up close, so peaks tower over the trees like real mountains. */
	closeSwell: {
		peak: 3.6,
		landform: 1.8,
		cave: 2.2,
		wetland: 1.4,
		hill: 2.2,
		terraces: 3,
	},
	/** Share of the peaks still drawn once fully swollen, so a range stays readable. */
	closePeakShare: 0.28,
	/** Relief swells as icons grow from the first to the second of these times their size. */
	swellGrowth: [1.15, 2.8],
	/** Tile size and columns of the large peak drawings, and the width of their lines up close. */
	peakTilePx: 512,
	peakColumns: 8,
	lushTilePx: 304,
	/** Close-up hills take the line of a drawing this many times their size afar, so it stays fine. */
	hillDetail: 2.4,
	/** Plants across a close-up wet drawing; afar the same width holds `patchWidth.marsh`. */
	wetPlantsAcross: 3.4,
	peakLinePx: 1.5,
	/** Icons keep their pixel size until the mesh runs out of regions, then grow with the map up to this factor. */
	maxGrowth: 3,
	mapDepth: 0.0025,
	globeLift: 0.002,
	renderOrder: 3,
} as const

export const uiCoastWaves = {
	color: "#33261d",
	ink: 0.88,
	widthPx: 0.8,
	rowPx: 2.7,
	strokePx: 8.5,
	/** How far a stroke strays up and down from its row, as a share of the row. */
	wobble: 0.2,
	/** Clear water between the coast and the first ink. */
	gapPx: 0.5,
	/** Distance from the coast where the longest and shortest strokes end. */
	reachPx: [4.5, 9.5],
	/** Share of strokes left out. */
	missing: 0.04,
	/** On the globe, how far strokes may turn from level, as a sine, before they are laid out again. */
	maxRoll: 0.2,
	/** Strokes start to grow once a pixel covers fewer radians than this, and stop at maxGrowth times their size. */
	growthStart: 0.0045,
	maxGrowth: 4,
} as const

export const uiParchment = {
	land: "#bcb098",
	highland: "#8d7b61",
	shallows: "#9da092",
	deep: "#777c74",
	/** Paper that other map colours are laid over. */
	tint: "#e2d5b9",
	tintSaturation: 0.86,
	/** How much of the ordinary terrain colour still shows through. */
	colorTrace: 0.06,
	shoreShade: 0.22,
	stain: 0.34,
	grain: 0.2,
	coastline: "#35241a",
	river: "#4d5552",
	road: "#7c2a1a",
	track: "#8f5a30",
	seaRoute: "#35444d",
	settlement: {
		/** Drawn like the terrain icons in brown ink, but filled so that map lines stop at the edge. */
		ink: "#2f1e14",
		paper: "#c4b79c",
		/** Each mark is drawn again for every size, because shrinking one drawing blurs its lines. */
		sizesPx: [128, 64, 32, 16, 8],
		/** Below this size there is no room for walls and towers, and only the circle is drawn. */
		towersFromPx: 16,
		thinnestPx: 1.1,
		/** Line width in hundredths of the drawing. */
		lineWidth: 3.6,
		/** 1 is as unsteady as the terrain. */
		shake: 0.5,
		/** Drawings of each mark, so that neighbours are not copies of each other. */
		variants: 6,
		/** Size against the plain dots. */
		scale: { town: 2.5, city: 3, capital: 3.5 },
		/** Townspeople from which a town is drawn as a city. */
		cityFrom: 40_000,
		/** Settlement names stop growing with the view at this height. */
		labelMaxPx: 18,
		/** Pale edge that keeps a name readable over houses and fields. */
		halo: "#d9ccb0",
		haloWidth: "9%",
	},
	/** Which settlements have walls, and how the ring of wall around their houses is drawn. */
	walls: {
		townFrom: 12_000,
		capitalFrom: 5_000,
		/** Cities of this size still have the wall of an earlier, smaller town around their middle. */
		innerFrom: 70_000,
		/** Worlds whose leaders reach this tech level have pulled their walls down. */
		untilTechLevel: 5.4,
		/** Thickness and height of the wall, and height of its battlements, against the width of a house. */
		width: 0.2,
		height: 0.36,
		teeth: 0.12,
	},
	/** The separate houses that a town or city spreads into as the view comes closer. */
	sprawl: {
		ink: "#2f1e14",
		paper: "#cdc1a6",
		roof: "#9c8a6c",
		/** Width of a house on the ground, in radians; about 5 km on an Earth-sized world, far larger than life. */
		house: 0.0012,
		/** Screen width of a house from which the heart of a town is drawn, and from which its outskirts are. */
		appearPx: 7.5,
		outskirtsPx: 10,
		/** Screen widths of a house over which the town's own mark fades away, leaving the houses. */
		markFadePx: [8, 10.5],
		tilePx: 128,
		mapDepth: 0.005,
		renderOrder: 4,
		/** The few boats on rivers near cities. */
		barges: {
			/** How far beyond the edge of the city they sail, in house widths. */
			reach: 14,
			/** Least distance between two of them, in house widths. */
			apart: 20,
			/** Lengths in house widths, largest first. */
			sizes: [1.25, 1, 0.8],
			/** Half the width of the narrowest water for them, in house widths. */
			narrowest: 0.28,
		},
	},
	/** The large ships that sail the sea routes. */
	merchantShips: {
		/** Width on the screen far out, and against a house of a town close in, where a ship in harbour is about 1.2. */
		farPx: 32,
		house: 2.8,
		/** Least distance on the screen between two ships. */
		apartPx: 420,
		/** Each ship is drawn again for every size, because shrinking one drawing blurs its lines. */
		tilesPx: [256, 128, 64, 32],
		thinnestPx: 1.1,
		/** Finest line, against the thinnest that a size can show, that is still drawn. */
		leastShare: 0.8,
		/** Line width against the harbour drawings, whose units are twice as large. */
		line: 0.85,
		shake: 0.4,
	},
	migration: {
		early: "#4f2114",
		late: "#b07a4e",
		label: "#43210f",
		labelHalo: "#e2d5b9",
		labelFont: "bold 52px Georgia, serif",
	},
	tradeFlow: {
		ink: "#4a2d1b",
		/** How far each good's colour fades toward the ink. */
		fade: 0.3,
		dot: "#3b2417",
		endDot: "#8a2f1c",
		dotRing: "#e2d5b9",
		lightEdge: "rgba(226, 213, 185, 0.85)",
		darkEdge: "rgba(59, 36, 23, 0.8)",
	},
	heraldry: {
		/** What black paint turns into. */
		ink: "#35241a",
		saturation: 0.62,
		/** How unevenly the paint has worn. */
		wear: 0.2,
		/** Pen hatching on the side away from the light: line spacing and width as shares of the shield's width. */
		hatchStart: 0.6,
		hatchSpacing: 0.075,
		hatchWidth: 0.022,
		hatchStrength: 0.45,
	},
} as const

export const uiTradeFlows = {
	lineMinPx: 0.6,
	lineGrowthPx: 2.2,
	headMinPx: 3,
	headGrowthPx: 4,
	headHalfWidth: 0.5,
	headOverlap: 0.7,
	dotMinPx: 1.4,
	dotGrowthPx: 3.4,
	edgePx: 0.6,
	zoomExponent: 0.4,
	maxScale: 2,
	dot: "#26323a",
	endDot: "#c2452d",
	dotRing: "#ffffff",
	lightEdge: "rgba(255, 255, 255, 0.85)",
	darkEdge: "rgba(38, 50, 58, 0.8)",
} as const

export const uiHazardBadges = {
	volcanoSeverity: ["#fde047", "#fb923c", "#f97316", "#ef4444", "#b91c1c"],
	quakeSeverity: ["#c4b5fd", "#a78bfa", "#e879f9", "#f472b6", "#db2777"],
} as const

export const uiLandformBadges = {
	coast: "#38bdf8",
	water: "#22d3ee",
	karst: "#a3a3a3",
	dry: "#fbbf24",
	mountain: "#a16207",
	icon: "#ffffff",
} as const

export const uiHolySiteBadges = {
	eminent: "#ffffff",
	minor: "#94a3b8",
} as const

export const uiChartPalette = {
	moon: ["#0ea5e9", "#8b5cf6", "#10b981"] as const,
	solar: "#f59e0b",
	total: "#1e293b",
	timingTiers: ["#0f172a", "#1e293b", "#334155"] as const,
	successFill: "rgba(22, 163, 74, 0.1)",
	successStroke: "#16a34a",
	bench: {
		current: "#4f46e5",
		baseline: "#94a3b8",
		secondary: "#f59e0b",
		annexation: "#0d9488",
		development: ["#e0e7ff", "#a5b4fc", "#6366f1", "#4338ca", "#1e1b4b"],
		techLevel: [
			"#ecfdf5",
			"#d1fae5",
			"#a7f3d0",
			"#6ee7b7",
			"#10b981",
			"#047857",
			"#064e3b",
		],
		boxStroke: "#334155",
		boxFill: "rgba(79, 70, 229, 0.18)",
		war: { winner: "#b91c1c", loser: "#fca5a5" },
		rebellion: { winner: "#7c3aed", loser: "#c4b5fd" },
		categories: [
			"#4f46e5",
			"#0ea5e9",
			"#10b981",
			"#f59e0b",
			"#ef4444",
			"#8b5cf6",
			"#14b8a6",
			"#f97316",
			"#64748b",
		] as const,
		better: "text-emerald-600",
		worse: "text-rose-600",
		targetBand: "rgba(16, 185, 129, 0.14)",
		targetBandStroke: "#10b981",
	},
	axisText: "#64748b",
	axisTextStrong: "#475569",
	gridLine: "#e2e8f0",
	gridLineTranslucent: "rgba(148, 163, 184, 0.2)",
	referenceLine: "#94a3b8",
	tooltipBg: "#ffffff",
	tone: {
		neutral: "bg-slate-500",
		warm: "bg-amber-500",
		cool: "bg-sky-500",
	},
} as const

const helpTerm = "cursor-help border-b border-dotted border-slate-300"

export const uiTokens = {
	slider: {
		panelLabel: "text-slate-500",
		panelValue: "font-mono text-slate-700",
		panelInput:
			"block h-5 w-full cursor-pointer appearance-none bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-slate-200 [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-slate-700 [&::-webkit-slider-thumb]:shadow-sm [&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-slate-200 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-slate-700",
	},
	bench: {
		page: "h-full overflow-y-auto",
		content: "mx-auto flex max-w-6xl flex-col gap-5 p-5 sm:p-6",
		header: "flex flex-wrap items-start justify-between gap-4",
		navigation: "flex flex-wrap items-center gap-3",
		navLink: "rounded-md px-2 py-1 hover:underline",
		controls: "flex flex-wrap items-end gap-3",
		field: "flex min-w-40 flex-col gap-1",
		metrics: "grid gap-3 sm:grid-cols-2 lg:grid-cols-4",
		charts: "grid gap-4 lg:grid-cols-3",
		pair: "grid gap-4 lg:grid-cols-2",
		chart: "h-56",
		panel: "min-w-0 space-y-3",
		heading: "space-y-1",
		checks: "flex flex-wrap gap-3",
		filter: "flex max-w-xs flex-col gap-1",
		sectionHeading: "flex flex-wrap items-end justify-between gap-3",
	},
	generator: {
		page: "h-full overflow-y-auto space-y-5 p-5 sm:p-8",
		header: "flex flex-wrap items-center justify-between gap-4",
		toolbar: "flex flex-wrap items-end gap-4",
		field: "flex min-w-0 flex-col gap-1",
		input:
			"w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-slate-950 focus:outline-none focus:ring-2 focus:ring-slate-400",
		grid: "grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6",
		card: "flex min-w-0 flex-col items-center gap-4",
		preview: "w-full max-w-40 h-auto",
		singleGrid: "grid grid-cols-1 gap-4 max-w-2xl mx-auto",
		largePreview: "w-full max-w-lg h-auto",
		caption: "space-y-1 text-center",
		scriptLayout: "mx-auto flex max-w-6xl flex-col gap-5",
		scriptTitle: "text-2xl font-semibold",
		scriptPanel: "space-y-5 border p-5",
		scriptAlphabet:
			"grid grid-cols-5 gap-2 border p-3 sm:grid-cols-9 lg:grid-cols-13",
		scriptGlyphCell:
			"flex flex-col items-center justify-center gap-1 overflow-hidden",
		scriptGlyph: "h-12 w-auto max-w-full text-slate-900",
		scriptPreview: "space-y-2 overflow-auto border p-2",
		scriptPreviewText: "h-9 w-auto max-w-none text-slate-900",
	},
	wiki: {
		body: "font-mono text-[9px] leading-relaxed text-slate-700",
		note: "font-mono text-[8px] leading-relaxed text-slate-400",
		page: "space-y-2 overflow-x-hidden",
		featureHeader: "border-t-2",
		jumpControl:
			"relative inline-flex w-fit items-center text-[9px] text-slate-600 underline decoration-dotted underline-offset-2 hover:text-slate-900 focus-within:outline",
		choicePanel:
			"bottom-full right-0 mb-2 w-80 max-w-[80vw] p-2 font-sans whitespace-normal",
		choiceNote: "px-1.5 pb-1.5 text-[9px] text-slate-500",
		choiceList: "max-h-60 space-y-1 overflow-y-auto",
		choice:
			"block w-full cursor-pointer rounded-md border border-transparent px-1.5 py-1 text-left hover:border-slate-300 focus-visible:border-slate-500 focus-visible:outline-none",
		choiceActive: "border-slate-300 bg-slate-100",
		choiceLabel: "block text-[10px] font-semibold text-slate-900",
		choiceText: "block text-[10px] leading-snug text-slate-600",
		headerArms: "h-10 w-auto shrink-0",
		inlineEmblem: "size-5 shrink-0",
		relatedEmblem: "size-3.5 shrink-0",
		valueIcon:
			"inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-current/10 align-middle ring-1 ring-inset ring-current/30 [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:fill-[color-mix(in_srgb,currentColor_75%,black)]",
		headerMeta:
			"flex min-w-0 flex-wrap items-baseline gap-x-2 [&_button:hover]:text-white [&_button:focus-visible]:text-white",
		headerBack: "max-w-full hover:text-white focus-visible:text-white",
		detailRows: "divide-y divide-slate-200/80 border-t border-slate-200/80",
		detailRow:
			"grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-x-2 py-0.5 [overflow-wrap:anywhere]",
		detailTerm: "text-[11px] leading-tight text-slate-600",
		detailValue: "font-mono text-[11px] leading-tight text-slate-900",
		inlineGroup:
			"grid grid-cols-[minmax(0,1fr)_minmax(0,3fr)] items-baseline gap-x-2 [overflow-wrap:anywhere]",
		helpTerm,
		helpTooltip: "block max-w-44 whitespace-normal",
		adoptedMark: "text-[12px] font-bold leading-none",
		variantMark:
			"inline-block size-1.5 rounded-full bg-indigo-600 align-middle",
		entityList:
			"flex flex-wrap gap-x-2.5 text-[11px] text-slate-700 [overflow-wrap:anywhere] [&>li]:max-w-full [&>li>button]:min-h-5",
		stats: "mt-3 grid grid-cols-2 gap-x-3 gap-y-1",
		rows: "space-y-1",
		row: "flex items-baseline justify-between gap-2",
		armyTooltip: "w-44 space-y-1.5 tabular-nums",
		armyService:
			"flex items-baseline justify-between gap-2 font-semibold text-slate-700",
		armyUnits: "pl-2.5",
	},
	weather: {
		card: "mt-2 space-y-2",
		tabs: "mt-2",
		panel: "rounded-xl border border-slate-200/80 bg-white/90 px-2 py-2",
		monthly:
			"space-y-3 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2.5",
		hourlyScroll: "overflow-x-auto",
		hourlyTrack: "min-w-max",
		hourlyRow: "flex",
		hourCell: "flex w-10 shrink-0 flex-col items-center gap-1",
		hourLabel: "font-mono text-[8px] text-slate-400",
		hourIcon: "h-4 w-4",
		hourConditions:
			"line-clamp-2 h-6 w-full px-0.5 text-center text-[7px] leading-3 text-slate-500",
		hourTemperature: "font-mono text-[9px] text-slate-800",
		sparkline: "block",
		hourBarsGeometry: { heightPx: 16, minimumVisiblePx: 2 },
		precipitationScaleMmH: 2,
		hourMetricCaption:
			"mt-1.5 px-1 font-mono text-[7px] uppercase tracking-[0.12em] text-slate-400",
		hourBarTrack: "flex w-3 items-end",
		hourBar: "w-full rounded-t-[1px] bg-current",
		hourMetricValue: "font-mono text-[8px] text-slate-500",
		sparklineGeometry: { cellPx: 40, heightPx: 34, padPx: 5 },
		hero: "flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2.5",
		heroIcon: "h-10 w-10 shrink-0",
		heroText: "min-w-0 flex-1 space-y-0.5",
		heroCondition: "text-[11px] font-semibold leading-tight text-slate-900",
		heroMeta:
			"flex flex-wrap items-center gap-1 font-mono text-[8px] text-slate-500",
		heroTemperature:
			"shrink-0 font-mono text-[20px] leading-none tracking-tight text-slate-950",
		anomaly: "rounded-full px-1.5 py-px font-mono text-[8px]",
		anomalyTone: {
			warm: "bg-amber-100 text-amber-700",
			cold: "bg-sky-100 text-sky-700",
		},
		tiles: "grid grid-cols-2 gap-1.5",
		sky: "divide-y divide-slate-100 rounded-lg border border-slate-200/80 bg-white/80",
		skyRow: "flex items-center gap-2 px-2 py-1",
		skyIcon: "h-4 w-4 shrink-0",
		eclipseIcon: {
			"lunar-eclipse": "fill-orange-400",
			"solar-eclipse": "fill-black stroke-white",
		},
		eclipseOutline: "stroke-black",
		skyName:
			"flex min-w-0 flex-1 flex-col text-[9px] font-semibold leading-tight text-slate-800",
		skyDetail: "truncate font-mono text-[8px] font-normal text-slate-500",
		skyDetailHelp: "cursor-help",
		skyItems: "flex shrink-0 items-center gap-2.5",
		skyItem:
			"inline-flex cursor-help items-center gap-0.5 font-mono text-[9px] text-slate-700",
		skyItemIcon: "h-3 w-3 text-slate-400",
		skyItemDot: "flex h-3 w-3 items-center justify-center text-slate-400",
		skyItemStacked: "items-start",
		skyItemDetail: "block text-slate-400",
		tile: "flex min-w-0 items-start gap-1.5 rounded-lg border border-slate-200/80 bg-white/80 px-2 py-1.5",
		tileWide: "col-span-2",
		tileIcon: "mt-px h-3.5 w-3.5 shrink-0 text-slate-400",
		tileText: "min-w-0 space-y-px",
		tileLabel:
			"font-mono text-[8px] uppercase tracking-[0.08em] text-slate-400",
		tileHelp: helpTerm,
		tileValue: "font-mono text-[9px] leading-snug text-slate-700",
		tone: {
			sun: "text-amber-500",
			night: "text-indigo-400",
			cloud: "text-slate-500",
			fog: "text-slate-400",
			rain: "text-sky-500",
			storm: "text-violet-500",
			snow: "text-cyan-500",
			dust: "text-orange-400",
			wind: "text-teal-500",
			sea: "text-blue-500",
		},
	},
	surface: {
		canvas: "bg-slate-100",
		panel: "bg-white/95",
		panelMuted: "bg-slate-50/90",
		panelAccent: "bg-white/90",
		overlay: "bg-slate-950/85 text-white",
		overlaySubtle: "bg-slate-950/75 text-white",
	},
	border: {
		default: "border-slate-200",
		muted: "border-slate-200/80",
		inverse: "border-white/10",
		inverseStrong: "border-white/20",
	},
	text: {
		primary: "text-slate-950",
		muted: "text-slate-500",
		subtle: "text-slate-400",
		inverse: "text-white",
		inverseMuted: "text-slate-400",
		inverseSubtle: "text-slate-500",
		sectorCapital: "text-sky-400",
		colony: "text-fuchsia-300",
		station: {
			industry: "text-orange-400",
			outpost: "text-slate-200",
			trade: "text-teal-400",
			habitat: "text-lime-400",
			independent: "text-blue-400",
			pirate: "text-red-400",
		},
		nationCapital: "text-amber-400",
	},
	radius: {
		sm: "rounded-md",
		md: "rounded-lg",
		lg: "rounded-xl",
		xl: "rounded-2xl",
		pill: "rounded-full",
	},
	shadow: {
		sm: "shadow-sm",
		md: "shadow-lg",
		lg: "shadow-2xl",
	},
	blur: {
		sm: "backdrop-blur-sm",
		md: "backdrop-blur-md",
	},
	type: {
		caption: "text-[9px]",
		label: "font-mono text-[9px] uppercase tracking-[0.12em]",
		labelWide: "font-mono text-[9px] uppercase tracking-[0.16em]",
		labelSm: "text-[8px] font-semibold uppercase tracking-[0.08em]",
		control: "text-[10px] font-semibold uppercase tracking-[0.08em]",
		controlSm: "text-[9px] font-semibold uppercase tracking-[0.08em]",
		controlTextSm: "text-[9px] font-semibold tracking-[0.08em]",
		controlWide: "text-[10px] font-semibold uppercase tracking-[0.12em]",
		controlLoose: "text-[10px] font-semibold uppercase tracking-[0.14em]",
		value: "font-mono text-[11px]",
		valueSm: "font-mono text-[10px]",
		title: "text-sm font-semibold tracking-tight",
		titleSm: "text-[11px] font-semibold leading-tight",
		hero: "text-[30px] leading-snug [font-family:var(--font-jedar)]",
		heroCompact: "text-[22px] leading-tight [font-family:var(--font-jedar)]",
	},
} as const

export type UiSurfaceTone = keyof typeof uiTokens.surface
export type UiBorderTone = keyof typeof uiTokens.border
export type UiRadius = keyof typeof uiTokens.radius
export type UiShadow = keyof typeof uiTokens.shadow
export type UiBlur = keyof typeof uiTokens.blur

export const uiCoastalWaves = {
	color: "#d5eef5",
	tiers: [
		{ width: 0.03, opacity: 0.05 },
		{ width: 0.02, opacity: 0.15 },
		{ width: 0.01, opacity: 0.3 },
	],
	renderOrder: 997,
	maskRenderOrder: 996,
	bandWidth: 0.003,
	waterStencilRef: 1,
	mapWidthScale: 2 / Math.PI,
} as const

export const uiWeatherBadges = {
	heightPx: 20,
	paddingPx: 4,
	gapPx: 4,
	swatchPx: 10,
	iconPx: 16,
	radiusPx: 4,
	spacingPx: 6,
	edgePx: 8,
	font: "bold 11px sans-serif",
	background: "rgba(2, 6, 23, 0.78)",
	border: "rgba(255, 255, 255, 0.18)",
	text: "#ffffff",
	tone: {
		sun: "#fbbf24",
		night: "#a5b4fc",
		cloud: "#cbd5e1",
		fog: "#94a3b8",
		rain: "#38bdf8",
		storm: "#a78bfa",
		snow: "#67e8f9",
		dust: "#fb923c",
		wind: "#2dd4bf",
		sea: "#60a5fa",
	},
} as const

export const uiSigils = {
	textureSize: 512,
	strokeWidth: 0.055,
	coreColor: "#ecfeff",
	glowColor: "#a5f3fc",
	glowOpacity: 0.75,
	glowBlurFraction: 0.025,
	innerGlowBlurFraction: 0.01,
	paddingFraction: 0.08,
	outlineWidthMultiplier: 2.1,
} as const

export const uiArmyMarkers = {
	fallbackColor: [128, 128, 128],
	stepDays: 10,
	playbackTickMs: 100,
	rowGapPx: 2,
	sideGapPx: 3,
	centerPx: 22,
	clashIconPx: 16,
	clashColor: "#f87171",
	lossText: "#fca5a5",
	iconPx: 12,
	rebelSwatch: "#000000",
	swatchGapPx: 2,
	maxSwatches: 3,
} as const

export const uiDisease = {
	tint: {
		plague: "#7ea59c",
		pox: "#c98380",
		flux: "#c3a264",
	},
	/** Fresh and clotted blood in the mottling, from mild to severe. */
	blood: "#b3130f",
	clot: "#7a0709",
	/** Lighter and darker patches of the tint between the blood. */
	patchiness: 0.08,
	/** How far the blood covers the map below it. */
	bloodOpacity: 0.85,
	outline: "#cf7d42",
	/** Thinnest and widest outline; it grows in between as the view zooms in. */
	outlinePx: [0.5, 1.7],
	label: "#17132e",
	labelHalo: "#eadfd2",
} as const
