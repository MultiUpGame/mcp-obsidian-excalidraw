import { Plugin, Notice } from "obsidian";
import * as http from "http";

const BRIDGE_PORT = 14790;

interface ExcalidrawElement {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  strokeColor: string;
  backgroundColor: string;
  fillStyle: string;
  strokeWidth: number;
  strokeStyle: string;
  roughness: number;
  opacity: number;
  groupIds: string[];
  frameId: string | null;
  index: string;
  roundness: any;
  seed: number;
  version: number;
  versionNonce: number;
  isDeleted: boolean;
  boundElements: any[] | null;
  updated: number;
  link: string | null;
  locked: boolean;
  text?: string;
  rawText?: string;
  fontSize?: number;
  fontFamily?: number;
  textAlign?: string;
  verticalAlign?: string;
  containerId?: string | null;
  originalText?: string;
  autoResize?: boolean;
  lineHeight?: number;
  startBinding?: any;
  endBinding?: any;
  startArrowhead?: string | null;
  endArrowhead?: string | null;
  points?: number[][];
  elbowed?: boolean;
}

class ExcalidrawMCPBridgePlugin extends Plugin {
  private ea: any = null;
  private httpServer: http.Server | null = null;

  async onload() {
    console.log("🔌 Excalidraw MCP Bridge загружается...");

    this.app.workspace.onLayoutReady(async () => {
      this.ea = (window as any).ExcalidrawAutomate;

      if (!this.ea) {
        console.error("❌ ExcalidrawAutomate не найден!");
        new Notice("Excalidraw MCP Bridge: Excalidraw не установлен!");
        return;
      }

      console.log("✅ ExcalidrawAutomate подключен");
      this.startHttpServer();
    });
  }

