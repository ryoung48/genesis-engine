import { GENDER_SYSTEM } from "@/model/history/sim/gender-system"
import { TEXT } from "@/model/shared/text"
import { LANGUAGE } from "@/model/society/language/languages"
import type { Language } from "@/model/society/language/languages/types"
import type {
	BuildLeaderSlotParams,
	BuildNamedGroupSlotParams,
	BuildNationSlotParams,
	DynastyNameParams,
	GetAreaLanguageParams,
	GetCultureLanguageParams,
	GetHeritageLanguageParams,
	GetLanguageParams,
	GetLeaderEntryParams,
	GetReligionLanguageParams,
	LocationNameParams,
	RulerName,
	RulerNameParams,
	SpawnSeededLanguageParams,
} from "@/model/society/language/names/types"
import type { CultureGenderSystem } from "@/model/society/types"
import type { SerializedGenesisWorld } from "@/model/worker-protocol/types"

export interface LanguageNameLeaderEntry {
	time: number
	nameSeed?: number
	name?: string
}

export interface LanguageNameProvince {
	culture: number
	leaders?: LanguageNameLeaderEntry[]
}

export interface LanguageNameCulture {
	language: Language | null
	languageSeed?: number
	nameSeed?: number
	heritage?: number
	// [JUSTIFICATION] Earth imports and worlds without contact dates have no language areas.
	area?: number
	genderSystem?: CultureGenderSystem
	traditions?: readonly string[]
}

export interface LanguageNameHeritage {
	language: Language | null
	languageSeed?: number
	nameSeed?: number
}

export interface LanguageNameArea {
	language: Language | null
	languageSeed: number | undefined
	heritage: number
}

export interface LanguageNameReligion {
	culture: number
	language: Language | null
	languageSeed: number | undefined
	nameSeed: number | undefined
}

export interface LanguageNameNation {
	id: number
	capital: number
	culture: number
	nameSeed?: number
	name?: string
}

export interface LanguageNameLandmark {
	culture: number
	nameSeed?: number
	name?: string
}

export interface LanguageNameRiver {
	province: number
	nameSeed?: number
	name?: string
}

export interface LanguageNameDynasty {
	name: string
}

export interface LanguageNameOrganization {
	id: string
	culture: number
	nameSeed?: number
	name?: string
	/** Picks the name suffix ("Empire" vs "League"/"Confederation") --
	 * see cachedOrganizationName. */
	kind?: "imperialPatchwork" | "tradeLeague"
}

export interface LanguageNameContext {
	provinces: readonly LanguageNameProvince[]
	cultures: readonly LanguageNameCulture[]
	heritages?: readonly LanguageNameHeritage[]
	// [JUSTIFICATION] Earth imports and worlds without contact dates have no language areas.
	languageAreas?: readonly LanguageNameArea[]
	religions: readonly LanguageNameReligion[]
	landmarks?: readonly LanguageNameLandmark[]
	rivers?: readonly LanguageNameRiver[]
	nations?: readonly LanguageNameNation[]
	dynasties?: readonly LanguageNameDynasty[]
	organizations?: readonly LanguageNameOrganization[]
}

export interface LanguageNames {
	province(provinceIdx: number): string
	location(params: LocationNameParams): string
	nation(capitalIdx: number): string
	culture(cultureIdx: number): string
	heritage(heritageIdx: number): string
	religion(religionIdx: number): string
	landmark(landmarkIdx: number): string
	river(provinceIdx: number): string
	mountain(provinceIdx: number): string
	leader(provinceIdx: number, time: number): string
	ruler(params: RulerNameParams): RulerName
	dynasty(params: DynastyNameParams): string
	/** e.g. an Imperial Patchwork's "[Word] Empire" or a Trade League's
	 * "[Word] League"/"[Word] Confederation" -- named off the lead member's
	 * culture language. */
	organization(orgId: string): string
	clear(): void
}

function getLanguage({
	context,
	provinceIdx,
}: GetLanguageParams): Language | null {
	const province = context.provinces[provinceIdx]
	if (!province || province.culture < 0) return null
	return getCultureLanguage({ context, cultureIdx: province.culture })
}

