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
/**
 * Excalidraw MCP Bridge — тонкий міст над рідним ExcalidrawAutomate (EA) API.
 *
 * Ключові патерни EA (Excalidraw 2.21.x):
 *  - ea.addRect/addEllipse/addDiamond/addText/addArrow/addLine — створюють елемент
 *    у внутрішньому словнику EA і повертають id.
 *  - ea.style.* задається ПЕРЕД add*, впливає на наступні елементи.
 *  - щоб ПОСИЛАТИСЬ на / РЕДАГУВАТИ / ЗВ'ЯЗУВАТИ наявні елементи дошки —
 *    спершу ea.copyViewElementsToEAforEditing(getViewElements()).
 *  - коміт у дошку: await ea.addElementsToView(false, true).
 */
class ExcalidrawMCPBridgePlugin extends obsidian.Plugin {
    constructor() {
        super(...arguments);
        this.ea = null;
        this.httpServer = null;
    }
    onload() {
        return __awaiter(this, void 0, void 0, function* () {
            this.app.workspace.onLayoutReady(() => {
                this.ea = window.ExcalidrawAutomate;
                if (!this.ea) {
                    new obsidian.Notice("MCP Bridge: плагін Excalidraw не знайдено");
                    return;
                }
                this.startHttpServer();
            });
        });
    }
    onunload() {
        if (this.httpServer)
            this.httpServer.close();
    }
    // ────────────────────────── HTTP ──────────────────────────
    startHttpServer() {
        this.httpServer = http__namespace.createServer((req, res) => {
            const cors = () => {
                res.setHeader("Access-Control-Allow-Origin", "*");
                res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
                res.setHeader("Access-Control-Allow-Headers", "Content-Type");
            };
            if (req.method === "OPTIONS") {
                cors();
                res.writeHead(204);
                res.end();
                return;
            }
            if (req.url === "/health" && req.method === "GET") {
                cors();
                res.writeHead(200, { "Content-Type": "application/json" });
                res.end(JSON.stringify({ status: "ok", eaConnected: !!this.ea }));
                return;
            }
            if (req.url === "/api" && req.method === "POST") {
                let body = "";
                req.on("data", (c) => { body += c; });
                req.on("end", () => __awaiter(this, void 0, void 0, function* () {
                    let result;
                    try {
                        const _a = JSON.parse(body || "{}"), { action } = _a, params = __rest(_a, ["action"]);
                        result = yield this.exec(action, params);
                    }
                    catch (e) {
                        result = { success: false, error: (e === null || e === void 0 ? void 0 : e.message) || String(e) };
                    }
                    cors();
                    res.writeHead((result === null || result === void 0 ? void 0 : result.success) === false ? 400 : 200, { "Content-Type": "application/json" });
                    res.end(JSON.stringify(result));
                }));
                return;
            }
            res.writeHead(404);
            res.end("Not Found");
        });
        this.httpServer.listen(BRIDGE_PORT, () => {
            new obsidian.Notice(`Excalidraw MCP Bridge: порт ${BRIDGE_PORT}`);
        });
    }
    exec(action, p) {
        return __awaiter(this, void 0, void 0, function* () {
            if (!this.ea)
                return { success: false, error: "EA не підключено" };
            const fn = this["op_" + action];
            if (typeof fn !== "function")
                return { success: false, error: `Невідома дія: ${action}` };
            try {
                return yield fn.call(this, p || {});
            }
            catch (e) {
                return { success: false, error: (e === null || e === void 0 ? void 0 : e.message) || String(e) };
            }
        });
    }
    // ───────────────────── EA helpers ─────────────────────
    get EA() {
        if (!this.ea)
            throw new Error("EA не підключено");
        return this.ea;
    }
    /** Завантажити наявні елементи дошки в EA, щоб їх можна було редагувати/зв'язувати. */
    loadView() {
        const ea = this.EA;
        ea.clear();
        const els = (ea.getViewElements() || []).filter((e) => !e.isDeleted);
        if (els.length)
            ea.copyViewElementsToEAforEditing(els);
        return els;
    }
    commit() {
        return __awaiter(this, void 0, void 0, function* () {
            yield this.EA.addElementsToView(false, true);
        });
    }
    applyStyle(p) {
        const s = this.EA.style;
        if (p.strokeColor !== undefined)
            s.strokeColor = p.strokeColor;
        if (p.backgroundColor !== undefined)
            s.backgroundColor = p.backgroundColor;
        if (p.strokeWidth !== undefined)
            s.strokeWidth = p.strokeWidth;
        if (p.strokeStyle !== undefined)
            s.strokeStyle = p.strokeStyle;
        if (p.fillStyle !== undefined)
            s.fillStyle = p.fillStyle;
        if (p.roughness !== undefined)
            s.roughness = p.roughness;
        if (p.fontSize !== undefined)
            s.fontSize = p.fontSize;
    }
    /** Створити текст і прив'язати його як підпис всередині контейнера. */
    bindLabel(containerId, x, y, w, h, text, fontSize) {
        const ea = this.EA;
        ea.style.fontSize = fontSize !== null && fontSize !== void 0 ? fontSize : 20;
        const tid = ea.addText(x, y, String(text), { textAlign: "center", textVerticalAlign: "middle", width: w, height: h });
        const cont = ea.getElement(containerId), txt = ea.getElement(tid);
        if (cont && txt) {
            txt.containerId = containerId;
            txt.textAlign = "center";
            txt.verticalAlign = "middle";
            cont.boundElements = [...(cont.boundElements || []), { type: "text", id: tid }];
        }
        return tid;
    }
    /** Текст, прив'язаний до контейнера (для readback). */
    boundText(el, all) {
        if (!(el === null || el === void 0 ? void 0 : el.boundElements))
            return (el === null || el === void 0 ? void 0 : el.text) || "";
        for (const ref of el.boundElements) {
            if (ref.type === "text") {
                const t = all.find((e) => e.id === ref.id);
                if (t === null || t === void 0 ? void 0 : t.text)
                    return t.text;
            }
        }
        return el.text || "";
    }
    // ───────────────────── DEBUG / INTROSPECT ─────────────────────
    op__introspect() {
        var _a, _b, _c, _d, _e, _f;
        const ea = this.EA;
        const proto = Object.getOwnPropertyNames(Object.getPrototypeOf(ea) || {})
            .filter((n) => { try {
            return typeof ea[n] === "function";
        }
        catch (_a) {
            return false;
        } });
        return {
            success: true,
            eaMethods: proto.sort(),
            eaOwnKeys: Object.keys(ea).sort(),
            styleKeys: ea.style ? Object.keys(ea.style) : [],
            arity: {
                addRect: (_a = ea.addRect) === null || _a === void 0 ? void 0 : _a.length, addText: (_b = ea.addText) === null || _b === void 0 ? void 0 : _b.length,
                addArrow: (_c = ea.addArrow) === null || _c === void 0 ? void 0 : _c.length, connectObjects: (_d = ea.connectObjects) === null || _d === void 0 ? void 0 : _d.length,
                addImage: (_e = ea.addImage) === null || _e === void 0 ? void 0 : _e.length, addLine: (_f = ea.addLine) === null || _f === void 0 ? void 0 : _f.length,
            },
        };
    }
    // ───────────────────── GENERIC (повний доступ до EA) ─────────────────────
    /** Безпечна серіалізація результату (уникнути циклів). */
    safe(v) {
        if (v === undefined)
            return null;
        try {
            JSON.stringify(v);
            return v;
        }
        catch (_a) {
            return String(v);
        }
    }
    /** Викликати будь-який метод EA. { method, args?, commit?, loadView? } */
    op_ea_call(p) {
        return __awaiter(this, void 0, void 0, function* () {
            const ea = this.EA;
            if (p.loadView !== false)
                this.loadView();
            const m = p.method;
            if (typeof ea[m] !== "function")
                return { success: false, error: `Немає методу ea.${m}` };
            const result = yield ea[m](...(Array.isArray(p.args) ? p.args : []));
            if (p.commit !== false)
                yield this.commit();
            return { success: true, result: this.safe(result) };
        });
    }
    /**
     * Виконати довільний EA-скрипт. У тілі доступні: ea, view (поточні елементи), plugin.
     * Має повертати значення через return. { code, commit?, loadView? }
     */
    op_eaScript(p) {
        return __awaiter(this, void 0, void 0, function* () {
            const ea = this.EA;
            if (p.loadView !== false)
                this.loadView();
            const view = ea.getViewElements();
            // eslint-disable-next-line @typescript-eslint/no-implied-eval
            const fn = new Function("ea", "view", "plugin", `return (async () => {\n${p.code}\n})();`);
            const result = yield fn(ea, view, this);
            if (p.commit !== false)
                yield this.commit();
            return { success: true, result: this.safe(result) };
        });
    }
    /** Список доступних методів EA (для LLM як довідник). */
    op_eaMethods() {
        const ea = this.EA;
        const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(ea) || {})
            .filter((n) => { try {
            return typeof ea[n] === "function" && n !== "constructor";
        }
        catch (_a) {
            return false;
        } });
        return { success: true, methods: methods.sort(), styleKeys: ea.style ? Object.keys(ea.style) : [] };
    }
    // ───────────────────── CREATE ─────────────────────
    addShape(method, p) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d, _e, _f;
            const ea = this.EA;
            this.loadView();
            this.applyStyle(p);
            const w = (_a = p.width) !== null && _a !== void 0 ? _a : 150, h = (_b = p.height) !== null && _b !== void 0 ? _b : 60;
            const id = ea[method]((_c = p.x) !== null && _c !== void 0 ? _c : 0, (_d = p.y) !== null && _d !== void 0 ? _d : 0, w, h);
            if (p.roundness !== undefined) {
                const el = ea.getElement(id);
                if (el)
                    el.roundness = p.roundness;
            }
            if (p.text)
                this.bindLabel(id, (_e = p.x) !== null && _e !== void 0 ? _e : 0, (_f = p.y) !== null && _f !== void 0 ? _f : 0, w, h, p.text, p.fontSize);
            if (p.link !== undefined) {
                const el = ea.getElement(id);
                if (el)
                    el.link = p.link;
            }
            yield this.commit();
            return { success: true, id };
        });
    }
    op_addRect(p) { return this.addShape("addRect", p); }
    op_addEllipse(p) { return this.addShape("addEllipse", p); }
    op_addDiamond(p) { return this.addShape("addDiamond", p); }
    op_addText(p) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d;
            const ea = this.EA;
            this.loadView();
            this.applyStyle(p);
            if (p.fontSize !== undefined)
                ea.style.fontSize = p.fontSize;
            const id = ea.addText((_a = p.x) !== null && _a !== void 0 ? _a : 0, (_b = p.y) !== null && _b !== void 0 ? _b : 0, String((_c = p.text) !== null && _c !== void 0 ? _c : ""), { textAlign: (_d = p.textAlign) !== null && _d !== void 0 ? _d : "left" });
            yield this.commit();
            return { success: true, id };
        });
    }
    op_addLine(p) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d, _e;
            const ea = this.EA;
            this.loadView();
            this.applyStyle(p);
            const id = ea.addLine((_a = p.points) !== null && _a !== void 0 ? _a : [[(_b = p.x1) !== null && _b !== void 0 ? _b : 0, (_c = p.y1) !== null && _c !== void 0 ? _c : 0], [(_d = p.x2) !== null && _d !== void 0 ? _d : 100, (_e = p.y2) !== null && _e !== void 0 ? _e : 100]]);
            yield this.commit();
            return { success: true, id };
        });
    }
    // ───────────────────── ARROWS / CONNECT ─────────────────────
    // Сторона → нормалізована точка прив'язки (0..1) для startFixedPoint/endFixedPoint.
    sideToFixedPoint(side) {
        switch (side) {
            case "left": return [0, 0.5];
            case "right": return [1, 0.5];
            case "top": return [0.5, 0];
            case "bottom": return [0.5, 1];
            case "center": return [0.5, 0.5];
            default: return undefined; // null → orbit (авто-маршрут)
        }
    }
    // Початкова геометрична точка на стороні елемента.
    sidePoint(el, side, pad) {
        const cx = el.x + el.width / 2, cy = el.y + el.height / 2;
        switch (side) {
            case "left": return [el.x - pad, cy];
            case "right": return [el.x + el.width + pad, cy];
            case "top": return [cx, el.y - pad];
            case "bottom": return [cx, el.y + el.height + pad];
            default: return [cx, cy];
        }
    }
    /**
     * Зв'язує два об'єкти стрілкою. На відміну від рідного ea.connectObjects
     * (завжди orbit/авто), тут через addArrow + fixedPoint можна ЗАФІКСУВАТИ
     * сторону (right→left тощо), лишаючись магнітно прив'язаним.
     * Параметри: connectionA/B (left|right|top|bottom|center), elbowed,
     * startArrowHead/endArrowHead, strokeColor, strokeWidth, padding,
     * startBindMode/endBindMode ("orbit"|"inside").
     */
    op_connectObjects(p) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d;
            const ea = this.EA;
            const view = this.loadView();
            const a = view.find((e) => e.id === p.objectA);
            const b = view.find((e) => e.id === p.objectB);
            if (!a || !b)
                return { success: false, error: "Об'єкт не знайдено" };
            if (p.strokeColor !== undefined)
                ea.style.strokeColor = p.strokeColor;
            if (p.strokeWidth !== undefined)
                ea.style.strokeWidth = p.strokeWidth;
            const pad = (_a = p.padding) !== null && _a !== void 0 ? _a : 8;
            const start = this.sidePoint(a, p.connectionA, pad);
            const end = this.sidePoint(b, p.connectionB, pad);
            const fmt = {
                startObjectId: p.objectA, endObjectId: p.objectB,
                startArrowHead: (_b = p.startArrowHead) !== null && _b !== void 0 ? _b : null,
                endArrowHead: (_c = p.endArrowHead) !== null && _c !== void 0 ? _c : "arrow",
                elbowed: (_d = p.elbowed) !== null && _d !== void 0 ? _d : false,
            };
            const sfp = this.sideToFixedPoint(p.connectionA);
            const efp = this.sideToFixedPoint(p.connectionB);
            if (sfp)
                fmt.startFixedPoint = sfp;
            if (efp)
                fmt.endFixedPoint = efp;
            if (p.startBindMode)
                fmt.startBindMode = p.startBindMode;
            if (p.endBindMode)
                fmt.endBindMode = p.endBindMode;
            const id = ea.addArrow([start, end], fmt);
            yield this.commit();
            return { success: true, id };
        });
    }
    op_addArrow(p) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
            // Прив'язаний варіант — через connectObjects (підтримує сторони/fixedPoint).
            if (p.fromId && p.toId) {
                return this.op_connectObjects({
                    objectA: p.fromId, connectionA: (_a = p.fromSide) !== null && _a !== void 0 ? _a : null,
                    objectB: p.toId, connectionB: (_b = p.toSide) !== null && _b !== void 0 ? _b : null,
                    startArrowHead: p.startArrowhead, endArrowHead: p.endArrowhead,
                    elbowed: p.elbowed, strokeColor: p.strokeColor, strokeWidth: p.strokeWidth,
                    padding: p.padding, startBindMode: p.startBindMode, endBindMode: p.endBindMode,
                });
            }
            // Вільна стрілка за координатами (без прив'язки).
            const ea = this.EA;
            this.loadView();
            if (p.strokeColor !== undefined)
                ea.style.strokeColor = p.strokeColor;
            if (p.strokeWidth !== undefined)
                ea.style.strokeWidth = p.strokeWidth;
            const id = ea.addArrow((_c = p.points) !== null && _c !== void 0 ? _c : [[(_d = p.x1) !== null && _d !== void 0 ? _d : 0, (_e = p.y1) !== null && _e !== void 0 ? _e : 0], [(_f = p.x2) !== null && _f !== void 0 ? _f : 100, (_g = p.y2) !== null && _g !== void 0 ? _g : 100]], { startArrowHead: (_h = p.startArrowhead) !== null && _h !== void 0 ? _h : null, endArrowHead: (_j = p.endArrowhead) !== null && _j !== void 0 ? _j : "arrow", elbowed: (_k = p.elbowed) !== null && _k !== void 0 ? _k : false });
            yield this.commit();
            return { success: true, id };
        });
    }
    // ───────────────────── READ (повне, з фільтрами/проекцією) ─────────────────────
    op_getElements(p) {
        const all = (this.EA.getViewElements() || []).filter((e) => !e.isDeleted);
        let els = all;
        if (p.type) {
            const t = Array.isArray(p.type) ? p.type : [p.type];
            els = els.filter((e) => t.includes(e.type));
        }
        if (p.ids) {
            const s = new Set(p.ids);
            els = els.filter((e) => s.has(e.id));
        }
        if (p.textContains) {
            const q = String(p.textContains).toLowerCase();
            els = els.filter((e) => (this.boundText(e, all) || "").toLowerCase().includes(q));
        }
        const fields = Array.isArray(p.fields) ? p.fields : undefined;
        const out = els.map((e) => this.project(e, fields, all, p.includeText));
        return { success: true, count: out.length, elements: out };
    }
    op_getElement(p) {
        const all = (this.EA.getViewElements() || []).filter((e) => !e.isDeleted);
        const el = all.find((e) => e.id === p.id);
        if (!el)
            return { success: false, error: "Не знайдено" };
        return { success: true, element: this.project(el, Array.isArray(p.fields) ? p.fields : undefined, all, true) };
    }
    op_searchElements(p) {
        return this.op_getElements({ textContains: p.query, includeText: true });
    }
    /** Дефолтний «повний» набір полів; або вибірка через fields. */
    project(el, fields, all, includeText) {
        if (fields && fields.length) {
            const o = { id: el.id, type: el.type };
            for (const f of fields) {
                if (f === "text")
                    o.text = this.boundText(el, all);
                else
                    o[f] = el[f];
            }
            return o;
        }
        const o = {
            id: el.id, type: el.type,
            x: el.x, y: el.y, width: el.width, height: el.height, angle: el.angle,
            strokeColor: el.strokeColor, backgroundColor: el.backgroundColor,
            fillStyle: el.fillStyle, strokeWidth: el.strokeWidth, strokeStyle: el.strokeStyle,
            roughness: el.roughness, opacity: el.opacity, roundness: el.roundness,
            groupIds: el.groupIds, frameId: el.frameId, locked: el.locked, link: el.link,
        };
        if (el.boundElements)
            o.boundElements = el.boundElements;
        if (el.startBinding)
            o.startBinding = el.startBinding;
        if (el.endBinding)
            o.endBinding = el.endBinding;
        if (el.points)
            o.points = el.points;
        if (el.type === "text") {
            o.text = el.text;
            o.fontSize = el.fontSize;
            o.containerId = el.containerId;
            o.textAlign = el.textAlign;
        }
        if (includeText) {
            const t = this.boundText(el, all);
            if (t)
                o.text = t;
        }
        return o;
    }
    // ───────────────────── UPDATE / DELETE ─────────────────────
    op_updateElement(p) {
        return __awaiter(this, void 0, void 0, function* () {
            const ea = this.EA;
            const view = this.loadView();
            if (!view.find((e) => e.id === p.id))
                return { success: false, error: "Не знайдено" };
            const el = ea.getElement(p.id);
            if (!el)
                return { success: false, error: "Не знайдено в EA" };
            const direct = ["x", "y", "width", "height", "angle", "backgroundColor", "strokeColor",
                "strokeWidth", "strokeStyle", "fillStyle", "roughness", "opacity", "roundness",
                "link", "locked", "groupIds", "frameId", "index"];
            for (const k of direct)
                if (p[k] !== undefined)
                    el[k] = p[k];
            if (p.text !== undefined && el.boundElements) {
                for (const ref of el.boundElements) {
                    if (ref.type === "text") {
                        const t = ea.getElement(ref.id);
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
            else if (p.text !== undefined && el.type === "text") {
                el.text = p.text;
                el.rawText = p.text;
                el.originalText = p.text;
                if (p.fontSize)
                    el.fontSize = p.fontSize;
            }
            yield this.commit();
            return { success: true };
        });
    }
    op_deleteElement(p) {
        return __awaiter(this, void 0, void 0, function* () {
            const ea = this.EA;
            const all = (ea.getViewElements() || []);
            const el = all.find((e) => e.id === p.id);
            if (!el)
                return { success: false, error: "Не знайдено" };
            const toDel = [el];
            if (el.boundElements)
                for (const ref of el.boundElements) {
                    const b = all.find((e) => e.id === ref.id);
                    if (b)
                        toDel.push(b);
                }
            ea.deleteViewElements(toDel);
            return { success: true, deleted: toDel.length };
        });
    }
    op_clearBoard() {
        return __awaiter(this, void 0, void 0, function* () {
            const ea = this.EA;
            const all = (ea.getViewElements() || []);
            if (all.length)
                ea.deleteViewElements(all);
            return { success: true, deleted: all.length };
        });
    }
    op_setView(p) {
        var _a, _b;
        (_b = (_a = this.EA).setView) === null || _b === void 0 ? void 0 : _b.call(_a, p.target);
        return { success: true, target: p.target };
    }
    // ───────────────────── DIAGRAM ─────────────────────
    op_buildDiagram(p) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k;
            const ea = this.EA;
            this.loadView();
            const ids = [];
            for (const b of (p.blocks || [])) {
                this.applyStyle(b);
                const id = ea.addRect((_a = b.x) !== null && _a !== void 0 ? _a : 0, (_b = b.y) !== null && _b !== void 0 ? _b : 0, (_c = b.width) !== null && _c !== void 0 ? _c : 150, (_d = b.height) !== null && _d !== void 0 ? _d : 60);
                const el = ea.getElement(id);
                if (el)
                    el.roundness = { type: 3 };
                if (b.text)
                    this.bindLabel(id, (_e = b.x) !== null && _e !== void 0 ? _e : 0, (_f = b.y) !== null && _f !== void 0 ? _f : 0, (_g = b.width) !== null && _g !== void 0 ? _g : 150, (_h = b.height) !== null && _h !== void 0 ? _h : 60, b.text, b.fontSize);
                if (b.link !== undefined && el)
                    el.link = b.link;
                ids.push(id);
            }
            const resolve = (q) => {
                const i = parseInt(q);
                if (!isNaN(i) && i >= 0 && i < ids.length)
                    return ids[i];
                const j = (p.blocks || []).findIndex((b) => String(b.text).toLowerCase() === String(q).toLowerCase());
                return j >= 0 ? ids[j] : null;
            };
            for (const c of (p.connections || [])) {
                const a = resolve(c.from), b = resolve(c.to);
                if (a && b)
                    ea.connectObjects(a, (_j = c.fromSide) !== null && _j !== void 0 ? _j : null, b, (_k = c.toSide) !== null && _k !== void 0 ? _k : null, { endArrowHead: "arrow", numberOfPoints: c.elbowed ? 1 : 0 });
            }
            yield this.commit();
            return { success: true, blockIds: ids };
        });
    }
}

module.exports = ExcalidrawMCPBridgePlugin;
