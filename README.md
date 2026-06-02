# MCP Obsidian Excalidraw

Let an LLM **draw on Excalidraw boards inside Obsidian** through the
[Model Context Protocol](https://modelcontextprotocol.io).

This is **two pieces that talk to each other**:

```
LLM client (Claude Desktop / Claude Code / Qwen / any MCP client)
      │  MCP protocol (stdio)
      ▼
server.js  ──►  MCP server: exposes tools (addRect, buildDiagram, …)
      │  HTTP POST  →  http://localhost:14790/api
      ▼
Obsidian plugin "MCP Obsidian Excalidraw"
      │  ExcalidrawAutomate API
      ▼
the open Excalidraw board
```

The MCP server has **no intelligence of its own** — it only declares the tools to
the LLM and forwards each call to the Obsidian plugin, which does the actual drawing.

## Requirements

- [Obsidian](https://obsidian.md) (desktop only).
- The [Excalidraw plugin](https://github.com/zsviczian/obsidian-excalidraw-plugin)
  installed and enabled (this bridge uses its `ExcalidrawAutomate` API).
- [Node.js](https://nodejs.org) 18+ for the MCP server.
- An MCP-capable LLM client.

## Install

### 1. Install the Obsidian plugin (manual, for now)

Copy the folder `plugin/mcp-obsidian-excalidraw/` (it contains `manifest.json` and
`main.js`) into your vault:

```
<your-vault>/.obsidian/plugins/mcp-obsidian-excalidraw/
```

Then in Obsidian: **Settings → Community plugins** → turn off Restricted mode →
enable **"MCP Obsidian Excalidraw"**. You should see a notice that it started on
port `14790`.

> The plugin loads the prebuilt `main.js`. You don't need Node for the plugin —
> only for the MCP server below.

### 2. Install the MCP server

```bash
npm install
```

### 3. Register the server in your MCP client

Point your client at `server.js`. Example (generic `mcpServers` config used by
Claude Desktop, Qwen, and others):

```json
{
  "mcpServers": {
    "excalidraw": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-obsidian-excalidraw/server.js"]
    }
  }
}
```

For Claude Code:

```bash
claude mcp add excalidraw -- node /absolute/path/to/mcp-obsidian-excalidraw/server.js
```

The client launches the server automatically over stdio, so you don't run it by
hand — but you can test it with `npm start`.

## Usage

1. Open Obsidian with an Excalidraw board open and the bridge enabled.
2. In your LLM client, just ask in natural language, e.g.
   *"Build a diagram with three blocks Frontend, Backend, Database and connect them."*
   The model picks the right tool and parameters on its own.

See [`docs/SKILL.md`](docs/SKILL.md), [`docs/REFERENCE.md`](docs/REFERENCE.md) and
[`docs/EXAMPLES.md`](docs/EXAMPLES.md) for a full agent-facing guide and examples.

## Tools

| Tool | Description |
|------|-------------|
| `addRect` | Rectangle with optional bound text |
| `addText` | Text element |
| `addEllipse` | Ellipse / circle |
| `addDiamond` | Diamond |
| `addArrow` | Arrow between points or bound to elements |
| `connectObjects` | Bound arrow between two elements |
| `updateElement` | Change properties of an existing element |
| `deleteElement` | Delete an element |
| `getElements` | List all elements |
| `getElement` | Get one element by id |
| `searchElements` | Find elements by their text |
| `buildDiagram` | Build a multi-block diagram with connections in one call |
| `clearBoard` | Delete everything on the board |
| `setView` | Choose the target board (`first` / `active`) |

## Ports

| Component | Port | Purpose |
|-----------|------|---------|
| Obsidian bridge | `14790` | HTTP API the MCP server posts to |
| MCP server | `14791` | Vestigial HTTP health check (not used for commands) |

## Security note

⚠️ The plugin currently opens an **unauthenticated HTTP server on port 14790 with
`Access-Control-Allow-Origin: *`**. Anything on your machine (or local network)
can send it commands, including `clearBoard`. Treat this as a local dev tool. A
proper fix (bind to `127.0.0.1` + a shared token) is recommended before relying
on it — and is required to pass the Obsidian community-plugin review.

## Build from source

The plugin's `main.js` is prebuilt and committed for manual install. To rebuild
it from `plugin/mcp-obsidian-excalidraw/main.ts`:

```bash
npm install
npm run build      # rollup → plugin/mcp-obsidian-excalidraw/main.js
```

## License

MIT — see [LICENSE](LICENSE).