function spawnSeededLanguage({
	seed,
	namespace,
}: SpawnSeededLanguageParams): Language {
	return LANGUAGE.spawn(`${namespace}:${seed}`)
}

function getHeritageLanguage({
	context,
	heritageIdx,
}: GetHeritageLanguageParams): Language | null {
	const heritage = context.heritages?.[heritageIdx]
	if (!heritage) return null
	if (heritage.language) return heritage.language
	if (heritage.languageSeed == null) return null
	heritage.language = spawnSeededLanguage({
		seed: heritage.languageSeed,
		namespace: "heritage",
	})
	return heritage.language
}

function getAreaLanguage({
	context,
	areaIdx,
}: GetAreaLanguageParams): Language | null {
	const area = context.languageAreas?.[areaIdx]
	if (!area || area.languageSeed == null) return null
	if (area.language) return area.language
	const heritageLanguage = getHeritageLanguage({
		context,
		heritageIdx: area.heritage,
	})
	if (!heritageLanguage) return null
	area.language = LANGUAGE.dialect(heritageLanguage, area.languageSeed)
	return area.language
}

function getCultureLanguage({
	context,
	cultureIdx,
}: GetCultureLanguageParams): Language | null {
	const culture = context.cultures[cultureIdx]
	if (!culture) return null
	if (culture.language) return culture.language

	const seed = culture.languageSeed
	if (seed == null) return null

	const heritageIdx = culture.heritage ?? -1
	const areaIdx = culture.area ?? -1
	const parentLanguage =
		heritageIdx < 0
			? null
			: areaIdx >= 0
				? getAreaLanguage({ context, areaIdx })
				: getHeritageLanguage({ context, heritageIdx })
	culture.language = parentLanguage
		? LANGUAGE.dialect(parentLanguage, seed)
		: spawnSeededLanguage({ seed, namespace: "culture" })
	return culture.language
}

function getReligionLanguage({
	context,
	religionIdx,
}: GetReligionLanguageParams): Language | null {
	const religion = context.religions[religionIdx]
	if (!religion) return null
	if (religion.language) return religion.language
	if (religion.languageSeed == null) return null
	const cultureLanguage =
		religion.culture >= 0
			? getCultureLanguage({ context, cultureIdx: religion.culture })
			: null
	religion.language = cultureLanguage
		? LANGUAGE.dialect(cultureLanguage, religion.languageSeed)
		: spawnSeededLanguage({
				seed: religion.languageSeed,
				namespace: "religion",
			})
	return religion.language
}

function getLeaderEntry({
	province,
	time,
}: GetLeaderEntryParams): LanguageNameLeaderEntry | undefined {
	if (!province?.leaders?.length) return undefined
	for (let i = province.leaders.length - 1; i >= 0; i--) {
		if (province.leaders[i].time <= time) return province.leaders[i]
	}
	return undefined
}

function buildNationSlot({
	nation,
	capitalIdx,
}: BuildNationSlotParams): string {
	if (!nation) return `nation:${capitalIdx}`
	return `nation:${nation.id}:${nation.nameSeed ?? nation.id}`
}

function buildNamedGroupSlot({
	namespace,
	index,
	nameSeed,
}: BuildNamedGroupSlotParams): string {
	return `${namespace}:${index}:${nameSeed ?? index}`
}

function buildLeaderSlot({
	provinceIdx,
	entry,
}: BuildLeaderSlotParams): string {
	return entry.nameSeed == null
		? `leader:${provinceIdx}:${entry.time}`
		: buildNamedGroupSlot({
				namespace: "leader",
				index: provinceIdx,
				nameSeed: entry.nameSeed,
			})
}

function getCultureGenderSystem(
	culture: LanguageNameCulture | undefined,
): CultureGenderSystem {
	if (culture?.genderSystem != null) return culture.genderSystem
	return culture?.traditions?.includes("matriarchal_society")
		? GENDER_SYSTEM.cultureGenderSystem.MATRIARCHAL
		: GENDER_SYSTEM.cultureGenderSystem.PATRIARCHAL
}

