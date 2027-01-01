import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { TERRAIN_ICON_OVERLAY } from "@/ui/genesis/renderer/terrain-icon-overlay"
import type {
	IconTier,
	TerrainIconView,
} from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import { TERRAIN_SHEETS } from "@/ui/genesis/renderer/terrain-icon-overlay/sheets"
import type { GlyphAtlas } from "@/ui/genesis/renderer/terrain-icon-overlay/sheets/types"
import { TERRAIN_ICON_WORKER } from "@/ui/genesis/renderer/terrain-icon-overlay/worker"
import type { SetTerrainIconsParams } from "@/ui/genesis/renderer/types"
import type { TerrainIconSource } from "@/ui/genesis/shared/terrain-icons/types"

interface TerrainIconsControllerDeps {
	updateOverlayVisibility: () => void
	requestRender: () => void
	setCoastWavesVisible: (visible: boolean) => void
}

interface BuiltIcons {
	view: TerrainIconView
	overlay: ReturnType<typeof TERRAIN_ICON_OVERLAY.create>
}

interface PlaceIconsRequest {
	source: TerrainIconSource
	view: TerrainIconView
}

interface ReceivedTier {
	tier: IconTier
	textures: GlyphAtlas
}

function sameView(a: TerrainIconView, b: TerrainIconView): boolean {
	if (a.kind === "globe") return b.kind === "globe" && a.raised === b.raised
	return b.kind === "map" && a.projectionLatitudeDeg === b.projectionLatitudeDeg
}

/**
 * Icons are placed in a worker and appear in batches, the largest first. Each view keeps its icons while they are switched off or the other
 * view is shown, until the world or that view's shape changes.
 */
export function createTerrainIconsController(
	ctx: GenesisContext,
	deps: TerrainIconsControllerDeps,
) {
	let source: TerrainIconSource | null = null
	let visible = false
	let exporting = false
	let disposed = false
	let atlas: GlyphAtlas | null = null
	let worker: ReturnType<typeof TERRAIN_ICON_WORKER.create> | null = null
	let working: Promise<void> | null = null
	const built: Record<TerrainIconView["kind"], BuiltIcons | null> = {
		globe: null,
		map: null,
	}

	function currentView(kind: TerrainIconView["kind"]): TerrainIconView {
		return kind === "globe"
			? { kind, raised: ctx.elevationVisible }
			: { kind, projectionLatitudeDeg: ctx.currentMapProjectionLatitudeDeg }
	}

	function drop(kind: TerrainIconView["kind"]) {
		const icons = built[kind]
		icons?.overlay.dispose()
		built[kind] = null
	}

	/** Puts the icons placed so far in the scene, or takes them out. */
	function show() {
		for (const kind of ["globe", "map"] as const) {
			const icons = built[kind]
			if (icons && !sameView(icons.view, currentView(kind))) drop(kind)
		}
		ctx.globeTerrainIcons = visible
			? (built.globe?.overlay.object ?? null)
			: null
		ctx.mapTerrainIcons = visible ? (built.map?.overlay.object ?? null) : null
		if (ctx.globeTerrainIcons) ctx.globeGroup.add(ctx.globeTerrainIcons)
		else built.globe?.overlay.object.removeFromParent()
		if (ctx.mapTerrainIcons) ctx.scene.add(ctx.mapTerrainIcons)
		else built.map?.overlay.object.removeFromParent()
	}

	/** Only the view on screen is worked out; the other waits until it is shown or exported. */
	function missingView(): TerrainIconView | null {
		if (disposed || !source || !visible) return null
		const kind = exporting || ctx.currentViewMode === "map" ? "map" : "globe"
		return built[kind] ? null : currentView(kind)
	}

	/** Adds each batch to the view it was placed for, unless that view has changed since. */
	function createReceiver({ source: placedSource, view }: PlaceIconsRequest) {
		let icons: BuiltIcons | null = null
		let outdated = false
		return ({ tier, textures }: ReceivedTier) => {
			outdated ||=
				disposed ||
				source !== placedSource ||
				!sameView(view, currentView(view.kind)) ||
				(icons !== null && built[view.kind] !== icons)
			if (outdated) return
			icons ??= {
				view,
				overlay: TERRAIN_ICON_OVERLAY.create({
					atlas: textures,
					renderer: ctx.renderer,
					globe: view.kind === "globe",
					clearings: ctx.townClearings.uniforms,
					riversShown: () => ctx.riversVisible,
				}),
			}
			icons.overlay.addTier(tier)
			built[view.kind] = icons
			show()
			deps.updateOverlayVisibility()
		}
	}

	async function buildMissing() {
		try {
			for (let view = missingView(); view && source; view = missingView()) {
				worker ??= TERRAIN_ICON_WORKER.create()
				atlas ??= TERRAIN_SHEETS.create(deps.requestRender)
				const textures = atlas
				const receive = createReceiver({ source, view })
				await worker.place({
					source,
					view,
					onTier: (tier) =>
						textures.farPainted.then(() => receive({ tier, textures })),
				})
				await textures.farPainted
			}
		} finally {
			working = null
		}
	}

	function rebuild(): Promise<void> {
		show()
		if (!working && missingView()) working = buildMissing()
		return working ?? Promise.resolve()
	}

	async function buildMap() {
		exporting = true
		try {
			await rebuild()
			// An export may zoom in, so it waits for every drawing.
			await atlas?.painted
		} finally {
			exporting = false
		}
	}

	function setTerrainIcons(next: SetTerrainIconsParams) {
		if (source === next.source && visible === next.visible) return
		if (source !== next.source) {
			drop("globe")
			drop("map")
		}
		source = next.source
		visible = next.visible
		rebuild()
		deps.setCoastWavesVisible(visible && source !== null)
		deps.updateOverlayVisibility()
	}

	function dispose() {
		disposed = true
		drop("globe")
		drop("map")
		worker?.terminate()
		atlas?.dispose()
	}

	return { rebuild, buildMap, setTerrainIcons, dispose }
}
