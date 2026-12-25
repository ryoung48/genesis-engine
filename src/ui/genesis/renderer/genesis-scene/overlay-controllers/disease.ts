import * as THREE from "three"
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js"
import { uiDisease as style } from "@/ui/components/tokens"
import { DISEASE_OVERLAY } from "@/ui/genesis/renderer/disease-overlay"
import { DISEASE_LABELS } from "@/ui/genesis/renderer/disease-overlay/labels"
import type { TextGroup } from "@/ui/genesis/renderer/disease-overlay/labels/types"
import { disposeGroup } from "@/ui/genesis/renderer/disposal"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import type { DiseaseControllerDeps } from "@/ui/genesis/renderer/genesis-scene/types"
import { addMapSlideClones } from "@/ui/genesis/renderer/map-export"
import {
	buildGlobeRealmBorders,
	buildMapRealmBorders,
} from "@/ui/genesis/renderer/overlay-builders/realm-borders"
import type { RealmBordersSpec } from "@/ui/genesis/renderer/types"
import { worldPerPixel } from "@/ui/genesis/renderer/world-per-pixel"
import type { DiseaseOverlay } from "@/ui/genesis/shared/disease-display/types"

const { r, g, b } = new THREE.Color(style.outline)

const OUTLINE = [r, g, b] as const

/** World units under one pixel once the outline has its full width. */
const FULL_OUTLINE_PIXEL = 0.0004

function outlineSpec(overlay: DiseaseOverlay): RealmBordersSpec {
	return {
		world: overlay.world,
		layers: [
			{
				regionRealm: overlay.regionEpidemic,
				color: OUTLINE,
				linewidth: style.outlinePx[1],
				dashed: false,
				regionGroup: null,
				markerRegions: new Int32Array(0),
				markerColor: OUTLINE,
				globeMarkerSize: 0,
				mapMarkerRadius: 0,
			},
		],
	}
}

function scaleOutline(group: THREE.Group): void {
	group.traverse((object) => {
		if (!(object instanceof LineSegments2)) return
		const lines: THREE.Object3D = object
		const setResolution = object.onBeforeRender
		lines.onBeforeRender = (renderer, _scene, camera) => {
			setResolution.call(object, renderer)
			object.material.linewidth = THREE.MathUtils.clamp(
				style.outlinePx[1] *
					Math.sqrt(FULL_OUTLINE_PIXEL / worldPerPixel({ renderer, camera })),
				...style.outlinePx,
			)
		}
	})
}

export function createDiseaseController(
	ctx: GenesisContext,
	deps: DiseaseControllerDeps,
) {
	let labels: TextGroup[] = []

	function clear() {
		for (const { group, texts } of labels) {
			group.removeFromParent()
			for (const text of texts) {
				text.dispose()
				for (const material of [text.material].flat()) material.dispose()
			}
		}
		labels = []
		disposeGroup(ctx.globeGroup, ctx.globeDisease)
		disposeGroup(ctx.scene, ctx.mapDisease)
		ctx.globeDisease = null
		ctx.mapDisease = null
	}

	function rebuild() {
		clear()
		const overlay = ctx.diseaseOverlay
		for (const mesh of [ctx.terrainMesh, ctx.mapMesh])
			if (mesh?.userData.faceSides)
				DISEASE_OVERLAY.setSeverity({ mesh, overlay })
		if (!overlay || !ctx.terrainMesh) return
		const spec = outlineSpec(overlay)
		const names = DISEASE_LABELS.layout(overlay)
		const globeLabels = DISEASE_LABELS.buildGlobe({
			labels: names,
			onReady: deps.requestRender,
		})
		const mapLabels = DISEASE_LABELS.buildMap({
			labels: names,
			onReady: deps.requestRender,
			centerLongitudeDeg: ctx.currentMapCenterLongitudeDeg,
			projectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg,
		})
		labels = [globeLabels, mapLabels]
		ctx.globeDisease =
			buildGlobeRealmBorders(
				spec,
				ctx.currentViewMode,
				ctx.canvas,
				ctx.elevationVisible,
			) ?? new THREE.Group()
		ctx.mapDisease =
			buildMapRealmBorders(
				spec,
				ctx.currentMapCenterLongitudeDeg,
				ctx.currentMapProjectionLatitudeDeg,
				ctx.currentViewMode,
				ctx.canvas,
			) ?? new THREE.Group()
		addMapSlideClones(ctx.mapDisease)
		scaleOutline(ctx.globeDisease)
		scaleOutline(ctx.mapDisease)
		ctx.globeDisease.add(globeLabels.group)
		ctx.mapDisease.add(mapLabels.group)
		ctx.globeGroup.add(ctx.globeDisease)
		ctx.scene.add(ctx.mapDisease)
		deps.updateOverlayVisibility()
	}

	function setDisease(overlay: DiseaseOverlay | null) {
		if (ctx.diseaseOverlay === overlay) return
		ctx.diseaseOverlay = overlay
		rebuild()
		deps.requestRender()
	}

	return { rebuild, setDisease, dispose: clear }
}
