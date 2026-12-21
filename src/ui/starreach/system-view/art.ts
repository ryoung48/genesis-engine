import { RNG } from "@/model/shared/random/rng"
import { uiStarreach } from "@/ui/components/tokens"
import { DIAGRAM } from "./layout"
import type {
	BeltInput,
	DiscInput,
	RingInput,
	RockInput,
	SceneInput,
} from "./types"

const style = uiStarreach.disc
const tau = 2 * Math.PI
const bare = new Set([
	"barren",
	"barren-cold",
	"frozen",
	"molten",
	"broken",
	"shattered",
	"shattered-2",
	"machine-broken",
	"gray-goo",
	"nanotech",
])

function tones(color: string) {
	return (factor: number) =>
		color.replace(/[a-f\d]{2}/gi, (channel) =>
			Math.min(255, Math.round(Number.parseInt(channel, 16) * factor))
				.toString(16)
				.padStart(2, "0"),
		)
}

function circle(ctx: CanvasRenderingContext2D) {
	ctx.beginPath()
	ctx.arc(0, 0, 1, 0, tau)
	ctx.fill()
}

function rock({ ctx, random, color }: RockInput) {
	const count = 6 + Math.floor(random() * 7)
	const shade = tones(color)
	const gradient = ctx.createRadialGradient(-1 / 3, -1 / 3, 0.25, 0, 0, 1.5)
	gradient.addColorStop(0, shade(1.2))
	gradient.addColorStop(0.5, color)
	gradient.addColorStop(1, shade(0.6))
	ctx.fillStyle = gradient
	ctx.beginPath()
	for (let i = 0; i < count; i++) {
		const a = (tau * i) / count
		const r = 0.8 + random() * 0.4
		ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
	}
	ctx.closePath()
	ctx.fill()
}

function beltField({ ctx, belt, seed }: BeltInput) {
	const { radius, type } = belt
	const random = RNG.createStringRng({
		seed: `${seed}:${radius}:${type}`,
	}).random
	const shade = tones(
		type === "icy" ? uiStarreach.planetClass["ice-asteroid"] : style.beltRock,
	)
	ctx.save()
	ctx.strokeStyle = style.beltColor
	ctx.globalAlpha = 0.15
	ctx.lineWidth = style.beltWidth
	ctx.beginPath()
	ctx.arc(0, 0, radius, 0, tau)
	ctx.stroke()
	ctx.globalAlpha = 1
	const count = Math.floor((5 * radius) / style.orbitScale)
	for (let i = 0; i < count; i++) {
		const a = random() * tau
		const d = radius + (random() - 0.5) * style.beltWidth
		const r = (0.5 + random()) * style.orbitScale
		ctx.save()
		ctx.translate(d * Math.cos(a), d * Math.sin(a))
		ctx.scale(r, r)
		rock({ ctx, random, color: shade(1 - random() * 0.3) })
		ctx.restore()
	}
	ctx.restore()
}

function rings({ ctx, front, tilt, aspect }: RingInput) {
	ctx.save()
	ctx.rotate(tilt)
	ctx.scale(1, aspect)
	for (const inner of [false, true]) {
		ctx.strokeStyle = inner ? style.innerRing : style.outerRing
		ctx.globalAlpha = inner ? (front ? 0.5 : 0.3) : front ? 0.7 : 0.4
		ctx.lineWidth = inner ? 0.18 : 0.3
		ctx.beginPath()
		ctx.arc(
			0,
			0,
			inner ? 1.26 : 1.8,
			front ? 0 : Math.PI,
			front ? Math.PI : tau,
		)
		ctx.stroke()
	}
	ctx.restore()
}

function star({ ctx, entry }: DiscInput) {
	const hole = entry.body.classId === "black-hole"
	const color = entry.plan.center
	ctx.save()
	ctx.scale(1.5, 1.5)
	const glow = ctx.createRadialGradient(0, 0, hole ? 2 / 3 : 0.1 / 1.5, 0, 0, 1)
	if (hole) {
		glow.addColorStop(0, "#ffffff33")
		glow.addColorStop(1, "#ffffff00")
	} else {
		glow.addColorStop(0, "white")
		glow.addColorStop(0.33, color)
		glow.addColorStop(0.67, color + "4d")
		glow.addColorStop(1, color + "00")
	}
	ctx.fillStyle = glow
	circle(ctx)
	ctx.restore()
	if (hole) {
		const rim = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 1)
		rim.addColorStop(0.5, "black")
		rim.addColorStop(0.9, "#333333")
		rim.addColorStop(1, "white")
		ctx.fillStyle = rim
		circle(ctx)
	}
}

