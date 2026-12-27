import { EntityChip } from "@/ui/components/composites/EntityChip"
import { WeatherSummary } from "@/ui/components/composites/WeatherSummary"
import { WikiPageHeader } from "@/ui/components/composites/WikiPageHeader"
import { Surface } from "@/ui/components/primitives/Surface"
import { uiTokens } from "@/ui/components/tokens"
import { WEATHER_DISPLAY } from "@/ui/genesis/shared/weather-display"
import { ProvinceEconomySection } from "@/ui/wiki/province/ProvinceEconomySection"
import { ProvinceLinkRow } from "@/ui/wiki/province/ProvinceLinkRow"
import type { ProvinceWikiPageProps } from "@/ui/wiki/province/types"
import { GpsFocusButton, renderStatGrid } from "@/ui/wiki/shared/ui-atoms"
import { WikiSection } from "@/ui/wiki/shared/WikiTimeline"

export function ProvinceWikiPage({ province, weather }: ProvinceWikiPageProps) {
	const owner = province.owner
	const weatherDisplay =
		!weather.annual && weather.snapshot
			? WEATHER_DISPLAY.present({
					snapshot: weather.snapshot,
					unitSystem: weather.unitSystem,
					dateLabel: weather.dateLabel,
				})
			: null
	return (
		<div className={uiTokens.wiki.page}>
			<WikiPageHeader
				title={province.title}
				back={{ label: province.planetTitle, onClick: province.onBack }}
				meta={
					<>
						<span>Province {province.sourceId ?? province.province}</span>
						<span>·</span>
						{owner ? (
							<EntityChip
								name={owner.name}
								color={owner.color}
								onClick={() => province.onSelectNation(owner.id)}
							/>
						) : (
							<span>Unowned</span>
						)}
					</>
				}
				metaAction={<GpsFocusButton onClick={province.onFocus} />}
			/>
			<Surface tone="panelMuted" radius="xl" className="px-3 py-2">
				<div className="grid grid-cols-2 gap-x-3 gap-y-1">
					{renderStatGrid(province.stats)}
				</div>
			</Surface>
			<WikiSection title="Society">
				{province.societyAvailable ? (
					<div className={uiTokens.wiki.stats}>
						{renderStatGrid(province.societyStats)}
						{province.societyLinks.map((link) => (
							<ProvinceLinkRow key={link.label} {...link} />
						))}
					</div>
				) : (
					<p className={uiTokens.wiki.note}>
						Historical society data unavailable
					</p>
				)}
			</WikiSection>
			{province.economy ? (
				<WikiSection title="Economy">
					<ProvinceEconomySection economy={province.economy} />
				</WikiSection>
			) : null}
			{province.places.length > 0 ? (
				<WikiSection title="Places">
					<div className={uiTokens.wiki.stats}>
						{province.places.map((place) => (
							<ProvinceLinkRow key={place.title} {...place} />
						))}
					</div>
				</WikiSection>
			) : null}
			<WikiSection
				title="Weather"
				meta={weatherDisplay?.time ?? weather.dateLabel}
			>
				<WeatherSummary {...weather} />
			</WikiSection>
		</div>
	)
}
