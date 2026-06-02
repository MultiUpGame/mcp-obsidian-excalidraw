import resolve from "@rollup/plugin-node-resolve";
import commonjs from "@rollup/plugin-commonjs";
import typescript from "@rollup/plugin-typescript";

// Збирає плагін з main.ts прямо в main.js у корені папки плагіна —
// саме звідти Obsidian завантажує плагін (поле "main" у manifest.json він ігнорує).
export default {
  input: "plugin/mcp-obsidian-excalidraw/main.ts",
  output: {
    file: "plugin/mcp-obsidian-excalidraw/main.js",
    format: "cjs",
    exports: "default",
    sourcemap: false,
  },
  external: [
    "obsidian",
    "electron",
    "@codemirror/autocomplete",
    "@codemirror/collab",
    "@codemirror/commands",
    "@codemirror/language",
    "@codemirror/lint",
    "@codemirror/search",
    "@codemirror/state",
    "@codemirror/view",
    "@lezer/common",
    "@lezer/highlight",
    "@lezer/lr",
  ],
  plugins: [
    resolve({ browser: true }),
    commonjs(),
    typescript({ tsconfig: "./tsconfig.json" }),
  ],
};
