import { useCallback, useEffect, useState } from "react"
import type { ObserverParams } from "@/ui/starreach/observer/types"
import { SELECTION } from "@/ui/starreach/selection"
import type {
	DockId,
	Observer,
	ObserverState,
	SelectParams,
} from "@/ui/starreach/types"

const INITIAL: ObserverState = {
	dock: null,
	subject: 0,
	empire: 0,
	system: -1,
	selectedRow: "",
	colony: -1,
	focus: null,
}

export function useObserver({ map, send }: ObserverParams): Observer {
	const [state, setState] = useState<ObserverState>(INITIAL)
	const [viewer, setViewer] = useState<number | null>(null)

	const focusOn = useCallback(
		(system: number, current: ObserverState) =>
			system < 0
				? current.focus
				: {
						x: map.positions[system * 2]!,
						y: map.positions[system * 2 + 1]!,
						nonce: (current.focus?.nonce ?? 0) + 1,
					},
		[map],
	)

	const openDock = useCallback(
		(dock: DockId) =>
			setState((current) => ({
				...current,
				dock,
				subject: dock === "wars" ? -1 : 0,
				colony: -1,
			})),
		[],
	)
	const closeDock = useCallback(
		() => setState((current) => ({ ...current, dock: null })),
		[],
	)

	const selectEmpire = useCallback(
		(empire: number) => {
			setState((current) => ({
				...current,
				empire,
				dock: "empire",
				subject: 0,
				system: -1,
				colony: -1,
				selectedRow: "",
			}))
		},
		[],
	)

	const setFog = useCallback(
		(next: boolean) => {
			setViewer(next ? state.empire : null)
			send({
				type: "set-view",
				view: next ? { kind: "empire", empire: state.empire } : { kind: "all" },
			})
		},
		[send, state.empire],
	)

	const selectRow = useCallback(
		({ row }: SelectParams) =>
			setState((current) => {
				const target = SELECTION.targetOf({ id: row.id, system: row.system })
				return {
					...current,
					...target,
					empire: viewer ?? current.empire,
					selectedRow: row.id,
					focus: focusOn(row.system, current),
				}
			}),
		[focusOn, viewer],
	)

	const selectSystem = useCallback(
		(system: number) =>
			setState((current) => ({
				...current,
				dock: "system",
				subject: system,
				system,
				colony: -1,
				selectedRow: "",
			})),
		[],
	)

	const goHome = useCallback(
		() => selectSystem(map.homes[state.empire]!),
		[selectSystem, map, state.empire],
	)

	const back = useCallback(
		() =>
			setState((current) => ({ ...current, dock: null, colony: -1 })),
		[],
	)

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || event.defaultPrevented) return
			if (
				event.target instanceof HTMLInputElement ||
				event.target instanceof HTMLTextAreaElement ||
				event.target instanceof HTMLSelectElement
			)
				return
			back()
		}
		window.addEventListener("keydown", onKey)
		return () => window.removeEventListener("keydown", onKey)
	}, [back])

	const selectWar = useCallback(
		(war: number) =>
			setState((current) => ({ ...current, dock: "wars", subject: war })),
		[],
	)

	return {
		...state,
		viewer,
		fogged: viewer !== null,
		openDock,
		closeDock,
		selectEmpire,
		selectRow,
		selectSystem,
		goHome,
		back,
		selectWar,
		setFog,
	}
}
