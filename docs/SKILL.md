# Excalidraw MCP — Agent Guide

How an LLM should drive Excalidraw boards in Obsidian through this MCP server.
Tools appear to you as `excalidraw.*` (e.g. `addRect`, `connectObjects`, `eaScript`).

## Mental model

```
you (LLM) ──MCP──▶ server.js ──HTTP :14790──▶ Obsidian plugin ──▶ ExcalidrawAutomate ──▶ board
```

- The plugin draws on the **active Excalidraw view** in Obsidian. The user must have
  an Excalidraw drawing open.
- Coordinates are scene coordinates: `x, y` is the **top-left** of a shape, `width`/`height`
  in pixels. X grows right, Y grows down.
- Element creation tools **return the new element `id`**. Keep ids to connect / edit later.

## Recommended workflow

1. **Target the board**: call `setView` with `{ "target": "active" }` once at the start
   (or `"first"` for the first open Excalidraw view). Without this, reads can come back
   empty and edits may not land.
2. **Inspect** what's there with `getElements` (use filters/fields to keep it small).
3. **Create / connect / edit**. Use returned ids.
4. **Verify** with `getElements` again if needed.

## Creating elements

- `addRect` / `addEllipse` / `addDiamond` — `{ x, y, width, height, text?, backgroundColor?, strokeColor?, strokeWidth?, link? }`.
  If `text` is given it becomes a **bound, centred label** (it stays inside and moves with the shape).
- `addText` — free text `{ x, y, text, fontSize?, textAlign? }`.
- `addLine` — `{ points?: [[x,y],…] }` or `{ x1,y1,x2,y2 }`.
- `buildDiagram` — many blocks + connections in one call:
  `{ blocks: [{ text, x, y, width?, height?, backgroundColor? }…], connections: [{ from, to, elbowed? }…] }`.
  `from`/`to` are block **index** (`"0"`) or block **text**.

## Arrows (important)

Two ways:

- **`connectObjects`** — bound arrow between two elements. This is what you usually want.
  `{ objectA, objectB, connectionA?, connectionB?, endArrowHead?, startArrowHead?, elbowed?, strokeColor?, strokeWidth?, padding?, startBindMode?, endBindMode? }`
  - `connectionA` / `connectionB` = `left | right | top | bottom | center`. These **pin the
    arrow to that side** of the element (via fixedPoint). Omit them for automatic routing.
  - `elbowed: true` → right-angle routing; most reliable for keeping a fixed side.
  - Arrowheads: `arrow | bar | circle | circle_outline | triangle | triangle_outline | diamond | diamond_outline | none`.
- **`addArrow`** — by coordinates `{ x1,y1,x2,y2 }` (unbound), or bound with `{ fromId, toId, fromSide?, toSide? }`.

Dash style / colour / width of an existing arrow: set via `updateElement`
(`strokeStyle: solid|dashed|dotted`, `strokeColor`, `strokeWidth`).

## Reading & searching

- `getElements` — `{ type?, ids?, textContains?, fields?, includeText? }`.
  - `type`: `"arrow"` or `["rectangle","ellipse"]` — e.g. *"all arrows"*.
  - `fields`: return only these (e.g. `["id","type","backgroundColor","angle"]`); omit for full data.
  - `includeText: true` attaches each shape's bound label text.
- `getElement` — one element (full) by id.
- `searchElements` — `{ query }` — find elements whose text contains the substring.

## Editing & structure

- `updateElement` — `{ id, …any of: x, y, width, height, angle, backgroundColor, strokeColor,
  strokeWidth, strokeStyle, fillStyle, roughness, opacity, roundness, text, fontSize,
  textAlign, link, locked, groupIds, frameId }`. Send only what changes. Changing `text`
  on a shape updates its bound label.
- `deleteElement` `{ id }` (also removes the shape's bound text) / `clearBoard`.
- Grouping, z-order, selection, area queries, cloning → use the generic tools below
  (`addToGroup`, `moveViewElementToZIndex`, `selectElementsInView`, `getElementsInArea`).

## Styling cheatsheet

`backgroundColor`, `strokeColor` (`#hex`) · `fillStyle`: `hachure | cross-hatch | solid` ·
`strokeStyle`: `solid | dashed | dotted` · `strokeWidth` · `roughness` (0 clean … 2 sketchy) ·
`opacity` 0–100 · `roundness` `{type:3}` rounded / `null` sharp · `angle` (radians).

## Full access — the escape hatch

Anything not covered by a dedicated tool (images, frames, Mermaid, groups, z-order,
export, geometry helpers, …) is reachable directly:

- `eaMethods` — list every available `ExcalidrawAutomate` method + style keys. Call this
  first when you need something exotic.
- `eaCall` — `{ method, args?, commit?, loadView? }` — invoke one EA method.
- `eaScript` — `{ code, commit?, loadView? }` — run JS with `ea`, `view` (current elements)
  and `plugin` in scope; `return` a value. Example:
  `"const id = ea.addImage(100,100,'attachment.png'); return id;"`.

Notes: by default both run after loading the board into EA (`loadView`) and commit changes
(`commit`). Set `commit:false` for read-only scripts.

## Gotchas

- Drawing does nothing → no Excalidraw board is open/active, or `setView` wasn't called.
- The board file (`*.excalidraw.md`) must **never** be edited directly — always go through
  these tools.
- Bound labels are handled for you by `addRect`/`buildDiagram`; don't add separate floating
  text for shape labels.
