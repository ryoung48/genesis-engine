import * as THREE from "three"
import { uiChartPalette, uiPalette } from "@/ui/components/tokens"
import type {
	PlanetPreview,
	PlanetPreviewApplyInput,
	PlanetPreviewBakeInput,
	PlanetPreviewRockyLoadInput,
	PlanetPreviewRockyStyle,
	PlanetPreviewSettings,
	PlanetTextureStyle,
} from "@/ui/genesis/planet-renderer-experiment/types"
import { brownDwarfGlow } from "@/ui/genesis/renderer/brown-dwarf-glow"
import {
	buildCloudBandMaterial,
	swatchCloudBandPalette,
} from "@/ui/genesis/renderer/cloud-band-material"
import { buildNeutronJets } from "@/ui/genesis/renderer/neutron-jets"
import { buildRockyBodyLayers } from "@/ui/genesis/renderer/rocky-body"
import type { RockyBodyStyle } from "@/ui/genesis/renderer/rocky-body/types"
import {
	buildStarGlowMaterial,
	buildStarSurfaceLayers,
	STAR_GLOW_RADIUS_SCALE,
} from "@/ui/genesis/renderer/star-surface-material"
import { buildTectonicPlanetLayers } from "@/ui/genesis/renderer/tectonic-planet"
import { STAR_COLOR_BY_CLASS } from "@/ui/genesis/solar-system/overlay/constants"

// A cube face spans 90 degrees, so one texel is about 0.0015 rad. The preview
// planet is about 600 px across at device pixel ratio 2, a radius of ~600
// device pixels, which puts a texel just under one pixel at the default zoom.
const PREVIEW_TERRAIN_MAP_SIZE = 1024
const PREVIEW_ROCKY_STYLES: Record<PlanetPreviewRockyStyle, RockyBodyStyle> = {
	cratered: "cratered",
	martian: "martian",
	snowball: "icy",
	meltball: "molten",
}

function isRockyStyle(
	style: PlanetTextureStyle,
): style is PlanetPreviewRockyStyle {
	return style in PREVIEW_ROCKY_STYLES
}

