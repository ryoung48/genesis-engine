/// <reference lib="webworker" />

import { ACTOR_ROSTER } from "@/model/starreach/actors/roster"
import { NAMES } from "@/model/starreach/names"
import { STARREACH_GENERATION } from "@/model/starreach/generation"
import { KEYFRAMES } from "@/model/starreach/history/keyframes"
import type { KeyframeStore } from "@/model/starreach/history/keyframes/types"
import { HISTORY_MONTHLY } from "@/model/starreach/history/monthly"
import type { MonthlyStore } from "@/model/starreach/history/monthly/types"
import { STATE } from "@/model/starreach/state"
import type { GameState } from "@/model/starreach/state/types"
import { TICK } from "@/model/starreach/tick"
import { REGISTRY } from "@/model/starreach/tick/registry"
import { WORKER_MESSAGES } from "@/model/starreach/worker-protocol/messages"
import type { MapMode } from "@/model/starreach/views/types"
import type {
	SpeedIndex,
	MapSnapshot,
	StarreachRequest,
	StarreachResponse,
	ViewTarget,
} from "@/model/starreach/worker-protocol/types"

declare const self: DedicatedWorkerGlobalScope

const LOOP_INTERVAL_MS = 50
const MAX_DAYS_PER_LOOP = 30
const LOOP_BUDGET_MS = 40
const JUMP_DAYS_PER_LOOP = 120

let game: GameState | null = null
let speedIndex: SpeedIndex = 0
let paused = true
let view: ViewTarget = { kind: "all" }
let mapMode: MapMode = "ownership"
let loop: ReturnType<typeof setInterval> | null = null
let lastLoopMs = 0
let pendingDays = 0
let keyframes: KeyframeStore = KEYFRAMES.empty()
let monthly: MonthlyStore = HISTORY_MONTHLY.empty()
let chartOpen = false
let jumpTarget: number | null = null
let postedMap: MapSnapshot | null = null

function post(response: StarreachResponse): void {
	self.postMessage(response)
}

function mapSnapshot(state: GameState): MapSnapshot {
	const { galaxy } = state
	return {
		shape: galaxy.shape,
		systemCount: galaxy.systemCount,
		radius: galaxy.radius,
		positions: galaxy.positions,
		laneCount: galaxy.laneCount,
		lanes: galaxy.lanes,
		laneAdjOffset: galaxy.laneAdjOffset,
		laneAdjList: galaxy.laneAdjList,
		homes: galaxy.homes,
		empireNames: galaxy.empireNames,
		empireColors: galaxy.empireColors,
		empireListed: galaxy.empireNames.map((_, empire) => ACTOR_ROSTER.listed({ state, empire })),
		empireFleetNames: galaxy.empireNames.map((_, empire) => ACTOR_ROSTER.fleetName({ state, empire })),
		starClass: [...state.worlds.systems.starClass],
		systemNames: Array.from({ length: galaxy.systemCount }, (_, system) => NAMES.system({ state, system })),
		nebulas: state.worlds.nebulas,
	}
}

function mapChanged(state: GameState): boolean {
	const { lanes, positions, homes } = state.galaxy
	const { starClass } = state.worlds.systems
	return (
		postedMap === null ||
		postedMap.lanes !== lanes ||
		postedMap.positions !== positions ||
		postedMap.homes !== homes ||
		postedMap.starClass.some((value, system) => value !== starClass[system])
	)
}

function postMap(state: GameState): void {
	postedMap = mapSnapshot(state)
	post({ type: "map", map: postedMap })
}

function postSnapshot(): void {
	if (!game) return
	if (mapChanged(game)) postMap(game)
	post({
		type: "snapshot",
		snapshot: WORKER_MESSAGES.snapshot({
			state: game,
			view,
			speedIndex,
			paused,
			mapMode,
			keyframeDays: keyframes.frames.map((frame) => frame.day),
		}),
	})
}

function postMonthly(state: GameState): void {
	for (const response of WORKER_MESSAGES.monthly({ state, view })) post(response)
}

function recordChart(state: GameState): void {
	if (chartOpen && view.kind === "empire") HISTORY_MONTHLY.record({ store: monthly, state, empire: view.empire })
}

function stepDay(state: GameState): void {
	TICK.day({ state })
	KEYFRAMES.record({ store: keyframes, state })
}

