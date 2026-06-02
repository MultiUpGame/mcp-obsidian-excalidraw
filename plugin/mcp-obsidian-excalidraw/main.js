'use strict';

var obsidian = require('obsidian');
var http = require('http');

function _interopNamespaceDefault(e) {
    var n = Object.create(null);
    if (e) {
        Object.keys(e).forEach(function (k) {
            if (k !== 'default') {
                var d = Object.getOwnPropertyDescriptor(e, k);
                Object.defineProperty(n, k, d.get ? d : {
                    enumerable: true,
                    get: function () { return e[k]; }
                });
            }
        });
    }
    n.default = e;
    return Object.freeze(n);
}

var http__namespace = /*#__PURE__*/_interopNamespaceDefault(http);

/******************************************************************************
Copyright (c) Microsoft Corporation.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
***************************************************************************** */
/* global Reflect, Promise, SuppressedError, Symbol, Iterator */


function __rest(s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
}

function __awaiter(thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
}

typeof SuppressedError === "function" ? SuppressedError : function (error, suppressed, message) {
    var e = new Error(message);
    return e.name = "SuppressedError", e.error = error, e.suppressed = suppressed, e;
};

const BRIDGE_PORT = 14790;
class ExcalidrawMCPBridgePlugin extends obsidian.Plugin {
    constructor() {
        super(...arguments);
        this.ea = null;
        this.httpServer = null;
    }
    onload() {
        return __awaiter(this, void 0, void 0, function* () {
            console.log("🔌 Excalidraw MCP Bridge загружается...");
            this.app.workspace.onLayoutReady(() => __awaiter(this, void 0, void 0, function* () {
                this.ea = window.ExcalidrawAutomate;
                if (!this.ea) {
                    console.error("❌ ExcalidrawAutomate не найден!");
                    new obsidian.Notice("Excalidraw MCP Bridge: Excalidraw не установлен!");
                    return;
                }
                console.log("✅ ExcalidrawAutomate подключен");
                this.startHttpServer();
            }));
        });
    }
    startHttpServer() {
        this.httpServer = http__namespace.createServer((req, res) => {
            const setHeaders = () => {
                res.setHeader("Access-Control-Allow-Origin", "*");
                res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
                res.setHeader("Access-Control-Allow-Headers", "Content-Type");
            };
            if (req.method === "OPTIONS") {
                setHeaders();
                res.writeHead(204);
                res.end();
                return;
            }
            if (req.url === "/health" && req.method === "GET") {
                setHeaders();
                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ status: "ok", eaConnected: !!this.ea }));
                return;
            }
            if (req.url === "/api" && req.method === "POST") {
                let body = "";
                req.on("data", (chunk) => { body += chunk; });
                req.on("end", () => __awaiter(this, void 0, void 0, function* () {
                    try {
                        const _a = JSON.parse(body), { action } = _a, params = __rest(_a, ["action"]);
                        const result = yield this.exec(action, params);
                        setHeaders();
                        res.writeHead(200, { "Content-Type": "application/json" });
                        res.end(JSON.stringify(result));
                    }
                    catch (e) {
                        setHeaders();
                        res.writeHead(500, { "Content-Type": "application/json" });
                        res.end(JSON.stringify({ success: false, error: e.message }));
                    }
                }));
                return;
            }
            res.writeHead(404);
            res.end("Not Found");
        });
        this.httpServer.listen(BRIDGE_PORT, () => {
            console.log(`🌐 MCP Bridge: порт ${BRIDGE_PORT}`);
            new obsidian.Notice(`Excalidraw MCP Bridge запущен (порт ${BRIDGE_PORT})`);
        });
    }
    exec(action, p) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.ea)
                return { success: false, error: "EA не подключен" };
            const fn = this[action];
            if (!fn)
                return { success: false, error: `Неизвестное: ${action}` };
            try {
                return yield fn.call(this, p);
            }
            catch (e) {
                return { success: false, error: e.message };
            }
        });
    }
    getState() {
        var _a, _b;
        const els = ((_b = (_a = this.ea).getViewElements) === null || _b === void 0 ? void 0 : _b.call(_a)) || [];
        return { success: true, elements: els.filter((e) => !e.isDeleted) };
    }
    addRect(p) {
        const id = this.uid();
        const w = p.width || 150, h = p.height || 60;
        const rect = this.makeEl("rectangle", p.x, p.y, w, h);
        rect.backgroundColor = p.backgroundColor || "#74c0fc";
        rect.strokeColor = p.strokeColor || "#1e1e1e";
        rect.strokeWidth = p.strokeWidth || 2;
        rect.roundness = { type: 3, value: 12 };
        rect.boundElements = [];
        if (p.text) {
            const tid = this.uid();
            rect.boundElements.push({ type: "text", id: tid });
            this.ea.addElementsToView([this.makeText(tid, p.x, p.y, w, p.text, id)], false, false);
        }
        this.ea.addElementsToView([rect], false, false);
        this.ea.addElementsToView(false, true);
        return { success: true, id };
    }
    addText(p) {
        const id = this.uid();
        const fs = p.fontSize || 20;
        const el = this.makeText(id, p.x, p.y, p.text.length * fs * 0.6, p.text, null);
        el.fontSize = fs;
        el.textAlign = p.textAlign || "left";
        this.ea.addElementsToView([el], false, true);
        return { success: true, id };
    }
    addEllipse(p) {
        const id = this.uid();
        const el = this.makeEl("ellipse", p.x, p.y, p.width || 80, p.height || 80);
        el.backgroundColor = p.backgroundColor || "#40c057";
        el.roundness = { type: 2 };
        this.ea.addElementsToView([el], false, true);
        return { success: true, id };
    }
    addDiamond(p) {
        const id = this.uid();
        const el = this.makeEl("diamond", p.x, p.y, p.width || 80, p.height || 60);
        el.backgroundColor = p.backgroundColor || "#fcc419";
        el.roundness = { type: 2 };
        this.ea.addElementsToView([el], false, true);
        return { success: true, id };
    }
    addArrow(p) {
        const id = this.uid();
        const els = this.allEls();
        let sx = p.x1 || 0, sy = p.y1 || 0, ex = p.x2 || 100, ey = p.y2 || 100;
        let sb = null, eb = null;
        if (p.fromId && p.toId) {
            const a = els.find((e) => e.id === p.fromId);
            const b = els.find((e) => e.id === p.toId);
            if (!a || !b)
                return { success: false, error: "Не найдены" };
            const ap = this.bp(a, p.fromSide || "right"), bpt = this.bp(b, p.toSide || "left");
            sx = ap.x;
            sy = ap.y;
            ex = bpt.x;
            ey = bpt.y;
            sb = { elementId: p.fromId, mode: "inside", fixedPoint: ap.fixed };
            eb = { elementId: p.toId, mode: "orbit", fixedPoint: bpt.fixed };
            if (a.boundElements)
                a.boundElements.push({ id, type: "arrow" });
            if (b.boundElements)
                b.boundElements.push({ id, type: "arrow" });
        }
        const arrow = this.makeEl("arrow", sx, sy, Math.abs(ex - sx), Math.abs(ey - sy));
        arrow.startBinding = sb;
        arrow.endBinding = eb;
        arrow.startArrowhead = null;
        arrow.endArrowhead = p.endArrowhead || "arrow";
        arrow.points = [[0, 0], [ex - sx, ey - sy]];
        arrow.roundness = { type: 2 };
        arrow.boundElements = [];
        arrow.elbowed = p.elbowed || false;
        this.ea.addElementsToView([arrow], false, true);
        return { success: true, id };
    }
    connectObjects(p) {
        const els = this.allEls();
        const a = els.find((e) => e.id === p.objectA);
        const b = els.find((e) => e.id === p.objectB);
        if (!a || !b)
            return { success: false, error: "Не найдены" };
        const id = this.uid();
        const ap = this.bp(a, p.connectionA), bpt = this.bp(b, p.connectionB);
        const arrow = this.makeEl("arrow", ap.x, ap.y, Math.abs(bpt.x - ap.x), Math.abs(bpt.y - ap.y));
        arrow.startBinding = { elementId: p.objectA, mode: "inside", fixedPoint: ap.fixed };
        arrow.endBinding = { elementId: p.objectB, mode: "orbit", fixedPoint: bpt.fixed };
        arrow.startArrowhead = p.startArrowHead || "none";
        arrow.endArrowhead = p.endArrowHead || "arrow";
        arrow.points = [[0, 0], [bpt.x - ap.x, bpt.y - ap.y]];
        arrow.roundness = { type: 2 };
        arrow.boundElements = [];
        this.ea.addElementsToView([arrow], false, true);
        if (a.boundElements)
            a.boundElements.push({ id, type: "arrow" });
        if (b.boundElements)
            b.boundElements.push({ id, type: "arrow" });
        return { success: true, id };
    }
    updateElement(p) {
        const els = this.allEls();
        const el = els.find((e) => e.id === p.id);
        if (!el)
            return { success: false, error: "Не найден" };
        if (p.x !== undefined)
            el.x = p.x;
        if (p.y !== undefined)
            el.y = p.y;
        if (p.width !== undefined)
            el.width = p.width;
        if (p.height !== undefined)
            el.height = p.height;
        if (p.backgroundColor)
            el.backgroundColor = p.backgroundColor;
        if (p.strokeColor)
            el.strokeColor = p.strokeColor;
        if (p.strokeWidth)
            el.strokeWidth = p.strokeWidth;
        if (p.opacity)
            el.opacity = p.opacity;
        if (p.link !== undefined) {
            el.link = p.link;
            el.hasTextLink = !!p.link;
        }
        if (p.text && el.boundElements) {
            for (const ref of el.boundElements) {
                if (ref.type === "text") {
                    const t = els.find((e) => e.id === ref.id);
                    if (t) {
                        t.text = p.text;
                        t.rawText = p.text;
                        t.originalText = p.text;
                        if (p.fontSize)
                            t.fontSize = p.fontSize;
                    }
                }
            }
        }
        this.ea.addElementsToView(false, true);
        return { success: true };
    }
    deleteElement(p) {
        const el = this.allEls().find((e) => e.id === p.id);
        if (!el)
            return { success: false, error: "Не найден" };
        el.isDeleted = true;
        this.ea.addElementsToView(false, true);
        return { success: true };
    }
    getElements(p) {
        const els = this.allEls().filter((e) => !e.isDeleted);
        const res = els.map((el) => {
            const item = { id: el.id, type: el.type, x: el.x, y: el.y, width: el.width, height: el.height };
            if (el.link) {
                item.link = el.link;
                item.hasTextLink = el.hasTextLink;
            }
            if (p.includeText && el.boundElements) {
                for (const ref of el.boundElements) {
                    if (ref.type === "text") {
                        const t = this.allEls().find((e) => e.id === ref.id);
                        if (t)
                            item.text = t.text;
                    }
                }
            }
            return item;
        });
        return { success: true, elements: res };
    }
    getElement(p) {
        const el = this.allEls().find((e) => e.id === p.id);
        if (!el || el.isDeleted)
            return { success: false, error: "Не найден" };
        return { success: true, element: el };
    }
    searchElements(p) {
        var _a;
        const results = [];
        for (const el of this.allEls()) {
            if (el.isDeleted || el.type !== "rectangle" || !el.boundElements)
                continue;
            for (const ref of el.boundElements) {
                if (ref.type === "text") {
                    const t = this.allEls().find((e) => e.id === ref.id);
                    if (t && ((_a = t.text) === null || _a === void 0 ? void 0 : _a.toLowerCase().includes(p.query.toLowerCase())))
                        results.push({ id: el.id, text: t.text });
                }
            }
        }
        return { success: true, elements: results };
    }
    buildDiagram(p) {
        return __awaiter(this, void 0, void 0, function* () {
            const ids = [];
            for (const b of p.blocks) {
                const id = this.uid();
                const rect = this.makeEl("rectangle", b.x, b.y, b.width || 150, b.height || 60);
                rect.backgroundColor = b.backgroundColor || "#74c0fc";
                rect.roundness = { type: 3, value: 12 };
                rect.boundElements = [];
                if (b.text) {
                    const tid = this.uid();
                    rect.boundElements.push({ type: "text", id: tid });
                    this.ea.addElementsToView([this.makeText(tid, b.x, b.y, rect.width, b.text, id)], false, false);
                }
                this.ea.addElementsToView([rect], false, false);
                ids.push(id);
            }
            if (p.connections) {
                for (const c of p.connections) {
                    const fid = this.resolve(c.from, ids, p.blocks);
                    const tid = this.resolve(c.to, ids, p.blocks);
                    if (fid && tid)
                        this.connectObjects({ objectA: fid, connectionA: "right", objectB: tid, connectionB: "left" });
                }
            }
            this.ea.addElementsToView(false, true);
            return { success: true, blockIds: ids };
        });
    }
    clearBoard() {
        for (const el of this.allEls())
            el.isDeleted = true;
        this.ea.addElementsToView(false, true);
        return { success: true };
    }
    setView(p) {
        var _a, _b;
        (_b = (_a = this.ea).setView) === null || _b === void 0 ? void 0 : _b.call(_a, p.target);
        return { success: true };
    }
    // --- helpers ---
    uid() { return Math.random().toString(36).substring(2, 10) + Date.now().toString(36); }
    allEls() { var _a, _b; return ((_b = (_a = this.ea).getViewElements) === null || _b === void 0 ? void 0 : _b.call(_a)) || []; }
    makeEl(type, x, y, w, h) {
        return {
            id: this.uid(), type, x, y, width: w, height: h, angle: 0,
            strokeColor: "#1e1e1e", backgroundColor: "#74c0fc", fillStyle: "solid",
            strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100,
            groupIds: [], frameId: null, index: "aZ", seed: Math.random() * 1e6 | 0,
            version: 1, versionNonce: Math.random() * 1e6 | 0, isDeleted: false,
            boundElements: [], updated: Date.now(), link: null, locked: false
        };
    }
    makeText(id, x, y, w, text, cid) {
        return {
            id, type: "text", x, y, width: w, height: 30, angle: 0,
            strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "solid",
            strokeWidth: 1, strokeStyle: "solid", roughness: 1, opacity: 100,
            groupIds: [], frameId: null, index: "aZV", roundness: null,
            seed: Math.random() * 1e6 | 0, version: 1, versionNonce: Math.random() * 1e6 | 0,
            isDeleted: false, boundElements: null, updated: Date.now(), locked: false, link: null, hasTextLink: false,
            text, rawText: text, fontSize: 16, fontFamily: 5, textAlign: "center", verticalAlign: "middle",
            containerId: cid, originalText: text, autoResize: true, lineHeight: 1.25
        };
    }
    bp(el, side) {
        const cx = el.x + el.width / 2, cy = el.y + el.height / 2;
        if (side === "left")
            return { x: el.x, y: cy, fixed: [0, 0.5] };
        if (side === "right")
            return { x: el.x + el.width, y: cy, fixed: [1, 0.5] };
        if (side === "top")
            return { x: cx, y: el.y, fixed: [0.5, 0] };
        if (side === "bottom")
            return { x: cx, y: el.y + el.height, fixed: [0.5, 1] };
        return { x: cx, y: cy, fixed: [0.5, 0.5] };
    }
    resolve(q, ids, blocks) {
        var _a;
        const i = parseInt(q);
        if (!isNaN(i) && i >= 0 && i < ids.length)
            return ids[i];
        for (let j = 0; j < blocks.length; j++)
            if (((_a = blocks[j].text) === null || _a === void 0 ? void 0 : _a.toLowerCase()) === q.toLowerCase())
                return ids[j];
        return null;
    }
    onunload() {
        if (this.httpServer)
            this.httpServer.close();
        console.log("🔌 Excalidraw MCP Bridge выгружен");
    }
}

module.exports = ExcalidrawMCPBridgePlugin;