function createNames(context: LanguageNameContext): LanguageNames {
	const provinceNames = new Map<number, string>()
	const locationNames = new Map<number, string>()
	const nationNames = new Map<number, string>()
	const cultureNames = new Map<number, string>()
	const heritageNames = new Map<number, string>()
	const religionNames = new Map<number, string>()
	const landmarkNames = new Map<number, string>()
	const riverNames = new Map<number, string>()
	const mountainNames = new Map<number, string>()
	const organizationNames = new Map<string, string>()
	const dynastyNames = new Map<number, string>()
	const organizationById = new Map(
		context.organizations?.map((org) => [org.id, org]) ?? [],
	)
	const nationById = new Map(
		context.nations?.map((nation) => [nation.id, nation]) ?? [],
	)

	function cachedName(
		cache: Map<number, string>,
		index: number,
		key: string,
		namespace: string,
		fallback: string,
	): string {
		const cached = cache.get(index)
		if (cached) return cached

		const lang = getLanguage({ context, provinceIdx: index })
		if (!lang) return fallback

		const name = TEXT.titleCase(
			LANGUAGE.word.simple({
				lang,
				key,
				namespace,
				slot: `${namespace}:${index}`,
			}).word,
		)
		cache.set(index, name)
		return name
	}

	// A dynasty has no home province of its own, so the first province that
	// asks (the ruler's, when the record is built) fixes the culture whose
	// language names it, and the name is cached from then on.
	function cachedDynastyName({
		dynastyIdx,
		province,
	}: DynastyNameParams): string {
		const explicit = context.dynasties?.[dynastyIdx]
		if (explicit) return explicit.name
		const cached = dynastyNames.get(dynastyIdx)
		if (cached) return cached
		const lang =
			province >= 0 ? getLanguage({ context, provinceIdx: province }) : null
		if (!lang) return `Dynasty #${dynastyIdx}`
		const name = TEXT.titleCase(
			LANGUAGE.word.simple({
				lang,
				key: "male",
				namespace: "dynasty",
				slot: `dynasty:${dynastyIdx}`,
			}).word,
		)
		dynastyNames.set(dynastyIdx, name)
		return name
	}

	function cachedScopedName(params: {
		cache: Map<number, string>
		index: number
		key: string
		namespace: string
		slot: string
		lang: Language | null
		fallback: string
		onNamed?: (name: string) => void
	}): string {
		const { cache, index, key, namespace, slot, lang, fallback, onNamed } =
			params
		const cached = cache.get(index)
		if (cached) return cached
		if (!lang) return fallback
		const name = TEXT.titleCase(
			LANGUAGE.word.simple({
				lang,
				key,
				namespace,
				slot,
			}).word,
		)
		cache.set(index, name)
		onNamed?.(name)
		return name
	}

	function cachedNationName(capitalIdx: number): string {
		const nation = nationById.get(capitalIdx)
		const lang =
			nation && nation.culture >= 0
				? getCultureLanguage({ context, cultureIdx: nation.culture })
				: (getLanguage({ context, provinceIdx: capitalIdx }) ??
					(capitalIdx >= 0
						? spawnSeededLanguage({ seed: capitalIdx, namespace: "nation" })
						: null))
		return cachedScopedName({
			cache: nationNames,
			index: capitalIdx,
			key: "region",
			namespace: "nation",
			slot: buildNationSlot({ nation, capitalIdx }),
			lang,
			fallback: `#${capitalIdx}`,
			onNamed: (name) => {
				if (nation) nation.name = name
			},
		})
	}

	function cachedCultureName(cultureIdx: number): string {
		const culture = context.cultures[cultureIdx]
		return cachedScopedName({
			cache: cultureNames,
			index: cultureIdx,
			key: "culture",
			namespace: "culture",
			slot: buildNamedGroupSlot({
				namespace: "culture",
				index: cultureIdx,
				nameSeed: culture?.nameSeed,
			}),
			lang: getCultureLanguage({ context, cultureIdx }),
			fallback: `Culture #${cultureIdx}`,
		})
	}

	function cachedHeritageName(heritageIdx: number): string {
		const heritage = context.heritages?.[heritageIdx]
		return cachedScopedName({
			cache: heritageNames,
			index: heritageIdx,
			key: "culture",
			namespace: "heritage",
			slot: buildNamedGroupSlot({
				namespace: "heritage",
				index: heritageIdx,
				nameSeed: heritage?.nameSeed,
			}),
			lang: getHeritageLanguage({ context, heritageIdx }),
			fallback: `Heritage #${heritageIdx}`,
		})
	}

	function cachedReligionName(religionIdx: number): string {
		const religion = context.religions[religionIdx]
		return cachedScopedName({
			cache: religionNames,
			index: religionIdx,
			key: "culture",
			namespace: "religion",
			slot: buildNamedGroupSlot({
				namespace: "religion",
				index: religionIdx,
				nameSeed: religion?.nameSeed,
			}),
			lang: getReligionLanguage({ context, religionIdx }),
			fallback: `Religion #${religionIdx}`,
		})
	}

	function cachedOrganizationName(orgId: string): string {
		const cached = organizationNames.get(orgId)
		if (cached) return cached
		const org = organizationById.get(orgId)
		if (org?.name) {
			organizationNames.set(orgId, org.name)
			return org.name
		}
		const lang =
			org && org.culture >= 0
				? getCultureLanguage({ context, cultureIdx: org.culture })
				: null
		if (!lang) return orgId
		const word = TEXT.titleCase(
			LANGUAGE.word.simple({
				lang,
				key: "region",
				namespace: "organization",
				slot: `organization:${orgId}:${org?.nameSeed ?? orgId}`,
			}).word,
		)
		// Trade League alternates League/Confederation (deterministic on the
		// name seed, not a fresh random draw) since neither reads as wrong for
		// a Hansa-style city alliance; Imperial Patchwork is always "Empire".
		const suffix =
			org?.kind === "tradeLeague"
				? (org.nameSeed ?? 0) % 2 === 0
					? "League"
					: "Confederation"
				: "Empire"
		const name = `${word} ${suffix}`
		organizationNames.set(orgId, name)
		if (org) org.name = name
		return name
	}

	function cachedLandmarkName(landmarkIdx: number): string {
		const landmark = context.landmarks?.[landmarkIdx]
		if (landmark?.name) {
			landmarkNames.set(landmarkIdx, landmark.name)
			return landmark.name
		}
		const cultureIdx = landmark?.culture ?? -1
		return cachedScopedName({
			cache: landmarkNames,
			index: landmarkIdx,
			key: "region",
			namespace: "landmark",
			slot: buildNamedGroupSlot({
				namespace: "landmark",
				index: landmarkIdx,
				nameSeed: landmark?.nameSeed,
			}),
			lang:
				cultureIdx >= 0 ? getCultureLanguage({ context, cultureIdx }) : null,
			fallback: `#${landmarkIdx}`,
			onNamed: (name) => {
				if (landmark) landmark.name = name
			},
		})
	}

	return {
		province: (provinceIdx: number) =>
			cachedName(
				provinceNames,
				provinceIdx,
				"settlement",
				"province",
				`#${provinceIdx}`,
			),
		location: ({ location, province }: LocationNameParams) =>
			cachedScopedName({
				cache: locationNames,
				index: location,
				key: "settlement",
				namespace: "location",
				slot: `location:${location}`,
				lang: getLanguage({ context, provinceIdx: province }),
				fallback: `#${location}`,
			}),
		nation: cachedNationName,
		culture: cachedCultureName,
		heritage: cachedHeritageName,
		religion: cachedReligionName,
		landmark: cachedLandmarkName,
		river: (riverIdx: number) => {
			const river = context.rivers?.[riverIdx]
			if (river?.name) {
				riverNames.set(riverIdx, river.name)
				return river.name
			}
			if (!context.rivers) {
				return cachedName(
					riverNames,
					riverIdx,
					"river",
					"river",
					`River #${riverIdx}`,
				)
			}
			const provinceIdx = river?.province ?? -1
			return cachedScopedName({
				cache: riverNames,
				index: riverIdx,
				key: "river",
				namespace: "river",
				slot: buildNamedGroupSlot({
					namespace: "river",
					index: riverIdx,
					nameSeed: river?.nameSeed,
				}),
				lang: provinceIdx >= 0 ? getLanguage({ context, provinceIdx }) : null,
				fallback: "Unknown",
				onNamed: (name) => {
					if (river) river.name = name
				},
			})
		},
		mountain: (provinceIdx: number) =>
			cachedName(
				mountainNames,
				provinceIdx,
				"mountain",
				"mountain",
				`Mount #${provinceIdx}`,
			),
		leader: (provinceIdx: number, time: number) => {
			const province = context.provinces[provinceIdx]
			if (!province || province.culture < 0) return `Leader #${provinceIdx}`

			const leaderEntry = getLeaderEntry({ province, time })
			if (!leaderEntry) return `Leader #${provinceIdx}`
			if (leaderEntry.name) return leaderEntry.name

			const culture = context.cultures[province.culture]
			const lang = culture
				? getCultureLanguage({ context, cultureIdx: province.culture })
				: null
			if (!lang) return `Leader #${provinceIdx}`

			const key =
				GENDER_SYSTEM.resolveLeaderGender({
					system: getCultureGenderSystem(culture),
					seed: leaderEntry.nameSeed ?? leaderEntry.time ?? provinceIdx,
				}) === "female"
					? "female"
					: "male"
			const name = TEXT.titleCase(
				LANGUAGE.word.simple({
					lang,
					key,
					namespace: "leader",
					slot: buildLeaderSlot({ provinceIdx, entry: leaderEntry }),
				}).word,
			)
			leaderEntry.name = name
			return name
		},
		ruler: ({ province, nameSeed }: RulerNameParams): RulerName => {
			const culture =
				context.cultures[context.provinces[province]?.culture ?? -1]
			const female =
				GENDER_SYSTEM.resolveLeaderGender({
					system: getCultureGenderSystem(culture),
					seed: nameSeed,
				}) === "female"
			const lang = culture
				? getCultureLanguage({
						context,
						cultureIdx: context.provinces[province].culture,
					})
				: null
			if (!lang) return { name: `Ruler #${nameSeed}`, female }
			const name = TEXT.titleCase(
				LANGUAGE.word.simple({
					lang,
					key: female ? "female" : "male",
					namespace: "leader",
					slot: `leader:${province}:${nameSeed}`,
				}).word,
			)
			return { name, female }
		},
		dynasty: cachedDynastyName,
		organization: cachedOrganizationName,
		clear: () => {
			provinceNames.clear()
			locationNames.clear()
			nationNames.clear()
			cultureNames.clear()
			heritageNames.clear()
			religionNames.clear()
			landmarkNames.clear()
			riverNames.clear()
			mountainNames.clear()
			organizationNames.clear()
			dynastyNames.clear()
		},
	}
}