function runJump(state: GameState, target: number): void {
	const days = Math.min(JUMP_DAYS_PER_LOOP, target - state.day)
	for (let i = 0; i < days; i++) stepDay(state)
	if (state.day < target) {
		post({ type: "jump", progress: { day: state.day, target } })
		return
	}
	jumpTarget = null
	lastLoopMs = performance.now()
	pendingDays = 0
	postSnapshot()
	postMonthly(state)
}

function runLoop(): void {
	if (!game) return
	if (jumpTarget !== null) {
		runJump(game, jumpTarget)
		return
	}
	if (paused) return
	const now = performance.now()
	pendingDays +=
		((now - lastLoopMs) * TICK.SPEEDS_DAYS_PER_SECOND[speedIndex]) / 1000
	lastLoopMs = now
	const days = Math.min(Math.floor(pendingDays), MAX_DAYS_PER_LOOP)
	pendingDays = pendingDays - Math.floor(pendingDays)
	for (let i = 0; i < days; i++) {
		stepDay(game)
		const date = TICK.dateOf({ day: game.day })
		const last = i === days - 1 || performance.now() - now > LOOP_BUDGET_MS
		post({ type: "delta", delta: WORKER_MESSAGES.delta({ state: game, view, tracks: last }) })
		if (date.dayOfMonth === 1) {
			postSnapshot()
			postMonthly(game)
			recordChart(game)
		}
		if (last) break
	}
}

function ensureLoop(): void {
	if (loop !== null) return
	lastLoopMs = performance.now()
	loop = setInterval(runLoop, LOOP_INTERVAL_MS)
}

function jump(day: number): void {
	const frame = KEYFRAMES.nearest({ store: keyframes, day })
	if (frame === undefined) {
		post({ type: "error", message: `no keyframe at or before day ${day}` })
		return
	}
	game = STATE.deserialize(frame.buffer.slice(0))
	KEYFRAMES.dropAfter({ store: keyframes, day })
	jumpTarget = day
	monthly = HISTORY_MONTHLY.empty()
	post({ type: "jump", progress: { day: game.day, target: day } })
}

function handle(request: StarreachRequest): void {
	switch (request.type) {
		case "start":
			REGISTRY.installAll()
			game = STARREACH_GENERATION.create({
				seed: request.seed,
				shape: request.shape,
			})
			speedIndex = 0
			paused = true
			mapMode = "ownership"
			jumpTarget = null
			keyframes = KEYFRAMES.empty()
			monthly = HISTORY_MONTHLY.empty()
			KEYFRAMES.record({ store: keyframes, state: game })
			postMap(game)
			pendingDays = 0
			lastLoopMs = performance.now()
			ensureLoop()
			postSnapshot()
			return
		case "set-speed":
			speedIndex = request.speedIndex
			paused = request.paused
			lastLoopMs = performance.now()
			postSnapshot()
			return
		case "set-view":
			view = request.view
			postSnapshot()
			if (game) postMonthly(game)
			return
		case "set-map-mode":
			mapMode = request.mode
			postSnapshot()
			return
		case "set-chart-open":
			chartOpen = request.open
			return
		case "jump-to":
			jump(request.day)
			return
	}
	if (!game) return
	switch (request.type) {
		case "explain":
			post(WORKER_MESSAGES.explain({ state: game, request: request.request }))
			return
		case "history-request":
			post(WORKER_MESSAGES.history({ state: game, measure: request.measure }))
			return
		case "event-log-request":
			post(WORKER_MESSAGES.eventLog({ state: game, view, before: request.before }))
			return
		case "wars-request":
			post(WORKER_MESSAGES.wars({ state: game }))
			return
		case "war-request":
			post(WORKER_MESSAGES.war({ state: game, id: request.war }))
			return
		case "score-request":
			post(WORKER_MESSAGES.score({ state: game }))
			return
		case "system-request":
			post(WORKER_MESSAGES.system({ state: game, view, system: request.system }))
			return
		case "panel-request":
			post(WORKER_MESSAGES.panel({ state: game, request: request.request }))
			return
		case "monthly-request":
			post({ type: "monthly-series", series: HISTORY_MONTHLY.series({ store: monthly }) })
			return
	}
}

self.onmessage = (event: MessageEvent<StarreachRequest>) => {
	try {
		handle(event.data)
	} catch (error) {
		post({
			type: "error",
			message: error instanceof Error ? error.message : String(error),
		})
	}
}
