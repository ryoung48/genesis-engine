import type * as THREE from "three"
import { uiTerrainIcons } from "@/ui/components/tokens"
import type { GenesisContext } from "@/ui/genesis/renderer/genesis-scene/context"
import { TERRAIN_ICON_OVERLAY } from "@/ui/genesis/renderer/terrain-icon-overlay"
import { TERRAIN_GLYPHS } from "@/ui/genesis/renderer/terrain-icon-overlay/glyphs"
import type {
	IconTier,
	TerrainIconView,
} from "@/ui/genesis/renderer/terrain-icon-overlay/placement/types"
import { TERRAIN_ICON_WORKER } from "@/ui/genesis/renderer/terrain-icon-overlay/worker"
import type { SetTerrainIconsParams } from "@/ui/genesis/renderer/types"
import { FARMLAND } from "@/ui/genesis/shared/farmland"
import type { FarmTowns } from "@/ui/genesis/shared/farmland/types"
import type { TerrainIconSource } from "@/ui/genesis/shared/terrain-icons/types"

interface TerrainIconsControllerDeps {
	updateOverlayVisibility: () => void
	setCoastWavesVisible: (visible: boolean) => void
}

interface BuiltIcons {
	view: TerrainIconView
	overlay: ReturnType<typeof TERRAIN_ICON_OVERLAY.create>
}

interface BuiltFields extends BuiltIcons {
	towns: FarmTowns
}

interface PlaceFieldsRequest extends PlaceIconsRequest {
	towns: FarmTowns
}

interface PlaceIconsRequest {
	source: TerrainIconSource
	view: TerrainIconView
}

interface ReceivedTier {
	tier: IconTier
	texture: THREE.Texture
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
	let towns: FarmTowns | null = null
	let visible = false
	let exporting = false
	let disposed = false
	let atlas: Promise<THREE.Texture> | null = null
	let worker: ReturnType<typeof TERRAIN_ICON_WORKER.create> | null = null
	let working: Promise<void> | null = null
	const built: Record<TerrainIconView["kind"], BuiltIcons | null> = {
		globe: null,
		map: null,
	}
	const farmed: Record<TerrainIconView["kind"], BuiltFields | null> = {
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
		dropFields(kind)
	}

	function dropFields(kind: TerrainIconView["kind"]) {
		farmed[kind]?.overlay.dispose()
		farmed[kind] = null
		built[kind]?.overlay.clear([])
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
		return ({ tier, texture }: ReceivedTier) => {
			outdated ||=
				disposed ||
				source !== placedSource ||
				!sameView(view, currentView(view.kind)) ||
				(icons !== null && built[view.kind] !== icons)
			if (outdated) return
			icons ??= {
				view,
				overlay: TERRAIN_ICON_OVERLAY.create({
					atlas: texture,
					renderer: ctx.renderer,
					globe: view.kind === "globe",
					renderOrder: uiTerrainIcons.renderOrder,
					clearings: ctx.townClearings.uniforms,
				}),
			}
			icons.overlay.addTier(tier)
			built[view.kind] = icons
			show()
			deps.updateOverlayVisibility()
		}
	}

	function missingFields(): PlaceFieldsRequest | null {
		if (disposed || !source || !visible || !towns?.reach.length) return null
		const kind = exporting || ctx.currentViewMode === "map" ? "map" : "globe"
		const icons = built[kind]
		if (!icons || farmed[kind]?.towns === towns) return null
		return { source, towns, view: icons.view }
	}

	/** The old fields stay until the new ones are ready, so they do not blink while history plays. */
	async function placeFields({
		source: placedSource,
		towns: placedTowns,
		view,
	}: PlaceFieldsRequest) {
		if (!worker || !atlas) return
		const tiers: IconTier[] = []
		const cleared = await worker.place({
			source: placedSource,
			view,
			towns: placedTowns,
			onTier: (tier) => tiers.push(tier),
		})
		const texture = await atlas
		const icons = built[view.kind]
		if (disposed || icons?.view !== view || !towns) return
		dropFields(view.kind)
		const overlay = TERRAIN_ICON_OVERLAY.create({
			atlas: texture,
			renderer: ctx.renderer,
			globe: view.kind === "globe",
			renderOrder: uiTerrainIcons.fieldRenderOrder,
			clearings: ctx.townClearings.uniforms,
		})
		for (const tier of tiers) overlay.addTier(tier)
		farmed[view.kind] = { view, towns: placedTowns, overlay }
		icons.overlay.object.add(overlay.object)
		icons.overlay.clear(cleared)
		deps.updateOverlayVisibility()
	}

	async function placeIcons({ source: placedSource, view }: PlaceIconsRequest) {
		worker ??= TERRAIN_ICON_WORKER.create()
		atlas ??= TERRAIN_GLYPHS.atlas()
		const painted = atlas
		const receive = createReceiver({ source: placedSource, view })
		await worker.place({
			source: placedSource,
			view,
			towns: null,
			onTier: (tier) => painted.then((texture) => receive({ tier, texture })),
		})
		await painted
	}

	async function buildMissing() {
		try {
			for (;;) {
				const view = missingView()
				const fields = missingFields()
				if (view && source) await placeIcons({ source, view })
				else if (fields) await placeFields(fields)
				else break
			}
		} finally {
			working = null
		}
	}

	function rebuild(): Promise<void> {
		show()
		if (!working && (missingView() || missingFields())) working = buildMissing()
		return working ?? Promise.resolve()
	}

	async function buildMap() {
		exporting = true
		try {
			await rebuild()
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

	function setFarmTowns(next: FarmTowns | null) {
		if (FARMLAND.same({ a: towns, b: next })) return
		towns = next
		if (!towns?.reach.length) {
			dropFields("globe")
			dropFields("map")
			deps.updateOverlayVisibility()
		}
		rebuild()
	}

	function dispose() {
		disposed = true
		drop("globe")
		drop("map")
		worker?.terminate()
		atlas?.then((texture) => texture.dispose())
	}

	return { rebuild, buildMap, setTerrainIcons, setFarmTowns, dispose }
}