export function createPlanetPreview(canvas: HTMLCanvasElement): PlanetPreview {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
	const scene = new THREE.Scene()
	scene.background = new THREE.Color(uiChartPalette.timingTiers[0])
	const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100)
	camera.up.set(0, 0, 1)
	camera.position.set(0, 3.6, 0)
	camera.lookAt(0, 0, 0)
	const ambientLight = new THREE.AmbientLight(0xffffff, 1)
	const sunLight = new THREE.DirectionalLight(0xffffff, 2)
	const defaultSunPosition = new THREE.Vector3(-3, 2, 4)
	const tectonicSunPosition = new THREE.Vector3(-3, 2.5, 2)
	sunLight.position.copy(defaultSunPosition)
	scene.add(ambientLight, sunLight)
	const geometry = new THREE.SphereGeometry(1, 96, 64)
	const coronaGeometry = new THREE.SphereGeometry(
		STAR_GLOW_RADIUS_SCALE,
		48,
		32,
	)
	const planet = new THREE.Group()
	const initialMaterial: THREE.Material = new THREE.MeshStandardMaterial()
	const mesh = new THREE.Mesh(geometry, initialMaterial)
	mesh.rotation.x = Math.PI / 2
	planet.add(mesh)
	const neutronColor = new THREE.Color(uiPalette.neutronStarGlow)
	const neutronJets = buildNeutronJets({
		color: neutronColor,
		starRadius: 1,
		beamLength: 3.6,
	})
	neutronJets.group.visible = false
	planet.add(neutronJets.group)
	scene.add(planet)
	let starSurfaceLayers: ReturnType<typeof buildStarSurfaceLayers> | null = null
	let coronaMesh: THREE.Mesh | null = null
	let brownDwarfGlowMesh: THREE.Mesh<
		THREE.SphereGeometry,
		THREE.ShaderMaterial
	> | null = null
	let tectonicLayers: PlanetPreviewApplyInput["tectonicLayers"] = null
	let generation = 0
	const cloudShell = new THREE.Mesh(geometry, initialMaterial)
	cloudShell.scale.setScalar(1.012)
	cloudShell.renderOrder = 2
	const atmosphereShell = new THREE.Mesh(coronaGeometry, initialMaterial)
	atmosphereShell.scale.setScalar(1.08 / STAR_GLOW_RADIUS_SCALE)
	atmosphereShell.renderOrder = 3
	let activePointer: number | null = null
	let previousX = 0
	let previousY = 0

	function render(): void {
		renderer.render(scene, camera)
	}

	function resize(): void {
		const width = canvas.clientWidth
		const height = canvas.clientHeight
		if (width === 0 || height === 0) return
		camera.aspect = width / height
		camera.updateProjectionMatrix()
		renderer.setSize(width, height, false)
		render()
	}

	function pointerDown(event: PointerEvent): void {
		activePointer = event.pointerId
		previousX = event.clientX
		previousY = event.clientY
		canvas.setPointerCapture(event.pointerId)
	}

	function pointerMove(event: PointerEvent): void {
		if (activePointer !== event.pointerId) return
		planet.rotation.y += (event.clientX - previousX) * 0.008
		planet.rotation.x += (event.clientY - previousY) * 0.008
		previousX = event.clientX
		previousY = event.clientY
		render()
	}

	function pointerUp(event: PointerEvent): void {
		if (activePointer === event.pointerId) activePointer = null
	}

	function clearTectonicLayers(): void {
		mesh.remove(cloudShell)
		planet.remove(atmosphereShell)
		tectonicLayers?.dispose()
		tectonicLayers = null
	}

	function clearBrownDwarfGlow(): void {
		if (brownDwarfGlowMesh) {
			planet.remove(brownDwarfGlowMesh)
			brownDwarfGlowMesh.material.dispose()
			brownDwarfGlowMesh = null
		}
	}

	function applySettings(input: PlanetPreviewApplyInput): void {
		const { settings } = input
		const isStar =
			settings.style === "sun" ||
			settings.style === "white-dwarf" ||
			settings.style === "neutron-star"
		const brownDwarfClass =
			settings.style === "brown-dwarf-l"
				? "L"
				: settings.style === "brown-dwarf-t"
					? "T"
					: settings.style === "brown-dwarf-y"
						? "Y"
						: null
		const oldMaterial = mesh.material
		clearBrownDwarfGlow()
		clearTectonicLayers()
		if (coronaMesh) planet.remove(coronaMesh)
		starSurfaceLayers?.glow.dispose()
		starSurfaceLayers = null
		coronaMesh = null
		if (isStar) {
			const spectralClass =
				settings.style === "sun"
					? "G"
					: settings.style === "white-dwarf"
						? "D"
						: "NS"
			starSurfaceLayers = buildStarSurfaceLayers({
				spectralClass,
				isGiant: false,
				tint:
					settings.style === "neutron-star"
						? neutronColor
						: new THREE.Color(STAR_COLOR_BY_CLASS[spectralClass]),
				diameterSol: 1,
			})
			coronaMesh = new THREE.Mesh(coronaGeometry, starSurfaceLayers.glow)
			if (settings.style === "neutron-star") coronaMesh.scale.setScalar(1.25)
			planet.add(coronaMesh)
		}
		if (brownDwarfClass) {
			const glow = brownDwarfGlow({
				spectralClass: brownDwarfClass,
				subtype: 5,
				color: settings.color,
			})
			brownDwarfGlowMesh = new THREE.Mesh(
				coronaGeometry,
				buildStarGlowMaterial({
					tint: glow.haloTint,
					strength: glow.haloOpacity,
				}),
			)
			planet.add(brownDwarfGlowMesh)
		}
		if (settings.style === "tectonic") {
			tectonicLayers = input.tectonicLayers!
			tectonicLayers.setSunDirection(tectonicSunPosition.clone().normalize())
			cloudShell.material = tectonicLayers.clouds
			atmosphereShell.material = tectonicLayers.atmosphere
			mesh.add(cloudShell)
			planet.add(atmosphereShell)
		}
		const reliefLit =
			settings.style === "tectonic" || isRockyStyle(settings.style)
		ambientLight.intensity = reliefLit ? 0.05 : 1
		sunLight.intensity = reliefLit ? 3 : 2
		sunLight.position.copy(reliefLit ? tectonicSunPosition : defaultSunPosition)
		const material =
			settings.style === "tectonic"
				? tectonicLayers!.surface
				: isRockyStyle(settings.style)
					? input.rockySurface!
					: settings.style === "sun" ||
							settings.style === "white-dwarf" ||
							settings.style === "neutron-star"
						? starSurfaceLayers!.surface
						: buildCloudBandMaterial({
								seed: settings.seed,
								style: settings.style,
								palette: swatchCloudBandPalette({
									hex: Number.parseInt(settings.color.slice(1), 16),
								}),
							})
		mesh.material = material
		oldMaterial.dispose()
		neutronJets.group.visible = settings.style === "neutron-star"
		camera.position.set(
			0,
			settings.style === "neutron-star" ? 11.8 : isStar ? 5.3 : 3.6,
			0,
		)
		camera.lookAt(0, 0, 0)
		render()
	}

	function equatorialSunDirection(): THREE.Vector3 {
		const toLocal = mesh.getWorldQuaternion(new THREE.Quaternion()).invert()
		const local = tectonicSunPosition.clone().applyQuaternion(toLocal)
		local.y = 0
		return local.lengthSq() > 0 ? local.normalize() : new THREE.Vector3(1, 0, 0)
	}

	async function loadBaked(input: PlanetPreviewBakeInput): Promise<void> {
		const requested = generation
		await input.bake(renderer)
		if (requested === generation)
			await renderer.compileAsync(input.staging, camera, scene)
		if (requested === generation) input.apply()
		else input.discard()
	}

	function loadRocky(input: PlanetPreviewRockyLoadInput): Promise<void> {
		const { settings } = input
		const layers = buildRockyBodyLayers({
			style: input.style,
			seed: settings.seed,
			hex: Number.parseInt(settings.color.slice(1), 16),
			terrainMapSize: PREVIEW_TERRAIN_MAP_SIZE,
		})
		return loadBaked({
			bake: layers.bake,
			staging: new THREE.Mesh(geometry, layers.surface),
			discard: () => layers.surface.dispose(),
			apply: () =>
				applySettings({
					settings,
					tectonicLayers: null,
					rockySurface: layers.surface,
				}),
		})
	}

	function loadTectonic(settings: PlanetPreviewSettings): Promise<void> {
		const layers = buildTectonicPlanetLayers({
			seed: settings.seed,
			hex: Number.parseInt(settings.color.slice(1), 16),
			terrain: settings.terrain,
			paletteKind: settings.paletteKind,
			rotation: settings.rotation,
			substellar: equatorialSunDirection(),
			barren: false,
			terrainMapSize: PREVIEW_TERRAIN_MAP_SIZE,
			cloudsInSurface: false,
		})
		const staging = new THREE.Group()
		staging.add(
			new THREE.Mesh(geometry, layers.surface),
			new THREE.Mesh(geometry, layers.clouds),
			new THREE.Mesh(coronaGeometry, layers.atmosphere),
		)
		return loadBaked({
			bake: layers.bake,
			staging,
			discard: layers.dispose,
			apply: () =>
				applySettings({ settings, tectonicLayers: layers, rockySurface: null }),
		})
	}

	canvas.addEventListener("pointerdown", pointerDown)
	canvas.addEventListener("pointermove", pointerMove)
	canvas.addEventListener("pointerup", pointerUp)
	canvas.addEventListener("pointercancel", pointerUp)
	const resizeObserver = new ResizeObserver(resize)
	resizeObserver.observe(canvas)
	resize()

	return {
		setSettings(settings: PlanetPreviewSettings): void {
			generation += 1
			if (settings.style === "tectonic") void loadTectonic(settings)
			else if (isRockyStyle(settings.style))
				void loadRocky({
					settings,
					style: PREVIEW_ROCKY_STYLES[settings.style],
				})
			else applySettings({ settings, tectonicLayers: null, rockySurface: null })
		},
		dispose(): void {
			generation += 1
			resizeObserver.disconnect()
			canvas.removeEventListener("pointerdown", pointerDown)
			canvas.removeEventListener("pointermove", pointerMove)
			canvas.removeEventListener("pointerup", pointerUp)
			canvas.removeEventListener("pointercancel", pointerUp)
			geometry.dispose()
			coronaGeometry.dispose()
			neutronJets.dispose()
			clearBrownDwarfGlow()
			clearTectonicLayers()
			mesh.material.dispose()
			starSurfaceLayers?.glow.dispose()
			renderer.dispose()
		},
	}
}
