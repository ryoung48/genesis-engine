import { EPISODIC_CONFIG } from "@/model/geography/episodic-lid/episodic-config"
import { MARGINS } from "@/model/geography/episodic-lid/margins"
import type {
	CrossSection,
	CrossSectionParams,
	MarginVent,
	PlaceMarginVentsParams,
	Raised,
	RaiseRangesParams,
} from "@/model/geography/episodic-lid/ranges/types"
import { SHORES } from "@/model/geography/episodic-lid/shores"
import { DISCS } from "@/model/geography/lid/discs"
import { TRACKS } from "@/model/geography/squishy-lid/tracks"
import { MATH } from "@/model/shared/math/core"
import { RNG } from "@/model/shared/random/rng"

const G = EPISODIC_CONFIG.range
const C = EPISODIC_CONFIG.coast
const VENT_SALT = 0x7e21
const LEAST_KM = 0.02

function crossSection({
	margin,
	alongKm,
	grain,
}: CrossSectionParams): CrossSection | null {
	const { shore, lane } = margin
	if (!shore) return null
	const fill = SHORES.fillKm({ margin, shore, alongKm, grain })
	if (fill <= 0) return null
	const wave = (lanes: number) =>
		grain({
			alongKm,
			acrossKm: 0,
			longKm: G.crestWaveKm,
			wideKm: 1,
			lane: lane + lanes,
		})
	const main = {
		from: shore.fromKm + (shore.strip < 0 ? shore.stripKm : 0),
		to: shore.toKm - (shore.strip > 0 ? shore.stripKm : 0),
	}
	const share = MATH.clamp01((alongKm - main.from) / (main.to - main.from))
	const bulge = MATH.clamp01(
		Math.sin(Math.PI * share) ** 0.5 * (0.95 + 0.7 * wave(0.71)),
	)
	const strip = MATH.clamp01((C.fillKm - fill) / (C.fillKm - C.stripKm))
	const stand =
		MATH.within({ range: G.standOf, at: strip }) *
		MATH.clamp01(
			0.12 +
				Math.min(alongKm - shore.fromKm, shore.toKm - alongKm) /
					MATH.within({ range: G.endKm, at: strip }),
		)
	const wideKm = Math.min(
		MATH.within({ range: G.wideKm, at: bulge }),
		fill < C.fillKm ? G.stripShare * fill : Infinity,
	)
	const crestAtKm = Math.min(G.crestKm, 0.42 * fill)
	return {
		stand,
		crestAtKm,
		crestHalfKm: Math.min(
			MATH.within({ range: G.crestHalfKm, at: 0.5 + 0.8 * wave(0.43) }),
			0.24 * fill,
		),
		crestKm: MATH.within({
			range: G.crestPeakKm,
			at: MATH.clamp01(0.25 + 0.4 * bulge + 1.1 * wave(0.27)),
		}),
		plateauKm: MATH.within({
			range: G.plateauKm,
			at: MATH.clamp01(0.5 + wave(0.87)),
		}),
		wideKm,
		innerAtKm: G.innerAt * wideKm,
		innerKm:
			G.innerPeakKm *
			MATH.clamp01(0.3 + 2 * wave(0.57)) *
			MATH.ramp({ range: [600, 900], x: wideKm }),
		fine: Math.min(1, fill / 700),
	}
}

function raise({
	mesh,
	seed,
	margins,
	inlandKm,
	rough,
}: RaiseRangesParams): Raised {
	const grain = SHORES.grainOf(seed)
	const n = mesh.numRegions
	const liftKm = new Float32Array(n)
	const ofMargin = new Int8Array(n).fill(-1)
	margins.forEach((margin, id) => {
		const { alongKm, acrossKm, lane, track } = margin
		const sections = track.points.map((_, i) =>
			crossSection({ margin, alongKm: i * TRACKS.stepKm, grain }),
		)
		for (let r = 0; r < n; r++) {
			if (acrossKm[r] === Infinity || inlandKm[r] <= 0) continue
			const along = alongKm[r]
			const across = acrossKm[r]
			const gate = 1 - Math.exp(-inlandKm[r] / 70)
			const { peakKm } = SHORES.islandAt({
				margin,
				alongKm: along,
				acrossKm: across,
				grain,
			})
			let lift = peakKm
			const section =
				sections[
					MATH.clamp({
						value: Math.round(along / TRACKS.stepKm),
						lo: 0,
						hi: sections.length - 1,
					})
				]
			const inKm = across - SHORES.coastKm({ margin, alongKm: along, grain })
			if (section && inKm > 0) {
				const { fine } = section
				const streak = grain({
					alongKm: along,
					acrossKm: across,
					longKm: G.streakLongKm,
					wideKm: G.streakWideKm * fine,
					lane: lane + 0.33,
				})
				const strayed = inKm + G.raggedKm * fine * streak
				const front = MATH.ramp({
					range: [G.frontKm[0] * fine, G.frontKm[1] * fine],
					x: inKm,
				})
				const flat =
					section.plateauKm *
					front *
					(1 -
						MATH.smoothstep({
							edge0: section.wideKm - G.edgeKm * fine,
							edge1: section.wideKm + G.edgeKm * fine,
							x: strayed,
						}))
				const crest =
					section.crestKm *
					DISCS.bump({
						t: inKm + 0.35 * (strayed - inKm),
						at: section.crestAtKm,
						width: section.crestHalfKm,
					})
				const inner =
					section.innerKm *
					DISCS.bump({
						t: strayed,
						at: section.innerAtKm,
						width: G.innerHalfKm,
					})
				const body = Math.max(flat, crest) + inner
				lift = Math.max(
					lift,
					section.stand *
						(body +
							rough *
								G.streakKm *
								streak *
								MATH.ramp({ range: [0.15, 0.9], x: body })),
				)
			}
			lift *= gate
			if (lift <= Math.max(LEAST_KM, liftKm[r])) continue
			liftKm[r] = lift
			ofMargin[r] = id
		}
	})
	return { liftKm, ofMargin }
}

function vents({ seed, margins }: PlaceMarginVentsParams): MarginVent[] {
	const rng = RNG.makeRng((seed ^ VENT_SALT) >>> 0)
	const grain = SHORES.grainOf(seed)
	const spacing = () => MATH.within({ range: G.ventSpacingKm, at: rng() })
	return margins.flatMap((margin) => {
		const { track, shore, islands } = margin
		const out: MarginVent[] = islands
			.filter(({ vent }) => vent)
			.map(({ alongKm, acrossKm }) => {
				const walker = TRACKS.at({ track, km: alongKm })
				return {
					at: MARGINS.beside({ walker, km: acrossKm }),
					strike: walker.along,
					kind: "arc",
				}
			})
		if (!shore) return out
		for (
			let km = shore.fromKm + 0.5 * spacing();
			km < shore.toKm - 200;
			km += spacing()
		) {
			const section = crossSection({ margin, alongKm: km, grain })
			if (!section || section.stand < 0.2) continue
			const walker = TRACKS.at({ track, km })
			const coast = SHORES.coastKm({ margin, alongKm: km, grain })
			const add = (inKm: number) =>
				out.push({
					at: MARGINS.beside({ walker, km: coast + inKm }),
					strike: walker.along,
					kind: "andean",
				})
			add(section.crestAtKm)
			if (section.innerKm > 0.4 && rng() < G.innerVentShare)
				add(section.innerAtKm)
		}
		return out
	})
}

export const MARGIN_RANGES = { raise, vents }
