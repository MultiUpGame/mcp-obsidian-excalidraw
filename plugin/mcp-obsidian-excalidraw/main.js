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
                console.log("📋 Доступные методы EA:", Object.keys(this.ea).filter(k => typeof this.ea[k] === 'function').join(", "));
                // Инициализируем view
                try {
                    this.ea.setView("first");
                    console.log("✅ View установлен на 'first'");
                }
                catch (e) {
                    console.error("❌ Не удалось установить view:", e);
                }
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
    refresh(p) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d;
            try {
                const view = this.getView();
                if (view) {
                    // Чекаємо 1 секунду, щоб зміни точно збереглися на диск
                    yield new Promise(r => setTimeout(r, 1000));
                    // 1. Примусово зберігаємо ще раз
                    try {
                        yield ((_b = (_a = view).save) === null || _b === void 0 ? void 0 : _b.call(_a));
                    }
                    catch (e) { }
                    // 2. Чекаємо ще трохи
                    yield new Promise(r => setTimeout(r, 300));
                    // 3. Перебудовуємо view
                    try {
                        (_d = (_c = view.leaf).rebuildView) === null || _d === void 0 ? void 0 : _d.call(_c);
                    }
                    catch (e) { }
                }
                return { success: true };
            }
            catch (e) {
                return { success: false, error: e.message };
            }
        });
    }
    getView() {
        var _a;
        // Спочатку встановлюємо view через EA
        try {
            this.ea.setView("first");
        }
        catch (e) { }
        // Шукаємо через workspace leaves
        const leaves = this.app.workspace.getLeavesOfType("excalidraw");
        if (leaves && leaves.length > 0) {
            const view = leaves[0].view;
            if (view)
                return view;
        }
        // Фоллбэк: через EA targetView
        if ((_a = this.ea) === null || _a === void 0 ? void 0 : _a.targetView)
            return this.ea.targetView;
        return null;
    }
    getExcalidrawRef() {
        const view = this.getView();
        if (!view)
            return null;
        return view.excalidrawAPI || null;
    }
    _save() {
        setTimeout(() => {
            var _a, _b;
            try {
                const view = this.getView();
                if (view)
                    (_b = (_a = view).save) === null || _b === void 0 ? void 0 : _b.call(_a);
            }
            catch (e) { }
        }, 300);
    }
    addRect(p) {
        try {
            this.ea.setView("active");
            const excAPI = this.getExcalidrawAPI();
            if (!excAPI)
                return { success: false, error: "API не знайдено" };
            const elements = excAPI.getSceneElements() || [];
            const id = this.uid();
            const w = p.width || 150, h = p.height || 60;
            const fs = p.fontSize || 16;
            const rect = {
                id, type: "rectangle", x: p.x, y: p.y, width: w, height: h, angle: 0,
                strokeColor: p.strokeColor || "#1e1e1e", backgroundColor: p.backgroundColor || "#74c0fc",
                fillStyle: "solid", strokeWidth: p.strokeWidth || 2, strokeStyle: "solid",
                roughness: 0, opacity: 100, groupIds: [], frameId: null, index: "aZ",
                roundness: { type: 3, value: 12 },
                seed: Math.random() * 1e6 | 0, version: 1, versionNonce: Math.random() * 1e6 | 0,
                isDeleted: false, boundElements: [], updated: Date.now(), link: null, locked: false
            };
            if (p.text) {
                const tid = this.uid();
                rect.boundElements = [{ type: "text", id: tid }];
                elements.push(rect); // Спочатку rect щоб containerId вказував на існуючий елемент
                const fs = p.fontSize || 16;
                const textEl = {
                    id: tid, type: "text", x: p.x, y: p.y + (h - fs * 1.25) / 2, width: w, height: fs * 1.25, angle: 0,
                    strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "solid",
                    strokeWidth: 1, strokeStyle: "solid", roughness: 1, opacity: 100,
                    groupIds: [], frameId: null, index: "aZV", roundness: null,
                    seed: Math.random() * 1e6 | 0, version: 1, versionNonce: Math.random() * 1e6 | 0,
                    isDeleted: false, boundElements: null, updated: Date.now(), locked: false, link: null,
                    text: p.text, rawText: p.text, fontSize: fs, fontFamily: 5,
                    textAlign: "center", verticalAlign: "middle", containerId: id,
                    originalText: p.text, autoResize: true, lineHeight: 1.25
                };
                elements.push(textEl);
            }
            else {
                elements.push(rect);
            }
            excAPI.updateScene({ elements });
            this._save();
            return { success: true, id };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    getState() {
        var _a;
        try {
            this.ea.setView("active");
            const leaves = this.app.workspace.getLeavesOfType("excalidraw");
            if (leaves && leaves.length > 0) {
                const view = leaves[0].view;
                // Правильний ref — excalidrawAPI (не excalidrawAPI!)
                const excAPI = view.excalidrawAPI;
                if (excAPI) {
                    const elements = ((_a = excAPI.getSceneElements) === null || _a === void 0 ? void 0 : _a.call(excAPI)) || [];
                    return { success: true, elements: elements.filter((e) => !e.isDeleted) };
                }
            }
            return { success: true, elements: [] };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    getView() {
        try {
            this.ea.setView("active");
        }
        catch (e) { }
        const leaves = this.app.workspace.getLeavesOfType("excalidraw");
        if (leaves && leaves.length > 0)
            return leaves[0].view;
        return null;
    }
    getExcalidrawAPI() {
        const view = this.getView();
        if (!view)
            return null;
        return view.excalidrawAPI || null;
    }
    addText(p) {
        try {
            this.ea.setView("first");
            const id = this.ea.addText(p.x, p.y, p.text);
            this.ea.addElementsToView(false, true);
            this._save();
            return { success: true, id };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    addEllipse(p) {
        try {
            this.ea.setView("active");
            const excAPI = this.getExcalidrawAPI();
            if (!excAPI)
                return { success: false, error: "API не знайдено" };
            const elements = excAPI.getSceneElements() || [];
            const id = this.uid();
            const ellipse = {
                id, type: "ellipse", x: p.x, y: p.y, width: p.width || 80, height: p.height || 80, angle: 0,
                strokeColor: p.strokeColor || "#1e1e1e", backgroundColor: p.backgroundColor || "#40c057",
                fillStyle: p.fillStyle || "solid", strokeWidth: p.strokeWidth || 2, strokeStyle: "solid",
                roughness: 0, opacity: 100, groupIds: [], frameId: null, index: "aZ",
                roundness: { type: 2 }, seed: Math.random() * 1e6 | 0, version: 1, versionNonce: Math.random() * 1e6 | 0,
                isDeleted: false, boundElements: [], updated: Date.now(), link: null, locked: false
            };
            if (p.text) {
                const tid = this.uid();
                ellipse.boundElements = [{ type: "text", id: tid }];
                const fs = p.fontSize || 16;
                const textEl = {
                    id: tid, type: "text", x: p.x, y: p.y + (ellipse.height - fs * 1.25) / 2, width: ellipse.width, height: fs * 1.25,
                    angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "solid",
                    strokeWidth: 1, strokeStyle: "solid", roughness: 1, opacity: 100,
                    groupIds: [], frameId: null, index: "aZV", roundness: null,
                    seed: Math.random() * 1e6 | 0, version: 1, versionNonce: Math.random() * 1e6 | 0,
                    isDeleted: false, boundElements: null, updated: Date.now(), locked: false, link: null,
                    text: p.text, rawText: p.text, fontSize: fs, fontFamily: 5,
                    textAlign: "center", verticalAlign: "middle", containerId: id,
                    originalText: p.text, autoResize: true, lineHeight: 1.25
                };
                elements.push(textEl);
            }
            elements.push(ellipse);
            excAPI.updateScene({ elements, commitToHistory: true });
            this._save();
            return { success: true, id };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    addDiamond(p) {
        try {
            this.ea.setView("active");
            const excAPI = this.getExcalidrawAPI();
            if (!excAPI)
                return { success: false, error: "API не знайдено" };
            const elements = excAPI.getSceneElements() || [];
            const id = this.uid();
            const diamond = {
                id, type: "diamond", x: p.x, y: p.y, width: p.width || 80, height: p.height || 60, angle: 0,
                strokeColor: p.strokeColor || "#1e1e1e", backgroundColor: p.backgroundColor || "#fcc419",
                fillStyle: p.fillStyle || "solid", strokeWidth: p.strokeWidth || 2, strokeStyle: "solid",
                roughness: 0, opacity: 100, groupIds: [], frameId: null, index: "aZ",
                roundness: { type: 2 }, seed: Math.random() * 1e6 | 0, version: 1, versionNonce: Math.random() * 1e6 | 0,
                isDeleted: false, boundElements: [], updated: Date.now(), link: null, locked: false
            };
            if (p.text) {
                const tid = this.uid();
                diamond.boundElements = [{ type: "text", id: tid }];
                const fs = p.fontSize || 16;
                const textEl = {
                    id: tid, type: "text", x: p.x, y: p.y + (diamond.height - fs * 1.25) / 2, width: diamond.width, height: fs * 1.25,
                    angle: 0, strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "solid",
                    strokeWidth: 1, strokeStyle: "solid", roughness: 1, opacity: 100,
                    groupIds: [], frameId: null, index: "aZV", roundness: null,
                    seed: Math.random() * 1e6 | 0, version: 1, versionNonce: Math.random() * 1e6 | 0,
                    isDeleted: false, boundElements: null, updated: Date.now(), locked: false, link: null,
                    text: p.text, rawText: p.text, fontSize: fs, fontFamily: 5,
                    textAlign: "center", verticalAlign: "middle", containerId: id,
                    originalText: p.text, autoResize: true, lineHeight: 1.25
                };
                elements.push(textEl);
            }
            elements.push(diamond);
            excAPI.updateScene({ elements, commitToHistory: true });
            this._save();
            return { success: true, id };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    addArrow(p) {
        try {
            this.ea.setView("active");
            const excAPI = this.getExcalidrawAPI();
            if (!excAPI)
                return { success: false, error: "API не знайдено" };
            if (!p.fromId || !p.toId)
                return { success: false, error: "Потрібно fromId і toId" };
            const elements = excAPI.getSceneElements() || [];
            const a = elements.find((e) => e.id === p.fromId);
            const b = elements.find((e) => e.id === p.toId);
            if (!a || !b)
                return { success: false, error: "Блоки не знайдено" };
            const id = this.uid();
            const ap = this.bp(a, p.fromSide || "right");
            const bpt = this.bp(b, p.toSide || "left");
            const arrow = {
                id, type: "arrow", x: ap.x, y: ap.y,
                width: Math.abs(bpt.x - ap.x) || 80, height: Math.abs(bpt.y - ap.y) || 80, angle: 0,
                strokeColor: p.strokeColor || "#1e1e1e", backgroundColor: "transparent", fillStyle: "solid",
                strokeWidth: p.strokeWidth || 2, strokeStyle: p.strokeStyle || "solid", roughness: 1, opacity: 100,
                groupIds: [], frameId: null, index: "aZ", roundness: { type: 2 },
                seed: Math.random() * 1e6 | 0, version: 1, versionNonce: Math.random() * 1e6 | 0,
                isDeleted: false, boundElements: [], updated: Date.now(), link: null, locked: false,
                startBinding: { elementId: p.fromId, mode: "inside", fixedPoint: ap.fixed },
                endBinding: { elementId: p.toId, mode: "orbit", fixedPoint: bpt.fixed },
                startArrowhead: null, endArrowhead: p.endArrowhead || "arrow",
                points: [[0, 0], [bpt.x - ap.x, bpt.y - ap.y]],
                elbowed: p.elbowed || false, moveMidPointsWithElement: true
            };
            // Прив'язки до блоків
            if (!a.boundElements)
                a.boundElements = [];
            a.boundElements.push({ id, type: "arrow" });
            a.version = (a.version || 0) + 1;
            a.versionNonce = Math.random() * 1e6 | 0;
            if (!b.boundElements)
                b.boundElements = [];
            b.boundElements.push({ id, type: "arrow" });
            b.version = (b.version || 0) + 1;
            b.versionNonce = Math.random() * 1e6 | 0;
            elements.push(arrow);
            excAPI.updateScene({ elements, commitToHistory: true });
            this._save();
            return { success: true, id };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    connectObjects(p) {
        try {
            this.ea.setView("first");
            const id = this.ea.connectObjects(p.objectA, p.connectionA, p.objectB, p.connectionB);
            this.ea.addElementsToView(false, true);
            this._save();
            return { success: true, id };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    updateElement(p) {
        try {
            this.ea.setView("active");
            const excAPI = this.getExcalidrawAPI();
            if (!excAPI)
                return { success: false, error: "API не знайдено" };
            const elements = excAPI.getSceneElements() || [];
            const el = elements.find((e) => e.id === p.id);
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
            // Підтримка посилань (link) на елементи
            if (p.link !== undefined) {
                el.link = p.link;
                el.hasTextLink = !!p.link;
            }
            // Для стрілок — тільки elbowed, БЕЗ точок!
            if (el.type === "arrow" && p.elbowed !== undefined) {
                el.elbowed = p.elbowed;
            }
            if (el.type === "arrow" && p.strokeStyle) {
                el.strokeStyle = p.strokeStyle;
            }
            // Збільшуємо version щоб Excalidraw бачив зміни!
            el.version = (el.version || 0) + 1;
            el.versionNonce = Math.random() * 1e6 | 0;
            el.updated = Date.now();
            // Якщо є текст — оновлюємо або створюємо
            if (p.text) {
                // Шуємо прив'язаний текст
                let textEl = null;
                if (el.boundElements && el.boundElements.length > 0) {
                    for (const ref of el.boundElements) {
                        if (ref.type === "text") {
                            textEl = elements.find((e) => e.id === ref.id) || null;
                            break;
                        }
                    }
                }
                const fs = p.fontSize || 16;
                if (textEl) {
                    // Оновлюємо існуючий текст
                    textEl.text = p.text;
                    textEl.rawText = p.text;
                    textEl.originalText = p.text;
                    if (p.fontSize)
                        textEl.fontSize = fs;
                }
                else {
                    // Створюємо новий текстовий елемент
                    const tid = this.uid();
                    el.boundElements = el.boundElements || [];
                    el.boundElements.push({ type: "text", id: tid });
                    textEl = {
                        id: tid, type: "text", x: el.x + (el.width || 0) / 2 - 30, y: el.y + (el.height || 0) / 2 - 10, width: 60, height: fs * 1.25, angle: 0,
                        strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "solid",
                        strokeWidth: 1, strokeStyle: "solid", roughness: 1, opacity: 100,
                        groupIds: [], frameId: null, index: "aZV", roundness: null,
                        seed: Math.random() * 1e6 | 0, version: 1, versionNonce: Math.random() * 1e6 | 0,
                        isDeleted: false, boundElements: null, updated: Date.now(), locked: false, link: null,
                        text: p.text, rawText: p.text, fontSize: fs, fontFamily: 5,
                        textAlign: "center", verticalAlign: "middle", containerId: el.id,
                        originalText: p.text, autoResize: true, lineHeight: 1.25
                    };
                    elements.push(textEl);
                }
            }
            excAPI.updateScene({ elements });
            this._save();
            return { success: true };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    deleteElement(p) {
        try {
            this.ea.setView("active");
            const excAPI = this.getExcalidrawAPI();
            if (!excAPI)
                return { success: false, error: "API не знайдено" };
            const elements = excAPI.getSceneElements() || [];
            const el = elements.find((e) => e.id === p.id);
            if (!el)
                return { success: false, error: "Не найден" };
            el.isDeleted = true;
            excAPI.updateScene({ elements });
            this.ea.addElementsToView(false, true);
            this._save();
            return { success: true };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    getElements(p) {
        try {
            this.ea.setView("active");
            const excAPI = this.getExcalidrawAPI();
            if (!excAPI)
                return { success: false, error: "API не знайдено" };
            const elements = excAPI.getSceneElements() || [];
            const res = elements.filter((e) => !e.isDeleted).map((el) => {
                const item = { id: el.id, type: el.type, x: el.x, y: el.y, width: el.width, height: el.height };
                if (el.link) {
                    item.link = el.link;
                    item.hasTextLink = el.hasTextLink;
                }
                if (p.includeText && el.boundElements) {
                    for (const ref of el.boundElements) {
                        if (ref.type === "text") {
                            const t = elements.find((e) => e.id === ref.id);
                            if (t)
                                item.text = t.text;
                        }
                    }
                }
                return item;
            });
            return { success: true, elements: res };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    getElement(p) {
        try {
            this.ea.setView("active");
            const excAPI = this.getExcalidrawAPI();
            if (!excAPI)
                return { success: false, error: "API не знайдено" };
            const elements = excAPI.getSceneElements() || [];
            const el = elements.find((e) => e.id === p.id);
            if (!el || el.isDeleted)
                return { success: false, error: "Не найден" };
            return { success: true, element: el };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    searchElements(p) {
        var _a;
        try {
            this.ea.setView("active");
            const excAPI = this.getExcalidrawAPI();
            if (!excAPI)
                return { success: false, error: "API не знайдено" };
            const elements = excAPI.getSceneElements() || [];
            const results = [];
            for (const el of elements) {
                if (el.isDeleted || el.type !== "rectangle" || !el.boundElements)
                    continue;
                for (const ref of el.boundElements) {
                    if (ref.type === "text") {
                        const t = elements.find((e) => e.id === ref.id);
                        if (t && ((_a = t.text) === null || _a === void 0 ? void 0 : _a.toLowerCase().includes(p.query.toLowerCase())))
                            results.push({ id: el.id, text: t.text });
                    }
                }
            }
            return { success: true, elements: results };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    buildDiagram(p) {
        return __awaiter(this, void 0, void 0, function* () {
            const ids = [];
            try {
                this.ea.setView("first");
                for (const b of p.blocks) {
                    if (b.backgroundColor)
                        this.ea.style.backgroundColor = b.backgroundColor;
                    const id = this.ea.addRect(b.x, b.y, b.width || 150, b.height || 60);
                    if (b.text)
                        this.ea.addText(b.x + 10, b.y + 10, b.text);
                    ids.push(id);
                }
                if (p.connections) {
                    for (const c of p.connections) {
                        const fid = this.resolve(c.from, ids, p.blocks);
                        const tid = this.resolve(c.to, ids, p.blocks);
                        if (fid && tid)
                            this.ea.connectObjects(fid, "right", tid, "left");
                    }
                }
                setTimeout(() => { try {
                    this.ea.addElementsToView(false, true);
                }
                catch (e) { } }, 300);
                return { success: true, blockIds: ids };
            }
            catch (e) {
                return { success: false, error: e.message, blockIds: ids };
            }
        });
    }
    clearBoard() {
        try {
            this.ea.setView("active");
            const excAPI = this.getExcalidrawAPI();
            if (!excAPI)
                return { success: false, error: "API не знайдено" };
            const elements = excAPI.getSceneElements() || [];
            for (const el of elements)
                el.isDeleted = true;
            excAPI.updateScene({ elements });
            this.ea.addElementsToView(false, true);
            this._save();
            return { success: true };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    setView(p) {
        var _a, _b;
        try {
            (_b = (_a = this.ea).setView) === null || _b === void 0 ? void 0 : _b.call(_a, p.target);
            return { success: true };
        }
        catch (e) {
            return { success: false, error: e.message };
        }
    }
    // --- helpers ---
    uid() { return Math.random().toString(36).substring(2, 10) + Date.now().toString(36); }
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
//# sourceMappingURL=main.js.map
