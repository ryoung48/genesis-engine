import { lazy, Suspense } from "react"
import { Navigate, Route, Routes } from "react-router-dom"
import { APP_PATHS } from "@/app-routes"
import { GenesisView } from "@/ui/genesis/view/GenesisView"

const PlanetRendererExperiment = lazy(() =>
	import(
		"@/ui/genesis/planet-renderer-experiment/PlanetRendererExperiment"
	).then((module) => ({ default: module.PlanetRendererExperiment })),
)

const BenchDashboard = lazy(() =>
	import("@/ui/bench/BenchDashboard").then((module) => ({
		default: module.BenchDashboard,
	})),
)

const WeatherBenchDashboard = lazy(() =>
	import("@/ui/bench/weather/WeatherBenchDashboard").then((module) => ({
		default: module.WeatherBenchDashboard,
	})),
)

const FlagGenerator = lazy(() =>
	import("@/ui/flag-generator/FlagGenerator").then((module) => ({
		default: module.FlagGenerator,
	})),
)

const ScriptExperiment = lazy(() =>
	import("@/ui/genesis/controls/ScriptExperiment").then((module) => ({
		default: module.ScriptExperiment,
	})),
)

const ConscriptGenerator = lazy(() =>
	import("@/ui/conscript-generator/ConscriptGenerator").then((module) => ({
		default: module.ConscriptGenerator,
	})),
)

const SigilGenerator = lazy(() =>
	import("@/ui/sigil-generator/SigilGenerator").then((module) => ({
		default: module.SigilGenerator,
	})),
)

const StarreachView = lazy(() =>
	import("@/ui/starreach/StarreachView").then((module) => ({
		default: module.StarreachView,
	})),
)

function App() {
	return (
		<div className="relative h-screen w-screen overflow-hidden bg-white font-sans text-slate-900 selection:bg-slate-900 selection:text-white">
			<Routes>
				<Route
					path={APP_PATHS.sigilGenerator}
					element={
						<Suspense fallback={<div role="status">Loading sigils…</div>}>
							<SigilGenerator />
						</Suspense>
					}
				/>
				<Route path={APP_PATHS.tectonicLab} element={<GenesisView />} />
				<Route
					path={APP_PATHS.flagGenerator}
					element={
						<Suspense
							fallback={<div role="status">Loading flag generator…</div>}
						>
							<FlagGenerator />
						</Suspense>
					}
				/>
				<Route
					path={APP_PATHS.scriptExperiment}
					element={
						<Suspense fallback={<div role="status">Loading scripts…</div>}>
							<ScriptExperiment />
						</Suspense>
					}
				/>
				<Route
					path={APP_PATHS.conscriptGenerator}
					element={
						<Suspense
							fallback={<div role="status">Loading fictional scripts…</div>}
						>
							<ConscriptGenerator />
						</Suspense>
					}
				/>
				<Route
					path={APP_PATHS.planetRendererExperiment}
					element={
						<Suspense
							fallback={<div role="status">Loading planet preview…</div>}
						>
							<PlanetRendererExperiment />
						</Suspense>
					}
				/>
				<Route
					path={APP_PATHS.galaxy}
					element={
						<GenesisView sessionNamespace="galaxy" initialGalaxyModeActive />
					}
				/>
				<Route
					path={APP_PATHS.starreach}
					element={
						<Suspense fallback={<div role="status">Loading Starreach…</div>}>
							<StarreachView />
						</Suspense>
					}
				/>
				<Route
					path={APP_PATHS.bench}
					element={
						<Suspense fallback={<div role="status">Loading bench…</div>}>
							<BenchDashboard />
						</Suspense>
					}
				/>
				<Route
					path={APP_PATHS.weatherBench}
					element={
						<Suspense
							fallback={<div role="status">Loading weather bench…</div>}
						>
							<WeatherBenchDashboard />
						</Suspense>
					}
				/>
				<Route
					path="*"
					element={<Navigate to={APP_PATHS.tectonicLab} replace />}
				/>
			</Routes>
		</div>
	)
}

export default App
