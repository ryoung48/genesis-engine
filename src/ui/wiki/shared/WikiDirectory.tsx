import { EntityChip } from "@/ui/components/composites/EntityChip"
import { EmptyState } from "@/ui/components/primitives/EmptyState"
import { uiTokens } from "@/ui/components/tokens"
import type { WikiDirectoryProps } from "@/ui/wiki/shared/types"
import { WikiEmblem } from "@/ui/wiki/shared/WikiEmblem"
import { WikiSection } from "@/ui/wiki/shared/WikiTimeline"

export function WikiDirectory({
	title,
	entries,
	emblem,
	emptyMessage,
}: WikiDirectoryProps) {
	return (
		<WikiSection title={title} meta={entries.length || undefined}>
			{entries.length > 0 ? (
				<ul className={uiTokens.wiki.entityList}>
					{entries.map(({ key, ...entry }) => (
						<li key={key}>
							<EntityChip
								{...entry}
								leading={
									emblem ? (
										<WikiEmblem
											size="inline"
											kind={emblem}
											name={entry.name}
											color={entry.color}
										/>
									) : undefined
								}
							/>
						</li>
					))}
				</ul>
			) : (
				<EmptyState message={emptyMessage} centered={false} />
			)}
		</WikiSection>
	)
}
