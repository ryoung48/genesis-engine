import { EntityChip } from "@/ui/components/composites/EntityChip"
import { WikiPageHeader } from "@/ui/components/composites/WikiPageHeader"
import { uiTokens } from "@/ui/components/tokens"
import type {
	LocationFollowersRowProps,
	LocationWikiPageProps,
} from "@/ui/wiki/location/types"
import { GpsFocusButton, renderStatGrid } from "@/ui/wiki/shared/ui-atoms"
import { WikiSection } from "@/ui/wiki/shared/WikiTimeline"

function FollowersRow({ label, followers }: LocationFollowersRowProps) {
	return (
		<>
			<span className={`${uiTokens.type.caption} ${uiTokens.text.subtle}`}>
				{label}
			</span>
			<div className={`flex flex-wrap gap-x-3 ${uiTokens.wiki.body}`}>
				{followers.map((group) => (
					<EntityChip
						key={group.name}
						name={group.name}
						color={group.color}
						onClick={group.onClick}
					/>
				))}
			</div>
		</>
	)
}

export function LocationWikiPage({ location }: LocationWikiPageProps) {
	const { owner } = location
	return (
		<div className={uiTokens.wiki.page}>
			<WikiPageHeader
				title={location.title}
				back={location.back}
				meta={
					<>
						<span>{location.type}</span>
						<span>·</span>
						<EntityChip
							name={`${location.province.name} province`}
							color={null}
							onClick={location.province.onClick}
						/>
						<span>·</span>
						{owner ? (
							<EntityChip
								name={owner.name}
								color={owner.color}
								onClick={() => location.onSelectNation(owner.id)}
							/>
						) : (
							<span>Unowned</span>
						)}
					</>
				}
				metaAction={<GpsFocusButton onClick={location.onFocus} />}
			/>
			<WikiSection title="Why">
				<p className={uiTokens.wiki.body}>{location.why}</p>
			</WikiSection>
			<WikiSection title="Population">
				<p className={uiTokens.wiki.body}>
					{location.population > 0
						? location.population.toLocaleString()
						: "Nobody lives here"}
				</p>
			</WikiSection>
			{location.population > 0 ? (
				<WikiSection title="Demographics">
					<div className={uiTokens.wiki.stats}>
						<FollowersRow label="Religions" followers={location.religions} />
						<FollowersRow label="Cultures" followers={location.cultures} />
					</div>
				</WikiSection>
			) : null}
			<WikiSection title="Land">
				<div className="grid grid-cols-2 gap-x-3 gap-y-1">
					{renderStatGrid(location.land)}
				</div>
			</WikiSection>
		</div>
	)
}
