import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { APP_PATHS } from "@/app-routes"
import { Button } from "@/ui/components/primitives/Button"
import { SegmentedControl } from "@/ui/components/primitives/SegmentedControl"
import { Slider } from "@/ui/components/primitives/Slider"
import { Surface } from "@/ui/components/primitives/Surface"
import { uiPalette, uiTokens } from "@/ui/components/tokens"
import { createPlanetPreview } from "@/ui/genesis/planet-renderer-experiment/preview"
import { buildTectonicTerrainSliders } from "@/ui/genesis/planet-renderer-experiment/terrain-sliders"
import type {
	PlanetPreview,
	PlanetTextureStyle,
} from "@/ui/genesis/planet-renderer-experiment/types"
import { DEFAULT_TECTONIC_TERRAIN } from "@/ui/genesis/renderer/tectonic-planet/settings"
import type {
	TectonicPaletteKind,
	TectonicRotation,
} from "@/ui/genesis/renderer/tectonic-planet/types"
import { CLASSIFICATION_COLOR } from "@/ui/genesis/solar-system/overlay/constants"

const swatchHex = (hex: number) => `#${hex.toString(16).padStart(6, "0")}`
const cloudColor = swatchHex(CLASSIFICATION_COLOR.helian!)
const initialColors: Record<PlanetTextureStyle, string> = {
	cloudy: cloudColor,
	banded: cloudColor,
	venusian: cloudColor,
	sun: cloudColor,
	"white-dwarf": cloudColor,
	"neutron-star": cloudColor,
	cratered: uiPalette.moonHighland,
	martian: uiPalette.martianHighland,
	snowball: swatchHex(CLASSIFICATION_COLOR.snowball!),
	meltball: "#ff8a3d",
	tectonic: swatchHex(CLASSIFICATION_COLOR.tectonic!),
	"brown-dwarf-l": uiPalette.brownDwarfL,
	"brown-dwarf-t": uiPalette.brownDwarfT,
	"brown-dwarf-y": uiPalette.brownDwarfY,
}
const paletteOptions: ReadonlyArray<{
	value: TectonicPaletteKind
	label: string
}> = [
	{ value: "alien", label: "Alien" },
	{ value: "earthlike", label: "Earthlike" },
]
const rotationOptions: ReadonlyArray<{
	value: TectonicRotation
	label: string
}> = [
	{ value: "spinning", label: "Spinning" },
	{ value: "tide-locked", label: "Tide locked" },
]

export function PlanetRendererExperiment() {
	const canvasRef = useRef<HTMLCanvasElement>(null)
	const previewRef = useRef<PlanetPreview | null>(null)
	const [seed, setSeed] = useState(1)
	const [colors, setColors] = useState(initialColors)
	const [style, setStyle] = useState<PlanetTextureStyle>("cloudy")
	const [terrain, setTerrain] = useState(DEFAULT_TECTONIC_TERRAIN)
	const [paletteKind, setPaletteKind] = useState<TectonicPaletteKind>("alien")
	const [rotation, setRotation] = useState<TectonicRotation>("spinning")
	const terrainSliders = buildTectonicTerrainSliders({ terrain, setTerrain })
	const isStarStyle =
		style === "sun" || style === "white-dwarf" || style === "neutron-star"
	const color = colors[style]

	useEffect(() => {
		const canvas = canvasRef.current
		if (!canvas) return
		const preview = createPlanetPreview(canvas)
		previewRef.current = preview
		return () => {
			preview.dispose()
			previewRef.current = null
		}
	}, [])

	useEffect(() => {
		previewRef.current?.setSettings({
			seed,
			color,
			style,
			terrain,
			paletteKind,
			rotation,
		})
	}, [seed, color, style, terrain, paletteKind, rotation])

	return (
		<div className="flex h-full w-full flex-col bg-slate-950 text-white">
			<header className="flex items-center justify-between border-b border-white/10 px-6 py-4">
				<div>
					<h1 className="text-sm font-semibold tracking-tight">
						Celestial texture experiment
					</h1>
					<p className={uiTokens.type.valueSm}>Drag to rotate the preview</p>
				</div>
				<Link
					to={APP_PATHS.tectonicLab}
					className="text-sm text-slate-400 hover:text-white"
				>
					Back to map
				</Link>
			</header>
			<main className="relative min-h-0 flex-1">
				<canvas
					ref={canvasRef}
					aria-label="Rotatable procedural celestial body preview"
					className="h-full w-full cursor-grab touch-none active:cursor-grabbing"
				/>
				{style === "tectonic" ? (
					<Surface
						tone="overlay"
						borderTone="inverse"
						radius="sm"
						padding="lg"
						className="absolute top-4 right-4 flex w-60 flex-col gap-3"
					>
						<SegmentedControl
							options={paletteOptions}
							value={paletteKind}
							onChange={setPaletteKind}
							tone="overlay"
							fullWidth
						/>
						<SegmentedControl
							options={rotationOptions}
							value={rotation}
							onChange={setRotation}
							tone="overlay"
							fullWidth
						/>
						{terrainSliders.map((slider) => (
							<Slider
								key={slider.label}
								label={slider.label}
								value={slider.display}
								min={slider.min}
								max={slider.max}
								step={slider.step}
								inputValue={slider.value}
								onChange={slider.set}
							/>
						))}
					</Surface>
				) : null}
			</main>
			<Surface
				tone="overlay"
				borderTone="inverse"
				radius="sm"
				padding="lg"
				className="flex items-center justify-center gap-5 border-t"
			>
				<Button
					tone="overlay"
					size="md"
					disabled={isStarStyle}
					onClick={() =>
						setSeed(
							(current) =>
								(current + Math.floor(Math.random() * 999) + 1) % 1_000,
						)
					}
				>
					Regenerate
				</Button>
				<label className="flex items-center gap-3 text-sm">
					<span>Texture</span>
					<select
						value={style}
						onChange={(event) =>
							setStyle(event.target.value as PlanetTextureStyle)
						}
						className="rounded-md border border-white/20 bg-slate-950 px-3 py-2 text-white"
					>
						<option value="cloudy">Cloudy</option>
						<option value="banded">Gas giant bands</option>
						<option value="sun">Sun shader</option>
						<option value="white-dwarf">D white dwarf</option>
						<option value="neutron-star">Neutron star</option>
						<option value="brown-dwarf-l">L brown dwarf</option>
						<option value="brown-dwarf-t">T brown dwarf</option>
						<option value="brown-dwarf-y">Y brown dwarf</option>
						<option value="venusian">Venusian haze</option>
						<option value="cratered">Cratered moon</option>
						<option value="snowball">Snowball (low atmosphere)</option>
						<option value="meltball">Lava meltball</option>
						<option value="martian">Martian terrain</option>
						<option value="tectonic">Tectonic</option>
					</select>
				</label>
				<label className="flex items-center gap-3 text-sm">
					<span>Base color</span>
					<input
						type="color"
						disabled={isStarStyle}
						value={color}
						onChange={(event) =>
							setColors((current) => ({
								...current,
								[style]: event.target.value,
							}))
						}
						aria-label="Base color"
						className="h-9 w-12 cursor-pointer rounded-md border border-white/20 bg-transparent p-1"
					/>
				</label>
			</Surface>
		</div>
	)
}
