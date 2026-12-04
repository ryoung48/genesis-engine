import { useEffect, useMemo, useRef, useState } from "react"
import type { WeatherInstant } from "@/model/climate/weather/local/clock/types"
import { createWeatherClient } from "@/ui/genesis/view/local-weather-client"
import type {
	LocalWeatherDisplayState,
	LocalWeatherFieldState,
	LocalWeatherMapState,
	UseLocalWeatherParams,
	WeatherClient,
} from "@/ui/genesis/view/local-weather-client/types"

export function useLocalWeather({
	world,
	instant,
	selectedProvince,
	fieldInstant,
	mapQuery,
	representatives,
}: UseLocalWeatherParams) {
	const [state, setState] = useState<LocalWeatherDisplayState>({
		world: null,
		seconds: null,
		selected: null,
		outlook: null,
		loading: false,
		error: null,
	})
	const revision = useRef(0)
	const client = useRef<WeatherClient | null>(null)
	const running = useRef(false)
	const latest = useRef<Pick<
		UseLocalWeatherParams,
		"world" | "instant" | "selectedProvince" | "representatives"
	> | null>(null)
	const [field, setField] = useState<LocalWeatherFieldState | null>(null)
	const [map, setMap] = useState<LocalWeatherMapState | null>(null)
	const [mapError, setMapError] = useState<string | null>(null)
	const mapRunning = useRef(false)
	const latestMap = useRef<Pick<
		UseLocalWeatherParams,
		"world" | "mapQuery" | "representatives"
	> | null>(null)
	const fieldRunning = useRef(false)
	const latestField = useRef<WeatherInstant | null>(null)
	useEffect(() => {
		const generation = ++revision.current
		const service = world
			? createWeatherClient({ world, revision: generation, representatives })
			: null
		client.current = service
		setField(null)
		setMap(null)
		setMapError(null)
		setState({
			world,
			seconds: null,
			selected: null,
			outlook: null,
			loading: false,
			error: null,
		})
		return () => {
			++revision.current
			service?.dispose()
			client.current = null
		}
	}, [world, representatives])
	useEffect(() => {
		latest.current = {
			world,
			instant,
			selectedProvince,
			representatives,
		}
		async function pump() {
			if (running.current) return
			running.current = true
			try {
				while (latest.current) {
					const next = latest.current
					latest.current = null
					const service = client.current
					const generation = revision.current
					if (
						!next.world ||
						!next.instant ||
						next.selectedProvince === null ||
						!service
					)
						continue
					setState((previous) => ({ ...previous, loading: true, error: null }))
					try {
						const response = await service.request({
							instant: next.instant,
							province: next.selectedProvince,
						})
						if (
							latest.current ||
							generation !== revision.current ||
							response.type !== "snapshot"
						)
							continue
						setState({
							world: next.world,
							seconds: next.instant.seconds,
							selected: response.snapshot,
							outlook: response.outlook,
							loading: false,
							error: null,
						})
					} catch (error) {
						if (!latest.current && generation === revision.current)
							setState((previous) => ({
								...previous,
								loading: false,
								error: error instanceof Error ? error.message : String(error),
							}))
					}
				}
			} finally {
				running.current = false
			}
		}
		void pump()
	}, [world, instant, selectedProvince, representatives])
	useEffect(() => {
		latestField.current = fieldInstant
		async function pump() {
			if (fieldRunning.current) return
			fieldRunning.current = true
			try {
				while (latestField.current) {
					const next = latestField.current
					latestField.current = null
					const service = client.current
					const generation = revision.current
					if (!service) continue
					try {
						const response = await service.field(next)
						if (generation !== revision.current || response.type !== "field")
							continue
						setField({ world, cells: response.cells })
					} catch {
						if (generation === revision.current) setField(null)
					}
				}
			} finally {
				fieldRunning.current = false
			}
		}
		void pump()
	}, [world, fieldInstant])
	useEffect(() => {
		latestMap.current = mapQuery ? { world, mapQuery, representatives } : null
		setMapError(null)
		async function pump() {
			if (mapRunning.current) return
			mapRunning.current = true
			try {
				while (latestMap.current) {
					const next = latestMap.current
					latestMap.current = null
					const service = client.current
					const generation = revision.current
					if (!service || !next.mapQuery) continue
					try {
						const response = await service.map(next.mapQuery)
						if (
							generation !== revision.current ||
							response.type !== "map" ||
							latestMap.current
						)
							continue
						setMap({ world: next.world, field: response.field })
					} catch (error) {
						if (generation === revision.current && !latestMap.current)
							setMapError(
								error instanceof Error ? error.message : String(error),
							)
					}
				}
			} finally {
				mapRunning.current = false
			}
		}
		void pump()
	}, [world, mapQuery, representatives])
	const mapMatches =
		map?.world === world &&
		map?.field.mode === mapQuery?.mode &&
		map?.field.seconds === mapQuery?.instant.seconds
	const matches =
		state.world === world &&
		state.seconds === instant?.seconds &&
		state.selected?.province === selectedProvince
	const xyz = useMemo((): [number, number, number] | null => {
		const region = state.selected?.samples[0]?.region
		if (!matches || !world || region === undefined) return null
		const vector = world.mesh.r_xyz
		const length = Math.hypot(
			vector[3 * region],
			vector[3 * region + 1],
			vector[3 * region + 2],
		)
		return length > 0
			? [
					vector[3 * region] / length,
					vector[3 * region + 1] / length,
					vector[3 * region + 2] / length,
				]
			: null
	}, [matches, world, state.selected])
	return {
		map: mapQuery && mapMatches ? map!.field : null,
		mapError,
		xyz,
		selected: matches ? state.selected : null,
		outlook: matches ? state.outlook : null,
		loading:
			selectedProvince !== null &&
			instant !== null &&
			(state.loading || (!matches && !state.error)),
		error: state.error,
		field: fieldInstant && field?.world === world ? field.cells : null,
	}
}
