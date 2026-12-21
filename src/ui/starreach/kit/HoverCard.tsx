import { type KeyboardEvent, type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"

type Anchor = HTMLElement | SVGElement

export type HoverTrigger = {
	ref: (node: Anchor | null) => void
	"aria-expanded": boolean
	"aria-controls": string | undefined
	onMouseEnter: () => void
	onMouseLeave: () => void
	onFocus: () => void
	onBlur: () => void
	onClick: () => void
	onKeyDown: (event: KeyboardEvent) => void
}

interface HoverCardProps {
	label: string
	heading: ReactNode
	hint: string
	trigger: (props: HoverTrigger) => ReactNode
	children: (card: RefObject<HTMLDivElement | null>) => ReactNode
}

export function HoverCard({ label, heading, hint, trigger, children }: HoverCardProps) {
	const id = useId()
	const anchor = useRef<Anchor | null>(null)
	const attach = useRef((node: Anchor | null) => {
		anchor.current = node
	})
	const card = useRef<HTMLDivElement>(null)
	const timer = useRef<number | undefined>(undefined)
	const [mode, setMode] = useState<"hover" | "pinned" | null>(null)
	const open = mode !== null
	const cancel = () => window.clearTimeout(timer.current)
	const show = () => {
		cancel()
		setMode((current) => current ?? "hover")
	}
	const leave = () => {
		cancel()
		timer.current = window.setTimeout(() => {
			if (!card.current?.contains(document.activeElement) && !anchor.current?.matches(":focus-visible"))
				setMode((current) => current === "pinned" ? current : null)
		}, 280)
	}

	useLayoutEffect(() => {
		if (!open) return
		const place = () => {
			const panel = card.current
			if (!anchor.current || !panel) return
			const rect = anchor.current.getBoundingClientRect()
			const gap = 8
			const left = rect.left - panel.offsetWidth - gap
			panel.style.left = Math.max(gap, left >= gap ? left : Math.min(rect.right + gap, innerWidth - panel.offsetWidth - gap)) + "px"
			panel.style.top = Math.max(gap, Math.min(rect.top + (rect.height - panel.offsetHeight) / 2, innerHeight - panel.offsetHeight - gap)) + "px"
		}
		place()
		window.addEventListener("resize", place)
		window.addEventListener("scroll", place, true)
		return () => {
			window.removeEventListener("resize", place)
			window.removeEventListener("scroll", place, true)
		}
	})

	useEffect(() => {
		if (!open) return
		const outside = (event: PointerEvent) => {
			const target = event.target as Node
			if (!anchor.current?.contains(target) && !card.current?.contains(target)) setMode(null)
		}
		const dismiss = (event: globalThis.KeyboardEvent) => {
			if (event.key !== "Escape") return
			event.preventDefault()
			if (card.current?.contains(document.activeElement)) anchor.current?.focus()
			setMode(null)
		}
		document.addEventListener("pointerdown", outside)
		document.addEventListener("keydown", dismiss)
		return () => {
			window.clearTimeout(timer.current)
			document.removeEventListener("pointerdown", outside)
			document.removeEventListener("keydown", dismiss)
		}
	}, [open])

	return (
		<>
			{trigger({
				ref: attach.current,
				"aria-expanded": open,
				"aria-controls": open ? id : undefined,
				onMouseEnter: show,
				onMouseLeave: leave,
				onFocus: show,
				onBlur: leave,
				onClick: () => setMode(mode === "pinned" ? null : "pinned"),
				onKeyDown: (event) => {
					if (event.key === "Tab" && !event.shiftKey && card.current) {
						event.preventDefault()
						card.current.querySelector("button")?.focus()
					}
				},
			})}
			{open && createPortal(
				<div id={id} role="dialog" aria-label={label} ref={card}
					onMouseEnter={cancel} onMouseLeave={leave} onFocus={cancel} onBlur={leave}
					className="sr-hover-card fixed z-40 flex max-h-[90dvh] w-72 max-w-[95vw] flex-col gap-2 overflow-auto rounded-xl border border-slate-600 bg-slate-950 text-xs text-slate-200 shadow-xl">
					<div className="flex items-start justify-between gap-2">
						<div>{heading}</div>
						<button type="button" aria-label={"Close " + label} className="cursor-pointer px-1 text-base" onClick={() => {
							anchor.current?.focus()
							setMode(null)
						}}>×</button>
					</div>
					{children(card)}
					<span className="text-slate-400">{mode === "pinned" ? "Pinned · Esc to close" : hint}</span>
				</div>, document.body)}
		</>
	)
}
