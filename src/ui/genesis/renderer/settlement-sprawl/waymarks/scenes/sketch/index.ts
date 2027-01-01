import type {
	Scene,
	SceneSketch,
} from "@/ui/genesis/renderer/settlement-sprawl/waymarks/scenes/types"

/** Every prop is its drawing, its size and its foot, in house widths. */
const of = ({
	props,
	walls = [],
	wall = "yardWall",
	width,
	height,
}: SceneSketch): Scene => ({
	props: props.map(([kind, size, x, y]) => ({ kind, size, foot: [x, y] })),
	walls,
	wall,
	width,
	height,
})

export const SCENE_SKETCH = { of }
