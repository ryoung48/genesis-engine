import React from "react"
import type { ExplainRequest } from "@/model/starreach/explain/types"
import { FloatingTooltip } from "@/ui/components/composites/FloatingTooltip"
import { uiStarreach } from "@/ui/components/tokens"
import { FORMAT } from "@/ui/starreach/format"
import type { ExplainSource } from "@/ui/starreach/types"
import { CELLS } from "@/model/starreach/panels/cells"
import { TEXT } from "@/model/shared/text"

interface ExplainValueProps {
	text: string
	request: ExplainRequest
	source: ExplainSource
}

function sameRequest(a: ExplainRequest, b: ExplainRequest): boolean {
	return JSON.stringify({ scope: a.scope, key: a.key }) === JSON.stringify({ scope: b.scope, key: b.key })
}

export const ExplainValue: React.FC<ExplainValueProps> = ({ text, request, source }) => {
	const answer = source.answer !== null && sameRequest(source.answer, request) ? source.answer : null
	const content = (
		<div className="flex min-w-40 flex-col gap-0.5">
			<span className="font-semibold text-slate-700">{request.key.startsWith("income:") ? CELLS.resource(request.key.slice(7)) + " income" : TEXT.words(request.key)}</span>
			{answer === null ? <span>Loading</span> : null}
			{answer?.lines.map((line) => (
				<div key={`${line.kind}|${line.source}`} className={uiStarreach.tooltip.line}>
					<span className={uiStarreach.tooltip.source}>{line.source}</span>
					<span className={uiStarreach.tooltip.value}>{FORMAT.explainLine({ line })}</span>
				</div>
			))}
			{answer === null ? null : (
				<div className={uiStarreach.tooltip.line}>
					<span className={uiStarreach.tooltip.source}>Total</span>
					<span className={uiStarreach.tooltip.value}>{CELLS.number(answer.total)}</span>
				</div>
			)}
		</div>
	)
	return (
		<FloatingTooltip content={content}>
			<span className={uiStarreach.tooltip.explained} onMouseEnter={() => source.ask(request)}>
				{text}
			</span>
		</FloatingTooltip>
	)
}