function createWorldNames(
	world: Partial<
		Pick<
			SerializedGenesisWorld,
			| "provinces"
			| "cultures"
			| "heritages"
			| "languages"
			| "religions"
			| "landmarks"
			| "nations"
			| "rivers"
		>
	>,
): LanguageNames {
	const provinceCount = world.provinces?.count ?? 0
	const cultureCount = world.cultures?.count ?? 0
	const heritageCount = world.heritages?.count ?? 0
	const religionCount = world.religions?.count ?? 0
	const cultures: LanguageNameCulture[] = Array.from(
		{ length: cultureCount },
		(_, cultureIdx): LanguageNameCulture => ({
			language: null,
			languageSeed: world.cultures?.languageSeeds?.[cultureIdx],
			nameSeed: world.cultures?.nameSeeds?.[cultureIdx],
			heritage: world.heritages?.assignment[cultureIdx] ?? -1,
			area: world.languages?.assignment[cultureIdx] ?? -1,
			genderSystem:
				world.cultures?.genderSystems &&
				cultureIdx < world.cultures.genderSystems.length
					? GENDER_SYSTEM.normalizeCultureGenderSystem(
							world.cultures.genderSystems[cultureIdx],
						)
					: undefined,
		}),
	)
	const heritages: LanguageNameHeritage[] = Array.from(
		{ length: heritageCount },
		(_, heritageIdx): LanguageNameHeritage => ({
			language: null,
			languageSeed: world.heritages?.languageSeeds?.[heritageIdx],
			nameSeed: world.heritages?.nameSeeds?.[heritageIdx],
		}),
	)
	const languageAreas: LanguageNameArea[] = Array.from(
		{ length: world.languages?.count ?? 0 },
		(_, areaIdx): LanguageNameArea => ({
			language: null,
			languageSeed: world.languages?.languageSeeds?.[areaIdx],
			heritage:
				world.heritages?.assignment[world.languages?.seeds[areaIdx] ?? -1] ??
				-1,
		}),
	)
	const religions: LanguageNameReligion[] = Array.from(
		{ length: religionCount },
		(_, religionIdx): LanguageNameReligion => ({
			culture:
				world.cultures?.assignment[world.religions?.seeds[religionIdx] ?? -1] ??
				-1,
			language: null,
			languageSeed: world.religions?.languageSeeds?.[religionIdx],
			nameSeed: world.religions?.nameSeeds?.[religionIdx],
		}),
	)
	const landmarks: LanguageNameLandmark[] = Array.from(
		{ length: world.landmarks?.count ?? 0 },
		(_, landmarkIdx): LanguageNameLandmark => ({
			culture: world.landmarks?.dominantCulture?.[landmarkIdx] ?? -1,
			nameSeed: world.landmarks?.nameSeeds?.[landmarkIdx],
			name: world.landmarks?.realNames?.[landmarkIdx] ?? undefined,
		}),
	)
	const riverProvinceById = new Map<number, number>()
	if (world.rivers?.riverId && world.provinces?.regionProvince) {
		const riverIdArr = world.rivers.riverId
		const regionProvince = world.provinces.regionProvince
		for (let regionIdx = 0; regionIdx < riverIdArr.length; regionIdx++) {
			const riverId = riverIdArr[regionIdx] ?? -1
			if (riverId < 0) continue
			// Stop only once we've found a province with a usable culture
			const existing = riverProvinceById.get(riverId)
			if (existing !== undefined) {
				const existingCulture = world.cultures?.assignment?.[existing] ?? -1
				if (existingCulture >= 0) continue
			}
			const provinceIdx = regionProvince[regionIdx] ?? -1
			if (provinceIdx >= 0) riverProvinceById.set(riverId, provinceIdx)
		}
	}
	const riverCount =
		world.rivers?.riverId && world.rivers.riverId.length > 0
			? world.rivers.riverId.reduce(
					(max, riverId) => (riverId > max ? riverId : max),
					-1,
				) + 1
			: 0
	const rivers: LanguageNameRiver[] = Array.from(
		{ length: riverCount },
		(_, riverIdx): LanguageNameRiver => ({
			province: riverProvinceById.get(riverIdx) ?? -1,
			name: world.rivers?.riverNames?.[riverIdx] ?? undefined,
		}),
	)
	const provinces = Array.from({ length: provinceCount }, (_, provinceIdx) => ({
		culture: world.cultures?.assignment[provinceIdx] ?? -1,
	}))
	const nations: LanguageNameNation[] = Array.from(
		{ length: world.nations?.seeds.length ?? 0 },
		(_, nationIdx): LanguageNameNation => {
			const capital = world.nations?.seeds[nationIdx] ?? -1
			return {
				id: capital,
				capital,
				culture:
					capital >= 0 ? (world.cultures?.assignment[capital] ?? -1) : -1,
				nameSeed: world.nations?.nameSeeds?.[nationIdx],
			}
		},
	)
	const organizations: LanguageNameOrganization[] = (
		world.nations?.organizations ?? []
	).map((org) => ({
		id: org.id,
		culture: org.cultureIdx,
		nameSeed: org.nameSeed,
		kind: org.kind,
	}))
	return createNames({
		provinces,
		cultures,
		heritages,
		languageAreas,
		religions,
		landmarks,
		rivers,
		nations,
		organizations,
	})
}

export const NAMES = {
	createNames,
	createWorldNames,
}
