import type {
	Stand,
	StepParams,
	Walk,
	WalkParams,
	WalkWay,
} from "@/ui/genesis/local-terrain/scene/walk/types"

const KEYS: Record<string, WalkWay> = {
	KeyW: "ahead",
	ArrowUp: "ahead",
	KeyS: "back",
	ArrowDown: "back",
	KeyA: "left",
	ArrowLeft: "left",
	KeyD: "right",
	ArrowRight: "right",
}
const TOWARD: Record<WalkWay, { ahead: number; aside: number }> = {
	ahead: { ahead: 1, aside: 0 },
	back: { ahead: -1, aside: 0 },
	left: { ahead: 0, aside: -1 },
	right: { ahead: 0, aside: 1 },
}
// In km a second. One sets out at a run and gets faster the longer one keeps going, since the ground is 100 km wide
const SPEED = { first: 0.006, most: 0.16, doublesIn: 1.6 }
const RADIANS_PER_PIXEL = 0.0032
const STEEPEST_TILT = 1.45
const ZOOM = { most: 5, perWheel: 0.0012 }
const LONGEST_STEP = 0.1

function create({ canvas, onChange }: WalkParams): Walk {
	let at: Stand = { x: 0, z: 0, turn: 0, tilt: 0 }
	let zoom = 1
	let since = 0
	let listening: AbortController | null = null
	const held = new Set<WalkWay>()
	const fingers = new Map<number, { x: number; y: number }>()

	function hold({ way, on }: { way: WalkWay; on: boolean }) {
		if (on) held.add(way)
		else held.delete(way)
		if (!held.size) since = 0
		onChange()
	}

	function zoomBy(factor: number) {
		zoom = Math.max(1, Math.min(ZOOM.most, zoom * factor))
		onChange()
	}

	const spread = () => {
		const [a, b] = [...fingers.values()]
		return Math.hypot(a.x - b.x, a.y - b.y)
	}

	function drag(event: PointerEvent) {
		const before = fingers.get(event.pointerId)
		if (!before) return
		const wide = fingers.size === 2 ? spread() : 0
		const next = { x: event.clientX, y: event.clientY }
		fingers.set(event.pointerId, next)
		if (fingers.size === 2) {
			zoomBy(spread() / Math.max(1, wide))
			return
		}
		const scale = RADIANS_PER_PIXEL / zoom
		at.turn += (next.x - before.x) * scale
		at.tilt = Math.max(
			-STEEPEST_TILT,
			Math.min(STEEPEST_TILT, at.tilt + (next.y - before.y) * scale),
		)
		onChange()
	}

	function start(from: Stand) {
		stop()
		at = { ...from }
		zoom = 1
		listening = new AbortController()
		const { signal } = listening
		canvas.addEventListener(
			"pointerdown",
			(event) => {
				canvas.setPointerCapture(event.pointerId)
				fingers.set(event.pointerId, { x: event.clientX, y: event.clientY })
			},
			{ signal },
		)
		canvas.addEventListener("pointermove", drag, { signal })
		for (const end of ["pointerup", "pointercancel"] as const)
			canvas.addEventListener(end, (event) => fingers.delete(event.pointerId), {
				signal,
			})
		canvas.addEventListener(
			"wheel",
			(event) => {
				event.preventDefault()
				zoomBy(Math.exp(-event.deltaY * ZOOM.perWheel))
			},
			{ signal, passive: false },
		)
		window.addEventListener(
			"keydown",
			(event) => {
				const way = KEYS[event.code]
				if (!way || event.ctrlKey || event.metaKey || event.altKey) return
				event.preventDefault()
				if (!event.repeat) hold({ way, on: true })
			},
			{ signal },
		)
		window.addEventListener(
			"keyup",
			(event) => {
				const way = KEYS[event.code]
				if (way) hold({ way, on: false })
			},
			{ signal },
		)
		window.addEventListener(
			"blur",
			() => {
				held.clear()
				since = 0
			},
			{ signal },
		)
	}

	function stop() {
		listening?.abort()
		listening = null
		held.clear()
		fingers.clear()
		since = 0
	}

	function step({ seconds, reach }: StepParams) {
		const time = Math.min(LONGEST_STEP, seconds)
		let ahead = 0
		let aside = 0
		for (const way of held) {
			ahead += TOWARD[way].ahead
			aside += TOWARD[way].aside
		}
		if (ahead || aside) {
			since += time
			const speed =
				Math.min(SPEED.most, SPEED.first * 2 ** (since / SPEED.doublesIn)) /
				Math.hypot(ahead, aside)
			const [sin, cos] = [Math.sin(at.turn), Math.cos(at.turn)]
			const within = (value: number) => Math.max(-reach, Math.min(reach, value))
			at.x = within(at.x + (aside * cos - ahead * sin) * speed * time)
			at.z = within(at.z + (-aside * sin - ahead * cos) * speed * time)
		}
		return { ...at, walking: held.size > 0 }
	}

	function move({ x, z }: { x: number; z: number }) {
		at.x = x
		at.z = z
	}

	return { start, stop, move, hold, step, zoom: () => zoom, dispose: stop }
}

export const WALK = { create }
