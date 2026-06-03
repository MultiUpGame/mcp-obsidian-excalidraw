import { Plugin, Notice } from "obsidian";
import * as http from "http";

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
export default class ExcalidrawMCPBridgePlugin extends Plugin {
  private ea: any = null;
  private httpServer: http.Server | null = null;

  async onload() {
    this.app.workspace.onLayoutReady(() => {
      this.ea = (window as any).ExcalidrawAutomate;
      if (!this.ea) {
        new Notice("MCP Bridge: плагін Excalidraw не знайдено");
        return;
      }
      this.startHttpServer();
    });
  }

  onunload() {
    if (this.httpServer) this.httpServer.close();
  }

  // ────────────────────────── HTTP ──────────────────────────
  private startHttpServer() {
    this.httpServer = http.createServer((req: any, res: any) => {
      const cors = () => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      };
      if (req.method === "OPTIONS") { cors(); res.writeHead(204); res.end(); return; }

      if (req.url === "/health" && req.method === "GET") {
        cors(); res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "ok", eaConnected: !!this.ea }));
        return;
      }
      if (req.url === "/api" && req.method === "POST") {
        let body = "";
        req.on("data", (c: any) => { body += c; });
        req.on("end", async () => {
          let result: any;
          try {
            const { action, ...params } = JSON.parse(body || "{}");
            result = await this.exec(action, params);
          } catch (e: any) {
            result = { success: false, error: e?.message || String(e) };
          }
          cors();
          res.writeHead(result?.success === false ? 400 : 200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(result));
        });
        return;
      }
      res.writeHead(404); res.end("Not Found");
    });
    this.httpServer.listen(BRIDGE_PORT, () => {
      new Notice(`Excalidraw MCP Bridge: порт ${BRIDGE_PORT}`);
    });
  }

  private async exec(action: string, p: any): Promise<any> {
    if (!this.ea) return { success: false, error: "EA не підключено" };
    const fn = (this as any)["op_" + action];
    if (typeof fn !== "function") return { success: false, error: `Невідома дія: ${action}` };
    try { return await fn.call(this, p || {}); }
    catch (e: any) { return { success: false, error: e?.message || String(e) }; }
  }

  // ───────────────────── EA helpers ─────────────────────
  private get EA(): any {
    if (!this.ea) throw new Error("EA не підключено");
    return this.ea;
  }

  /** Завантажити наявні елементи дошки в EA, щоб їх можна було редагувати/зв'язувати. */
  private loadView(): any[] {
    const ea = this.EA;
    ea.clear();
    const els = (ea.getViewElements() || []).filter((e: any) => !e.isDeleted);
    if (els.length) ea.copyViewElementsToEAforEditing(els);
    return els;
  }

  private async commit(): Promise<void> {
    await this.EA.addElementsToView(false, true);
  }

  private applyStyle(p: any): void {
    const s = this.EA.style;
    if (p.strokeColor !== undefined) s.strokeColor = p.strokeColor;
    if (p.backgroundColor !== undefined) s.backgroundColor = p.backgroundColor;
    if (p.strokeWidth !== undefined) s.strokeWidth = p.strokeWidth;
    if (p.strokeStyle !== undefined) s.strokeStyle = p.strokeStyle;
    if (p.fillStyle !== undefined) s.fillStyle = p.fillStyle;
    if (p.roughness !== undefined) s.roughness = p.roughness;
    if (p.fontSize !== undefined) s.fontSize = p.fontSize;
  }

  /** Створити текст і прив'язати його як підпис всередині контейнера. */
  private bindLabel(containerId: string, x: number, y: number, w: number, h: number, text: string, fontSize?: number): string {
    const ea = this.EA;
    ea.style.fontSize = fontSize ?? 20;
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
  private boundText(el: any, all: any[]): string {
    if (!el?.boundElements) return el?.text || "";
    for (const ref of el.boundElements) {
      if (ref.type === "text") {
        const t = all.find((e) => e.id === ref.id);
        if (t?.text) return t.text;
      }
    }
    return el.text || "";
  }

  // ───────────────────── DEBUG / INTROSPECT ─────────────────────
  private op__introspect(): any {
    const ea = this.EA;
    const proto = Object.getOwnPropertyNames(Object.getPrototypeOf(ea) || {})
      .filter((n) => { try { return typeof ea[n] === "function"; } catch { return false; } });
    return {
      success: true,
      eaMethods: proto.sort(),
      eaOwnKeys: Object.keys(ea).sort(),
      styleKeys: ea.style ? Object.keys(ea.style) : [],
      arity: {
        addRect: ea.addRect?.length, addText: ea.addText?.length,
        addArrow: ea.addArrow?.length, connectObjects: ea.connectObjects?.length,
        addImage: ea.addImage?.length, addLine: ea.addLine?.length,
      },
    };
  }

  // ───────────────────── GENERIC (повний доступ до EA) ─────────────────────
  /** Безпечна серіалізація результату (уникнути циклів). */
  private safe(v: any): any {
    if (v === undefined) return null;
    try { JSON.stringify(v); return v; } catch { return String(v); }
  }

  /** Викликати будь-який метод EA. { method, args?, commit?, loadView? } */
  private async op_ea_call(p: any) {
    const ea = this.EA;
    if (p.loadView !== false) this.loadView();
    const m = p.method;
    if (typeof ea[m] !== "function") return { success: false, error: `Немає методу ea.${m}` };
    const result = await ea[m](...(Array.isArray(p.args) ? p.args : []));
    if (p.commit !== false) await this.commit();
    return { success: true, result: this.safe(result) };
  }

  /**
   * Виконати довільний EA-скрипт. У тілі доступні: ea, view (поточні елементи), plugin.
   * Має повертати значення через return. { code, commit?, loadView? }
   */
  private async op_eaScript(p: any) {
    const ea = this.EA;
    if (p.loadView !== false) this.loadView();
    const view = ea.getViewElements();
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const fn = new Function("ea", "view", "plugin", `return (async () => {\n${p.code}\n})();`);
    const result = await fn(ea, view, this);
    if (p.commit !== false) await this.commit();
    return { success: true, result: this.safe(result) };
  }

  /** Список доступних методів EA (для LLM як довідник). */
  private op_eaMethods() {
    const ea = this.EA;
    const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(ea) || {})
      .filter((n) => { try { return typeof ea[n] === "function" && n !== "constructor"; } catch { return false; } });
    return { success: true, methods: methods.sort(), styleKeys: ea.style ? Object.keys(ea.style) : [] };
  }

  // ───────────────────── CREATE ─────────────────────
  private async addShape(method: "addRect" | "addEllipse" | "addDiamond", p: any) {
    const ea = this.EA;
    this.loadView();
    this.applyStyle(p);
    const w = p.width ?? 150, h = p.height ?? 60;
    const id = ea[method](p.x ?? 0, p.y ?? 0, w, h);
    if (p.roundness !== undefined) { const el = ea.getElement(id); if (el) el.roundness = p.roundness; }
    if (p.text) this.bindLabel(id, p.x ?? 0, p.y ?? 0, w, h, p.text, p.fontSize);
    if (p.link !== undefined) { const el = ea.getElement(id); if (el) el.link = p.link; }
    await this.commit();
    return { success: true, id };
  }
  private op_addRect(p: any) { return this.addShape("addRect", p); }
  private op_addEllipse(p: any) { return this.addShape("addEllipse", p); }
  private op_addDiamond(p: any) { return this.addShape("addDiamond", p); }

  private async op_addText(p: any) {
    const ea = this.EA;
    this.loadView();
    this.applyStyle(p);
    if (p.fontSize !== undefined) ea.style.fontSize = p.fontSize;
    const id = ea.addText(p.x ?? 0, p.y ?? 0, String(p.text ?? ""), { textAlign: p.textAlign ?? "left" });
    await this.commit();
    return { success: true, id };
  }

  private async op_addLine(p: any) {
    const ea = this.EA;
    this.loadView();
    this.applyStyle(p);
    const id = ea.addLine(p.points ?? [[p.x1 ?? 0, p.y1 ?? 0], [p.x2 ?? 100, p.y2 ?? 100]]);
    await this.commit();
    return { success: true, id };
  }

  // ───────────────────── ARROWS / CONNECT ─────────────────────
  // Сторона → нормалізована точка прив'язки (0..1) для startFixedPoint/endFixedPoint.
  private sideToFixedPoint(side?: string): [number, number] | undefined {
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
  private sidePoint(el: any, side: string | undefined, pad: number): [number, number] {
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
  private async op_connectObjects(p: any) {
    const ea = this.EA;
    const view = this.loadView();
    const a = view.find((e: any) => e.id === p.objectA);
    const b = view.find((e: any) => e.id === p.objectB);
    if (!a || !b) return { success: false, error: "Об'єкт не знайдено" };
    if (p.strokeColor !== undefined) ea.style.strokeColor = p.strokeColor;
    if (p.strokeWidth !== undefined) ea.style.strokeWidth = p.strokeWidth;

    const pad = p.padding ?? 8;
    const start = this.sidePoint(a, p.connectionA, pad);
    const end = this.sidePoint(b, p.connectionB, pad);
    const fmt: any = {
      startObjectId: p.objectA, endObjectId: p.objectB,
      startArrowHead: p.startArrowHead ?? null,
      endArrowHead: p.endArrowHead ?? "arrow",
      elbowed: p.elbowed ?? false,
    };
    const sfp = this.sideToFixedPoint(p.connectionA);
    const efp = this.sideToFixedPoint(p.connectionB);
    if (sfp) fmt.startFixedPoint = sfp;
    if (efp) fmt.endFixedPoint = efp;
    if (p.startBindMode) fmt.startBindMode = p.startBindMode;
    if (p.endBindMode) fmt.endBindMode = p.endBindMode;

    const id = ea.addArrow([start, end], fmt);
    await this.commit();
    return { success: true, id };
  }

  private async op_addArrow(p: any) {
    // Прив'язаний варіант — через connectObjects (підтримує сторони/fixedPoint).
    if (p.fromId && p.toId) {
      return this.op_connectObjects({
        objectA: p.fromId, connectionA: p.fromSide ?? null,
        objectB: p.toId, connectionB: p.toSide ?? null,
        startArrowHead: p.startArrowhead, endArrowHead: p.endArrowhead,
        elbowed: p.elbowed, strokeColor: p.strokeColor, strokeWidth: p.strokeWidth,
        padding: p.padding, startBindMode: p.startBindMode, endBindMode: p.endBindMode,
      });
    }
    // Вільна стрілка за координатами (без прив'язки).
    const ea = this.EA;
    this.loadView();
    if (p.strokeColor !== undefined) ea.style.strokeColor = p.strokeColor;
    if (p.strokeWidth !== undefined) ea.style.strokeWidth = p.strokeWidth;
    const id = ea.addArrow(
      p.points ?? [[p.x1 ?? 0, p.y1 ?? 0], [p.x2 ?? 100, p.y2 ?? 100]],
      { startArrowHead: p.startArrowhead ?? null, endArrowHead: p.endArrowhead ?? "arrow", elbowed: p.elbowed ?? false }
    );
    await this.commit();
    return { success: true, id };
  }

  // ───────────────────── READ (повне, з фільтрами/проекцією) ─────────────────────
  private op_getElements(p: any) {
    const all = (this.EA.getViewElements() || []).filter((e: any) => !e.isDeleted);
    let els = all;
    if (p.type) { const t = Array.isArray(p.type) ? p.type : [p.type]; els = els.filter((e: any) => t.includes(e.type)); }
    if (p.ids) { const s = new Set(p.ids); els = els.filter((e: any) => s.has(e.id)); }
    if (p.textContains) {
      const q = String(p.textContains).toLowerCase();
      els = els.filter((e: any) => (this.boundText(e, all) || "").toLowerCase().includes(q));
    }
    const fields: string[] | undefined = Array.isArray(p.fields) ? p.fields : undefined;
    const out = els.map((e: any) => this.project(e, fields, all, p.includeText));
    return { success: true, count: out.length, elements: out };
  }

  private op_getElement(p: any) {
    const all = (this.EA.getViewElements() || []).filter((e: any) => !e.isDeleted);
    const el = all.find((e: any) => e.id === p.id);
    if (!el) return { success: false, error: "Не знайдено" };
    return { success: true, element: this.project(el, Array.isArray(p.fields) ? p.fields : undefined, all, true) };
  }

  private op_searchElements(p: any) {
    return this.op_getElements({ textContains: p.query, includeText: true });
  }

  /** Дефолтний «повний» набір полів; або вибірка через fields. */
  private project(el: any, fields: string[] | undefined, all: any[], includeText?: boolean): any {
    if (fields && fields.length) {
      const o: any = { id: el.id, type: el.type };
      for (const f of fields) {
        if (f === "text") o.text = this.boundText(el, all);
        else o[f] = el[f];
      }
      return o;
    }
    const o: any = {
      id: el.id, type: el.type,
      x: el.x, y: el.y, width: el.width, height: el.height, angle: el.angle,
      strokeColor: el.strokeColor, backgroundColor: el.backgroundColor,
      fillStyle: el.fillStyle, strokeWidth: el.strokeWidth, strokeStyle: el.strokeStyle,
      roughness: el.roughness, opacity: el.opacity, roundness: el.roundness,
      groupIds: el.groupIds, frameId: el.frameId, locked: el.locked, link: el.link,
    };
    if (el.boundElements) o.boundElements = el.boundElements;
    if (el.startBinding) o.startBinding = el.startBinding;
    if (el.endBinding) o.endBinding = el.endBinding;
    if (el.points) o.points = el.points;
    if (el.type === "text") { o.text = el.text; o.fontSize = el.fontSize; o.containerId = el.containerId; o.textAlign = el.textAlign; }
    if (includeText) { const t = this.boundText(el, all); if (t) o.text = t; }
    return o;
  }

  // ───────────────────── UPDATE / DELETE ─────────────────────
  private async op_updateElement(p: any) {
    const ea = this.EA;
    const view = this.loadView();
    if (!view.find((e: any) => e.id === p.id)) return { success: false, error: "Не знайдено" };
    const el = ea.getElement(p.id);
    if (!el) return { success: false, error: "Не знайдено в EA" };

    const direct = ["x", "y", "width", "height", "angle", "backgroundColor", "strokeColor",
      "strokeWidth", "strokeStyle", "fillStyle", "roughness", "opacity", "roundness",
      "link", "locked", "groupIds", "frameId", "index"];
    for (const k of direct) if (p[k] !== undefined) el[k] = p[k];

    if (p.text !== undefined && el.boundElements) {
      for (const ref of el.boundElements) {
        if (ref.type === "text") {
          const t = ea.getElement(ref.id);
          if (t) { t.text = p.text; t.rawText = p.text; t.originalText = p.text; if (p.fontSize) t.fontSize = p.fontSize; }
        }
      }
    } else if (p.text !== undefined && el.type === "text") {
      el.text = p.text; el.rawText = p.text; el.originalText = p.text; if (p.fontSize) el.fontSize = p.fontSize;
    }
    await this.commit();
    return { success: true };
  }

  private async op_deleteElement(p: any) {
    const ea = this.EA;
    const all = (ea.getViewElements() || []);
    const el = all.find((e: any) => e.id === p.id);
    if (!el) return { success: false, error: "Не знайдено" };
    const toDel = [el];
    if (el.boundElements) for (const ref of el.boundElements) {
      const b = all.find((e: any) => e.id === ref.id); if (b) toDel.push(b);
    }
    ea.deleteViewElements(toDel);
    return { success: true, deleted: toDel.length };
  }

  private async op_clearBoard() {
    const ea = this.EA;
    const all = (ea.getViewElements() || []);
    if (all.length) ea.deleteViewElements(all);
    return { success: true, deleted: all.length };
  }

  private op_setView(p: any) {
    this.EA.setView?.(p.target);
    return { success: true, target: p.target };
  }

  // ───────────────────── DIAGRAM ─────────────────────
  private async op_buildDiagram(p: any) {
    const ea = this.EA;
    this.loadView();
    const ids: string[] = [];
    for (const b of (p.blocks || [])) {
      this.applyStyle(b);
      const id = ea.addRect(b.x ?? 0, b.y ?? 0, b.width ?? 150, b.height ?? 60);
      const el = ea.getElement(id); if (el) el.roundness = { type: 3 };
      if (b.text) this.bindLabel(id, b.x ?? 0, b.y ?? 0, b.width ?? 150, b.height ?? 60, b.text, b.fontSize);
      if (b.link !== undefined && el) el.link = b.link;
      ids.push(id);
    }
    const resolve = (q: any): string | null => {
      const i = parseInt(q);
      if (!isNaN(i) && i >= 0 && i < ids.length) return ids[i];
      const j = (p.blocks || []).findIndex((b: any) => String(b.text).toLowerCase() === String(q).toLowerCase());
      return j >= 0 ? ids[j] : null;
    };
    for (const c of (p.connections || [])) {
      const a = resolve(c.from), b = resolve(c.to);
      if (a && b) ea.connectObjects(a, c.fromSide ?? null, b, c.toSide ?? null, { endArrowHead: "arrow", numberOfPoints: c.elbowed ? 1 : 0 });
    }
    await this.commit();
    return { success: true, blockIds: ids };
  }
}
