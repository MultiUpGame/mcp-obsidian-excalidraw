# Excalidraw MCP — Tool Reference

All tools are invoked over MCP. Required params are marked **bold**. Creation tools
return `{ success, id }`; reads return `{ success, elements|element }`.

## Shapes

### `addRect` / `addEllipse` / `addDiamond`
| param | type | notes |
|-------|------|-------|
| **x**, **y** | number | top-left corner |
| **width**, **height** | number | size in px |
| text | string | bound, centred label |
| backgroundColor | string | `#hex` |
| strokeColor | string | `#hex` |
| strokeWidth | number | |
| link | string | `[[WikiLink]]` or URL |

### `addText`
| param | type | notes |
|-------|------|-------|
| **x**, **y** | number | |
| **text** | string | |
| fontSize | number | |
| textAlign | `left\|center\|right` | |

### `addLine`
| param | type | notes |
|-------|------|-------|
| points | `[[x,y],…]` | explicit points |
| x1,y1,x2,y2 | number | shorthand for a 2-point line |
| strokeColor / strokeWidth / strokeStyle | | `strokeStyle`: `solid\|dashed\|dotted` |

## Arrows

### `connectObjects` — bound arrow between two elements
| param | type | notes |
|-------|------|-------|
| **objectA**, **objectB** | string | element ids |
| connectionA, connectionB | `left\|right\|top\|bottom\|center` | side to pin to; omit = auto routing |
| startArrowHead, endArrowHead | enum / null | `arrow\|bar\|circle\|circle_outline\|triangle\|triangle_outline\|diamond\|diamond_outline\|none` (default end = `arrow`) |
| elbowed | boolean | right-angle routing |
| strokeColor, strokeWidth | | |
| padding | number | gap from element edge |
| startBindMode, endBindMode | `orbit\|inside` | |

### `addArrow`
| param | type | notes |
|-------|------|-------|
| fromId, toId | string | bind between elements (delegates to `connectObjects`) |
| fromSide, toSide | side enum | when bound |
| x1,y1,x2,y2 *or* points | number / `[[x,y],…]` | unbound arrow by coordinates |
| startArrowhead, endArrowhead, elbowed | | |

## Read & search

### `getElements`
| param | type | notes |
|-------|------|-------|
| type | string \| string[] | filter by element type(s) |
| ids | string[] | only these ids |
| textContains | string | only elements whose (bound) text contains this |
| fields | string[] | return only these fields; omit = full element |
| includeText | boolean | attach bound label text |

### `getElement` `{ id, fields? }` · `searchElements` `{ query }`

## Edit & remove

### `updateElement` — send `id` + only the props to change
`x, y, width, height, angle, backgroundColor, strokeColor, strokeWidth, strokeStyle,
fillStyle, roughness, opacity, roundness ({type,value?}), text, fontSize, fontFamily,
textAlign, verticalAlign, link, locked, groupIds, frameId, index`

### `deleteElement` `{ id }` · `clearBoard {}` · `setView { target: "active"|"first" }`

### `buildDiagram`
`{ blocks: [{ text, x, y, width?, height?, backgroundColor?, link? }…],
   connections?: [{ from, to, elbowed? }…] }` — `from`/`to` = block index (`"0"`) or text.

## Generic (full ExcalidrawAutomate access)

### `eaMethods {}`
Returns `{ methods: [...], styleKeys: [...] }` — the full EA API surface.

### `eaCall`
| param | type | notes |
|-------|------|-------|
| **method** | string | EA method name, e.g. `addImage` |
| args | any[] | positional args |
| commit | boolean | commit to board after (default true) |
| loadView | boolean | load board into EA first (default true) |

### `eaScript`
| param | type | notes |
|-------|------|-------|
| **code** | string | async JS body; `ea`, `view`, `plugin` in scope; `return` a value |
| commit | boolean | default true |
| loadView | boolean | default true |

## Value cheatsheet
- `fillStyle`: `hachure \| cross-hatch \| solid`
- `strokeStyle`: `solid \| dashed \| dotted`
- `roughness`: `0` (clean) … `2` (sketchy)
- `roundness`: `{ "type": 3 }` rounded · `null` sharp
- `opacity`: `0`–`100` · `angle`: radians
- colors: `#rrggbb`
