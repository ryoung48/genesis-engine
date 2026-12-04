import type { WeatherIconProps } from "@/ui/components/primitives/icons/types"
import { WEATHER_ICON_PATHS } from "@/ui/components/primitives/icons/weather-icon-paths"
import { uiTokens } from "@/ui/components/tokens"

export function WeatherIcon({ name, ...props }: WeatherIconProps) {
	return (
		<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
			{name === "lunar-eclipse" || name === "solar-eclipse" ? (
				<>
					{name === "solar-eclipse" && (
						<circle
							cx="12"
							cy="12"
							r="10.75"
							fill="none"
							strokeWidth="0.75"
							className={uiTokens.weather.eclipseOutline}
						/>
					)}
					<circle
						cx="12"
						cy="12"
						r="10"
						strokeWidth="1.5"
						className={uiTokens.weather.eclipseIcon[name]}
					/>
				</>
			) : (
				<path d={WEATHER_ICON_PATHS[name]} />
			)}
		</svg>
	)
}