function planet({ ctx, entry, light, portrait }: DiscInput) {
	const { plan, body } = entry
	const random = RNG.createStringRng({
		seed: body.name + ":" + body.body,
	}).random
	const tilt = (random() - 0.5) * Math.PI * 0.6
	const shade = tones(plan.center)
	const [x, y, z] = style.ringIconDirection
	const ring = portrait
		? {
				ctx,
				tilt: Math.atan2(-x, z),
				aspect: Math.abs(y) / Math.hypot(x, y, z),
			}
		: { ctx, tilt: light + style.ringTiltFromSun, aspect: 0.3 }
	if (plan.ring) rings({ ...ring, front: false })
	const gradient = ctx.createRadialGradient(
		Math.cos(light) / 2,
		Math.sin(light) / 2,
		0.25,
		0,
		0,
		1.5,
	)
	gradient.addColorStop(0, shade(1.2))
	gradient.addColorStop(0.5, plan.center)
	gradient.addColorStop(1, shade(0.2))
	ctx.fillStyle = gradient
	circle(ctx)
	ctx.save()
	ctx.clip()
	ctx.rotate(tilt)
	if (bare.has(body.classId)) {
		const intensity = body.classId === "molten" ? 0.5 : 0.15
		const lightRock = shade(1.2)
		const darkRock = shade(0.75)
		for (let i = 0; i < 120; i++) {
			const a = random() * tau
			const d = random() * 0.9
			ctx.globalAlpha = intensity * (1 - d * 0.5) * (0.5 + random() * 0.5)
			ctx.fillStyle = random() < 1 / 3 ? darkRock : lightRock
			ctx.beginPath()
			ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 0.03 + random() * 0.07, 0, tau)
			ctx.fill()
		}
	} else {
		const giant = plan.kind === "gas-giant"
		const count = giant ? 6 : 8
		const depth = giant ? 0.4 : 0.3
		const height = giant ? 0.35 : 0.08
		for (let i = 0; i < count; i++) {
			const y = -1 + (2 * i) / (count - 1) - depth
			ctx.globalAlpha = (giant ? 0.2 : 0.15) + (i % 2) * 0.1
			ctx.fillStyle = shade(i % 2 ? (giant ? 0.85 : 0.75) : giant ? 1.15 : 1.2)
			ctx.beginPath()
			ctx.ellipse(0, y, 1, depth, 0, Math.PI, 0, true)
			ctx.ellipse(0, y + height, 1, depth, 0, 0, Math.PI)
			ctx.closePath()
			ctx.fill()
		}
	}
	ctx.restore()
	if (plan.ring) rings({ ...ring, front: true })
}

function disc(input: DiscInput) {
	const { ctx, entry } = input
	ctx.save()
	if (entry.plan.kind === "star") star(input)
	else if (entry.plan.kind === "asteroid")
		rock({
			ctx,
			color: entry.plan.center,
			random: RNG.createRng({ seed: entry.body.body + 1 }).random,
		})
	else planet(input)
	ctx.restore()
}

function paint({
	canvas,
	diagram,
	bodies,
	active,
	range,
	size,
	pan,
}: SceneInput) {
	const ctx = canvas.getContext("2d")
	if (!ctx) return
	const ratio = window.devicePixelRatio || 1
	const width = Math.round(size.width * ratio)
	const height = Math.round(size.height * ratio)
	if (canvas.width !== width) canvas.width = width
	if (canvas.height !== height) canvas.height = height
	ctx.resetTransform()
	ctx.clearRect(0, 0, width, height)
	const scale = Math.min(width, height) / (2 * range)
	ctx.translate(width / 2, height / 2)
	ctx.scale(scale, scale)
	ctx.translate(-pan.x, -pan.y)
	ctx.lineWidth = ratio / scale
	for (const entry of diagram.placed) {
		if (entry.plan.kind === "asteroid" && entry !== active) continue
		const parent = bodies.find((item) => item.body.body === entry.parent)
		ctx.strokeStyle = entry === active ? style.selectedTrack : style.track
		ctx.beginPath()
		ctx.arc(parent?.x ?? 0, parent?.y ?? 0, entry.orbitRadius, 0, tau)
		ctx.stroke()
	}
	for (const belt of diagram.belts)
		beltField({ ctx, belt, seed: diagram.star?.body.body ?? 0 })
	for (const entry of bodies) {
		ctx.save()
		ctx.translate(entry.x, entry.y)
		ctx.scale(entry.plan.radius, entry.plan.radius)
		disc({
			ctx,
			entry,
			portrait: false,
			light: DIAGRAM.lightAngle({ entry, bodies }),
		})
		ctx.restore()
	}
}

export const SYSTEM_ART = { paint, disc }
