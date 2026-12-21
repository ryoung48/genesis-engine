import React from "react"
import { RNG } from "@/model/shared/random/rng"
const stars = RNG.createStringRng({ seed: "orbit" })
const sky = Array.from({ length: 1700 }, () => ({
	x: stars.random() * 1600,
	y: stars.random() * 1000,
	r: 0.3 + stars.random() ** 5 * 1.25,
	opacity: 0.18 + stars.random() * 0.76,
}))

export const Sky = React.memo(() => (
	<svg
		className="sr-sky"
		viewBox="0 0 1600 1000"
		preserveAspectRatio="xMidYMid slice"
		aria-hidden="true"
	>
		{sky.map((star) => (
			<circle
				key={star.x}
				cx={star.x}
				cy={star.y}
				r={star.r}
				opacity={star.opacity}
			/>
		))}
	</svg>
))