  private startHttpServer() {
    this.httpServer = http.createServer((req: any, res: any) => {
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
        req.on("data", (chunk: string) => { body += chunk; });
        req.on("end", async () => {
          try {
            const { action, ...params } = JSON.parse(body);
            const result = await this.exec(action, params);
            setHeaders();
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify(result));
          } catch (e: any) {
            setHeaders();
            res.writeHead(500, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ success: false, error: e.message }));
          }
        });
        return;
      }

      res.writeHead(404);
      res.end("Not Found");
    });

    this.httpServer.listen(BRIDGE_PORT, () => {
      console.log(`🌐 MCP Bridge: порт ${BRIDGE_PORT}`);
      new Notice(`Excalidraw MCP Bridge запущен (порт ${BRIDGE_PORT})`);
    });
  }

  private async exec(action: string, p: any): Promise<any> {
    if (!this.ea) return { success: false, error: "EA не подключен" };

    const fn = (this as any)[action];
    if (!fn) return { success: false, error: `Неизвестное: ${action}` };

    try { return await fn.call(this, p); }
    catch (e: any) { return { success: false, error: e.message }; }
  }

  private getState() {
    const els = this.ea.getViewElements?.() || [];
    return { success: true, elements: els.filter((e: ExcalidrawElement) => !e.isDeleted) };
  }

  private addRect(p: any) {
    const id = this.uid();
    const w = p.width || 150, h = p.height || 60;
    const rect: ExcalidrawElement = this.makeEl("rectangle", p.x, p.y, w, h) as ExcalidrawElement;
    rect.backgroundColor = p.backgroundColor || "#74c0fc";
    rect.strokeColor = p.strokeColor || "#1e1e1e";
    rect.strokeWidth = p.strokeWidth || 2;
    rect.roundness = { type: 3, value: 12 };
    rect.boundElements = [];

    if (p.text) {
      const tid = this.uid();
      rect.boundElements!.push({ type: "text", id: tid });
      this.ea.addElementsToView([this.makeText(tid, p.x, p.y, w, p.text, id)], false, false);
    }

    this.ea.addElementsToView([rect], false, false);
    this.ea.addElementsToView(false, true);
    return { success: true, id };
  }

  private addText(p: any) {
    const id = this.uid();
    const fs = p.fontSize || 20;
    const el = this.makeText(id, p.x, p.y, p.text.length * fs * 0.6, p.text, null) as ExcalidrawElement;
    el.fontSize = fs;
    el.textAlign = p.textAlign || "left";
    this.ea.addElementsToView([el], false, true);
    return { success: true, id };
  }

  private addEllipse(p: any) {
    const id = this.uid();
    const el = this.makeEl("ellipse", p.x, p.y, p.width || 80, p.height || 80) as ExcalidrawElement;
    el.backgroundColor = p.backgroundColor || "#40c057";
    el.roundness = { type: 2 };
    this.ea.addElementsToView([el], false, true);
    return { success: true, id };
  }

  private addDiamond(p: any) {
    const id = this.uid();
    const el = this.makeEl("diamond", p.x, p.y, p.width || 80, p.height || 60) as ExcalidrawElement;
    el.backgroundColor = p.backgroundColor || "#fcc419";
    el.roundness = { type: 2 };
    this.ea.addElementsToView([el], false, true);
    return { success: true, id };
  }

  private addArrow(p: any) {
    const id = this.uid();
    const els = this.allEls();
    let sx = p.x1 || 0, sy = p.y1 || 0, ex = p.x2 || 100, ey = p.y2 || 100;
    let sb = null, eb = null;

    if (p.fromId && p.toId) {
      const a = els.find((e: ExcalidrawElement) => e.id === p.fromId);
      const b = els.find((e: ExcalidrawElement) => e.id === p.toId);
      if (!a || !b) return { success: false, error: "Не найдены" };
      const ap = this.bp(a, p.fromSide || "right"), bpt = this.bp(b, p.toSide || "left");
      sx = ap.x; sy = ap.y; ex = bpt.x; ey = bpt.y;
      sb = { elementId: p.fromId, mode: "inside", fixedPoint: ap.fixed };
      eb = { elementId: p.toId, mode: "orbit", fixedPoint: bpt.fixed };
      if (a.boundElements) a.boundElements.push({ id, type: "arrow" });
      if (b.boundElements) b.boundElements.push({ id, type: "arrow" });
    }

    const arrow = this.makeEl("arrow", sx, sy, Math.abs(ex - sx), Math.abs(ey - sy)) as ExcalidrawElement;
    arrow.startBinding = sb; arrow.endBinding = eb;
    arrow.startArrowhead = null; arrow.endArrowhead = p.endArrowhead || "arrow";
    arrow.points = [[0, 0], [ex - sx, ey - sy]];
    arrow.roundness = { type: 2 }; arrow.boundElements = []; arrow.elbowed = p.elbowed || false;
    this.ea.addElementsToView([arrow], false, true);
    return { success: true, id };
  }

  private connectObjects(p: any) {
    const els = this.allEls();
    const a = els.find((e: ExcalidrawElement) => e.id === p.objectA);
    const b = els.find((e: ExcalidrawElement) => e.id === p.objectB);
    if (!a || !b) return { success: false, error: "Не найдены" };

    const id = this.uid();
    const ap = this.bp(a, p.connectionA), bpt = this.bp(b, p.connectionB);
    const arrow = this.makeEl("arrow", ap.x, ap.y, Math.abs(bpt.x - ap.x), Math.abs(bpt.y - ap.y)) as ExcalidrawElement;
    arrow.startBinding = { elementId: p.objectA, mode: "inside", fixedPoint: ap.fixed };
    arrow.endBinding = { elementId: p.objectB, mode: "orbit", fixedPoint: bpt.fixed };
    arrow.startArrowhead = p.startArrowHead || "none";
    arrow.endArrowhead = p.endArrowHead || "arrow";
    arrow.points = [[0, 0], [bpt.x - ap.x, bpt.y - ap.y]];
    arrow.roundness = { type: 2 }; arrow.boundElements = [];
    this.ea.addElementsToView([arrow], false, true);
    if (a.boundElements) a.boundElements.push({ id, type: "arrow" });
    if (b.boundElements) b.boundElements.push({ id, type: "arrow" });
    return { success: true, id };
  }

  private updateElement(p: any) {
    const els = this.allEls();
    const el = els.find((e: ExcalidrawElement) => e.id === p.id);
    if (!el) return { success: false, error: "Не найден" };

    if (p.x !== undefined) el.x = p.x;
    if (p.y !== undefined) el.y = p.y;
    if (p.width !== undefined) el.width = p.width;
    if (p.height !== undefined) el.height = p.height;
    if (p.backgroundColor) el.backgroundColor = p.backgroundColor;
    if (p.strokeColor) el.strokeColor = p.strokeColor;
    if (p.strokeWidth) el.strokeWidth = p.strokeWidth;
    if (p.opacity) el.opacity = p.opacity;
    if (p.link !== undefined) {
      el.link = p.link;
      el.hasTextLink = !!p.link;
    }

    if (p.text && el.boundElements) {
      for (const ref of el.boundElements) {
        if (ref.type === "text") {
          const t = els.find((e: ExcalidrawElement) => e.id === ref.id);
          if (t) { t.text = p.text; t.rawText = p.text; t.originalText = p.text; if (p.fontSize) t.fontSize = p.fontSize; }
        }
      }
    }

    this.ea.addElementsToView(false, true);
    return { success: true };
  }

  private deleteElement(p: any) {
    const el = this.allEls().find((e: ExcalidrawElement) => e.id === p.id);
    if (!el) return { success: false, error: "Не найден" };
    el.isDeleted = true;
    this.ea.addElementsToView(false, true);
    return { success: true };
  }

  private getElements(p: any) {
    const els = this.allEls().filter((e: ExcalidrawElement) => !e.isDeleted);
    const res = els.map((el: ExcalidrawElement) => {
      const item: any = { id: el.id, type: el.type, x: el.x, y: el.y, width: el.width, height: el.height };
      if (el.link) {
        item.link = el.link;
        item.hasTextLink = el.hasTextLink;
      }
      if (p.includeText && el.boundElements) {
        for (const ref of el.boundElements) {
          if (ref.type === "text") {
            const t = this.allEls().find((e: ExcalidrawElement) => e.id === ref.id);
            if (t) item.text = t.text;
          }
        }
      }
      return item;
    });
    return { success: true, elements: res };
  }

  private getElement(p: any) {
    const el = this.allEls().find((e: ExcalidrawElement) => e.id === p.id);
    if (!el || el.isDeleted) return { success: false, error: "Не найден" };
    return { success: true, element: el };
  }

  private searchElements(p: any) {
    const results: any[] = [];
    for (const el of this.allEls()) {
      if (el.isDeleted || el.type !== "rectangle" || !el.boundElements) continue;
      for (const ref of el.boundElements) {
        if (ref.type === "text") {
          const t = this.allEls().find((e: ExcalidrawElement) => e.id === ref.id);
          if (t && t.text?.toLowerCase().includes(p.query.toLowerCase())) results.push({ id: el.id, text: t.text });
        }
      }
    }
    return { success: true, elements: results };
  }

  private async buildDiagram(p: any) {
    const ids: string[] = [];
    for (const b of p.blocks) {
      const id = this.uid();
      const rect = this.makeEl("rectangle", b.x, b.y, b.width || 150, b.height || 60) as ExcalidrawElement;
      rect.backgroundColor = b.backgroundColor || "#74c0fc";
      rect.roundness = { type: 3, value: 12 };
      rect.boundElements = [];
      if (b.text) {
        const tid = this.uid();
        rect.boundElements!.push({ type: "text", id: tid });
        this.ea.addElementsToView([this.makeText(tid, b.x, b.y, rect.width, b.text, id)], false, false);
      }
      this.ea.addElementsToView([rect], false, false);
      ids.push(id);
    }
    if (p.connections) {
      for (const c of p.connections) {
        const fid = this.resolve(c.from, ids, p.blocks);
        const tid = this.resolve(c.to, ids, p.blocks);
        if (fid && tid) this.connectObjects({ objectA: fid, connectionA: "right", objectB: tid, connectionB: "left" });
      }
    }
    this.ea.addElementsToView(false, true);
    return { success: true, blockIds: ids };
  }

  private clearBoard() {
    for (const el of this.allEls()) el.isDeleted = true;
    this.ea.addElementsToView(false, true);
    return { success: true };
  }

  private setView(p: any) {
    this.ea.setView?.(p.target);
    return { success: true };
  }

  // --- helpers ---
  private uid() { return Math.random().toString(36).substring(2, 10) + Date.now().toString(36); }
  private allEls() { return this.ea.getViewElements?.() || []; }

  private makeEl(type: string, x: number, y: number, w: number, h: number): Partial<ExcalidrawElement> {
    return {
      id: this.uid(), type, x, y, width: w, height: h, angle: 0,
      strokeColor: "#1e1e1e", backgroundColor: "#74c0fc", fillStyle: "solid",
      strokeWidth: 2, strokeStyle: "solid", roughness: 1, opacity: 100,
      groupIds: [], frameId: null, index: "aZ", seed: Math.random() * 1e6 | 0,
      version: 1, versionNonce: Math.random() * 1e6 | 0, isDeleted: false,
      boundElements: [], updated: Date.now(), link: null, locked: false
    };
  }

  private makeText(id: string, x: number, y: number, w: number, text: string, cid: string | null): ExcalidrawElement {
    return {
      id, type: "text", x, y, width: w, height: 30, angle: 0,
      strokeColor: "#1e1e1e", backgroundColor: "transparent", fillStyle: "solid",
      strokeWidth: 1, strokeStyle: "solid", roughness: 1, opacity: 100,
      groupIds: [], frameId: null, index: "aZV", roundness: null,
      seed: Math.random() * 1e6 | 0, version: 1, versionNonce: Math.random() * 1e6 | 0,
      isDeleted: false, boundElements: null, updated: Date.now(), locked: false, link: null, hasTextLink: false,
      text, rawText: text, fontSize: 16, fontFamily: 5, textAlign: "center", verticalAlign: "middle",
      containerId: cid, originalText: text, autoResize: true, lineHeight: 1.25
    } as ExcalidrawElement;
  }

  private bp(el: ExcalidrawElement, side: string) {
    const cx = el.x + el.width / 2, cy = el.y + el.height / 2;
    if (side === "left") return { x: el.x, y: cy, fixed: [0, 0.5] };
    if (side === "right") return { x: el.x + el.width, y: cy, fixed: [1, 0.5] };
    if (side === "top") return { x: cx, y: el.y, fixed: [0.5, 0] };
    if (side === "bottom") return { x: cx, y: el.y + el.height, fixed: [0.5, 1] };
    return { x: cx, y: cy, fixed: [0.5, 0.5] };
  }

  private resolve(q: string, ids: string[], blocks: any[]) {
    const i = parseInt(q);
    if (!isNaN(i) && i >= 0 && i < ids.length) return ids[i];
    for (let j = 0; j < blocks.length; j++) if (blocks[j].text?.toLowerCase() === q.toLowerCase()) return ids[j];
    return null;
  }

  onunload() {
    if (this.httpServer) this.httpServer.close();
    console.log("🔌 Excalidraw MCP Bridge выгружен");
  }
}

export default ExcalidrawMCPBridgePlugin;
