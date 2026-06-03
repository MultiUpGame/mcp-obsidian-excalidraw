# Excalidraw MCP — Examples

Natural-language request → tool calls. Open an Excalidraw board first; the model
typically calls `setView {target:"active"}` once before drawing.

## A labelled box
> "Add a blue box 'Login' at 100,100."
```json
addRect { "x":100, "y":100, "width":180, "height":70, "text":"Login", "backgroundColor":"#a5d8ff" }
```

## A flow in one call
> "Diagram: Frontend → Backend → Database, connected."
```json
buildDiagram {
  "blocks": [
    { "text":"Frontend", "x":100, "y":100, "backgroundColor":"#a5d8ff" },
    { "text":"Backend",  "x":100, "y":230, "backgroundColor":"#b2f2bb" },
    { "text":"Database", "x":100, "y":360, "backgroundColor":"#ffec99" }
  ],
  "connections": [ { "from":"0", "to":"1" }, { "from":"Backend", "to":"Database" } ]
}
```

## A side-pinned, styled arrow
> "Red dashed arrow from the right of box A to the left of box B, triangle head."
```json
connectObjects {
  "objectA":"<idA>", "connectionA":"right",
  "objectB":"<idB>", "connectionB":"left",
  "endArrowHead":"triangle", "strokeColor":"#e03131", "elbowed":true
}
```
Then make it dashed:
```json
updateElement { "id":"<arrowId>", "strokeStyle":"dashed", "strokeWidth":3 }
```

## Read & filter
> "List all arrows with their colours."
```json
getElements { "type":"arrow", "fields":["id","strokeColor","strokeStyle","endArrowhead"] }
```
> "Find the box that says 'Database'."
```json
searchElements { "query":"Database" }
```

## Edit
> "Make the Backend box green and rename it to 'API'."
```json
updateElement { "id":"<idBackend>", "backgroundColor":"#69db7c", "text":"API" }
```
> "Rotate it slightly and move it right."
```json
updateElement { "id":"<idBackend>", "angle":0.15, "x":320 }
```

## Structure
> "Group these three task cards."
```json
eaCall { "method":"addToGroup", "args":[["<id1>","<id2>","<id3>"]] }
```
> "Bring this badge to the front."
```json
eaCall { "method":"moveViewElementToZIndex", "args":["<id>", 999] }
```

## Anything else (escape hatch)
> "Export the board to a PNG file in the vault."
```json
eaScript {
  "commit": false,
  "code": "const png = await ea.createPNG(null, 2); const ab = await png.arrayBuffer(); await plugin.app.vault.adapter.writeBinary('export.png', ab); return { bytes: ab.byteLength };"
}
```
> "What can Excalidraw do?" → discover the full API:
```json
eaMethods {}
```

## Zoom the view
> "Zoom to fit everything."
```json
eaCall { "method":"viewZoomToElements", "args":[false, []] }
```
