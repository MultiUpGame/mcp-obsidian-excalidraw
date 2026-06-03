/**
 * MCP Server для управления Excalidraw в Obsidian
 * 
 * Сервер предоставляет инструменты через MCP протокол
 * и общается с Obsidian через HTTP API
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import express from "express";
import cors from "cors";

// Конфигурация
const OBSIDIAN_BRIDGE_URL = "http://localhost:14790";
const HTTP_PORT = 14791;

// Состояние сервера
let boardState = null;

// ============================================================
// Функции общения с Obsidian
// ============================================================

async function sendToObsidian(action, params = {}) {
  try {
    const response = await fetch(`${OBSIDIAN_BRIDGE_URL}/api`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...params })
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.json();
  } catch (error) {
    console.error("Ошибка связи с Obsidian:", error.message);
    return { success: false, error: error.message };
  }
}

async function getBoardState() {
  if (!boardState) {
    boardState = await sendToObsidian("getState");
  }
  return boardState;
}

// ============================================================
// MCP Server
// ============================================================

const server = new McpServer({
  name: "excalidraw-mcp",
  version: "1.0.0"
});

// --- addRect ---
server.registerTool(
  "addRect",
  {
    title: "Добавить прямоугольник",
    description: "Создает прямоугольник с текстом на доске Excalidraw",
    inputSchema: {
      x: z.number().describe("Позиция X (левый верхний угол)"),
      y: z.number().describe("Позиция Y"),
      width: z.number().describe("Ширина"),
      height: z.number().describe("Высота"),
      text: z.string().optional().describe("Текст внутри"),
      backgroundColor: z.string().optional().describe("Цвет фона (#hex)"),
      strokeColor: z.string().optional().describe("Цвет рамки (#hex)"),
      strokeWidth: z.number().optional().describe("Толщина рамки"),
      link: z.string().optional().describe("Ссылка ([[WikiLink]] или URL)"),
    },
  },
  async ({ x, y, width, height, text, backgroundColor, strokeColor, strokeWidth, link }) => {
    const result = await sendToObsidian("addRect", {
      x, y, width, height, text, backgroundColor, strokeColor, strokeWidth, link
    });
    return {
      content: [{ type: "text", text: result.success ? `Создан прямоугольник: ${result.id}` : `Ошибка: ${result.error}` }]
    };
  }
);

// --- addText ---
server.registerTool(
  "addText",
  {
    title: "Добавить текст",
    description: "Создает текстовый элемент на доске",
    inputSchema: {
      x: z.number().describe("Позиция X"),
      y: z.number().describe("Позиция Y"),
      text: z.string().describe("Текст"),
      fontSize: z.number().optional().describe("Размер шрифта"),
      textAlign: z.enum(["left", "center", "right"]).optional().describe("Выравнивание"),
    },
  },
  async ({ x, y, text, fontSize, textAlign }) => {
    const result = await sendToObsidian("addText", { x, y, text, fontSize, textAlign });
    return {
      content: [{ type: "text", text: result.success ? `Создан текст: ${result.id}` : `Ошибка: ${result.error}` }]
    };
  }
);

// --- addEllipse ---
server.registerTool(
  "addEllipse",
  {
    title: "Добавить круг/эллипс",
    description: "Создает эллипс с текстом",
    inputSchema: {
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
      text: z.string().optional(),
      backgroundColor: z.string().optional(),
    },
  },
  async (params) => {
    const result = await sendToObsidian("addEllipse", params);
    return {
      content: [{ type: "text", text: result.success ? `Создан эллипс: ${result.id}` : `Ошибка: ${result.error}` }]
    };
  }
);

// --- addDiamond ---
server.registerTool(
  "addDiamond",
  {
    title: "Добавить ромб",
    description: "Создает ромб с текстом",
    inputSchema: {
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
      text: z.string().optional(),
      backgroundColor: z.string().optional(),
    },
  },
  async (params) => {
    const result = await sendToObsidian("addDiamond", params);
    return {
      content: [{ type: "text", text: result.success ? `Создан ромб: ${result.id}` : `Ошибка: ${result.error}` }]
    };
  }
);

// --- addArrow ---
server.registerTool(
  "addArrow",
  {
    title: "Добавить стрелку",
    description: "Создает стрелку между двумя точками или элементами",
    inputSchema: {
      fromId: z.string().optional().describe("ID начального элемента (если привязка)"),
      toId: z.string().optional().describe("ID конечного элемента (если привязка)"),
      fromSide: z.enum(["top", "bottom", "left", "right"]).optional().describe("Сторона начального элемента"),
      toSide: z.enum(["top", "bottom", "left", "right"]).optional().describe("Сторона конечного элемента"),
      x1: z.number().optional().describe("X начальной точки (если без привязки)"),
      y1: z.number().optional().describe("Y начальной точки"),
      x2: z.number().optional().describe("X конечной точки"),
      y2: z.number().optional().describe("Y конечной точки"),
      endArrowhead: z.enum(["arrow", "dot", "bar", "triangle"]).optional().describe("Тип наконечника"),
      elbowed: z.boolean().optional().describe("Угловатая стрелка"),
    },
  },
  async (params) => {
    const result = await sendToObsidian("addArrow", params);
    return {
      content: [{ type: "text", text: result.success ? `Создана стрелка: ${result.id}` : `Ошибка: ${result.error}` }]
    };
  }
);

// --- connectObjects ---
server.registerTool(
  "connectObjects",
  {
    title: "Соединить объекты",
    description: "Создает привязанную стрелку между двумя элементами",
    inputSchema: {
      objectA: z.string().describe("ID первого элемента"),
      connectionA: z.enum(["top", "bottom", "left", "right", "center"]).optional().describe("Сторона первого элемента (фиксируется через fixedPoint). Не указывать = авто (orbit)"),
      objectB: z.string().describe("ID второго элемента"),
      connectionB: z.enum(["top", "bottom", "left", "right", "center"]).optional().describe("Сторона второго элемента"),
      startArrowHead: z.enum(["arrow", "bar", "circle", "circle_outline", "triangle", "triangle_outline", "diamond", "diamond_outline", "none"]).nullable().optional(),
      endArrowHead: z.enum(["arrow", "bar", "circle", "circle_outline", "triangle", "triangle_outline", "diamond", "diamond_outline", "none"]).nullable().optional(),
      elbowed: z.boolean().optional().describe("Угловатая (ломаная) стрелка"),
      strokeColor: z.string().optional().describe("Цвет (#hex)"),
      strokeWidth: z.number().optional(),
      padding: z.number().optional().describe("Отступ от элемента"),
      startBindMode: z.enum(["orbit", "inside"]).optional(),
      endBindMode: z.enum(["orbit", "inside"]).optional(),
    },
  },
  async (params) => {
    const result = await sendToObsidian("connectObjects", params);
    return {
      content: [{ type: "text", text: result.success ? `Соединены: ${params.objectA} → ${params.objectB}` : `Ошибка: ${result.error}` }]
    };
  }
);

// --- updateElement ---
server.registerTool(
  "updateElement",
  {
    title: "Обновить элемент",
    description: "Изменяет свойства существующего элемента. Передавайте только те поля, которые нужно изменить.",
    inputSchema: {
      id: z.string().describe("ID элемента"),
      x: z.number().optional(),
      y: z.number().optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      backgroundColor: z.string().optional().describe("Цвет фона (#hex)"),
      strokeColor: z.string().optional().describe("Цвет рамки"),
      strokeWidth: z.number().optional(),
      text: z.string().optional().describe("Новый текст (если есть bound text)"),
      fontSize: z.number().optional(),
      textAlign: z.enum(["left", "center", "right"]).optional(),
      verticalAlign: z.enum(["top", "middle", "bottom"]).optional(),
      fontFamily: z.number().optional(),
      opacity: z.number().optional().describe("Прозрачность 0-100"),
      angle: z.number().optional(),
      fillStyle: z.string().optional(),
      strokeStyle: z.string().optional(),
      roughness: z.number().optional(),
      roundness: z.object({ type: z.number(), value: z.number().optional() }).optional(),
      link: z.string().optional().describe("Ссылка ([[WikiLink]] или URL)"),
      locked: z.boolean().optional(),
      groupIds: z.array(z.string()).optional(),
      frameId: z.string().nullable().optional(),
      index: z.string().optional(),
    },
  },
  async (params) => {
    const result = await sendToObsidian("updateElement", params);
    return {
      content: [{ type: "text", text: result.success ? `Обновлен: ${params.id}` : `Ошибка: ${result.error}` }]
    };
  }
);

// --- deleteElement ---
server.registerTool(
  "deleteElement",
  {
    title: "Удалить элемент",
    description: "Удаляет элемент с доски",
    inputSchema: {
      id: z.string().describe("ID элемента для удаления"),
    },
  },
  async ({ id }) => {
    const result = await sendToObsidian("deleteElement", { id });
    return {
      content: [{ type: "text", text: result.success ? `Удален: ${id}` : `Ошибка: ${result.error}` }]
    };
  }
);

// --- getElements ---
server.registerTool(
  "getElements",
  {
    title: "Получить элементы",
    description: "Возвращает элементы доски. Можно фильтровать и выбирать поля.",
    inputSchema: {
      type: z.union([z.string(), z.array(z.string())]).optional().describe("Фильтр по типу: 'arrow', 'rectangle', или массив типов"),
      ids: z.array(z.string()).optional().describe("Только элементы с этими id"),
      textContains: z.string().optional().describe("Только элементы, чей текст содержит подстроку"),
      fields: z.array(z.string()).optional().describe("Вернуть только эти поля (напр. ['id','type','backgroundColor','angle']). Без указания — полный набор"),
      includeText: z.boolean().optional().describe("Добавить привязанный текст"),
    },
  },
  async (params) => {
    const result = await sendToObsidian("getElements", params);
    return {
      content: [{ type: "text", text: JSON.stringify(result.elements || [], null, 2) }]
    };
  }
);

// --- getElement ---
server.registerTool(
  "getElement",
  {
    title: "Получить элемент по ID",
    description: "Возвращает детали конкретного элемента",
    inputSchema: {
      id: z.string().describe("ID элемента"),
    },
  },
  async ({ id }) => {
    const result = await sendToObsidian("getElement", { id });
    return {
      content: [{ type: "text", text: result.element ? JSON.stringify(result.element, null, 2) : "Не найден" }]
    };
  }
);

// --- searchElements ---
server.registerTool(
  "searchElements",
  {
    title: "Поиск элементов по тексту",
    description: "Находит элементы по содержимому текста",
    inputSchema: {
      query: z.string().describe("Текст для поиска"),
    },
  },
  async ({ query }) => {
    const result = await sendToObsidian("searchElements", { query });
    return {
      content: [{ type: "text", text: JSON.stringify(result.elements || [], null, 2) }]
    };
  }
);

// --- buildDiagram ---
server.registerTool(
  "buildDiagram",
  {
    title: "Построить диаграмму",
    description: "Создает сложную диаграмму из нескольких блоков со связями",
    inputSchema: {
      title: z.string().optional().describe("Заголовок диаграммы"),
      blocks: z.array(z.object({
        text: z.string(),
        x: z.number(),
        y: z.number(),
        width: z.number().optional(),
        height: z.number().optional(),
        backgroundColor: z.string().optional(),
        link: z.string().optional().describe("Ссылка ([[WikiLink]] или URL)"),
      })).describe("Массив блоков"),
      connections: z.array(z.object({
        from: z.string().describe("Текст или индекс начального блока"),
        to: z.string().describe("Текст или индекс конечного блока"),
        elbowed: z.boolean().optional(),
      })).optional().describe("Связи между блоками"),
    },
  },
  async ({ title, blocks, connections }) => {
    const result = await sendToObsidian("buildDiagram", { title, blocks, connections });
    return {
      content: [{ type: "text", text: result.success 
        ? `Диаграмма создана: ${result.blockIds?.length || 0} блоков` 
        : `Ошибка: ${result.error}` }]
    };
  }
);

// --- clearBoard ---
server.registerTool(
  "clearBoard",
  {
    title: "Очистить доску",
    description: "Удаляет все элементы с доски",
    inputSchema: {},
  },
  async () => {
    const result = await sendToObsidian("clearBoard");
    return {
      content: [{ type: "text", text: result.success ? "Доска очищена" : `Ошибка: ${result.error}` }]
    };
  }
);

// --- setView ---
server.registerTool(
  "setView",
  {
    title: "Выбрать доску",
    description: "Устанавливает целевую доску для операций",
    inputSchema: {
      target: z.enum(["first", "active"]).describe("first — первая открытая, active — текущая"),
    },
  },
  async ({ target }) => {
    const result = await sendToObsidian("setView", { target });
    return {
      content: [{ type: "text", text: result.success ? `Выбрана доска: ${target}` : `Ошибка: ${result.error}` }]
    };
  }
);

// --- addLine ---
server.registerTool(
  "addLine",
  {
    title: "Добавить линию",
    description: "Создает линию по точкам",
    inputSchema: {
      points: z.array(z.array(z.number())).optional().describe("Массив точек [[x,y],...]"),
      x1: z.number().optional(), y1: z.number().optional(),
      x2: z.number().optional(), y2: z.number().optional(),
      strokeColor: z.string().optional(),
      strokeWidth: z.number().optional(),
      strokeStyle: z.enum(["solid", "dashed", "dotted"]).optional(),
    },
  },
  async (params) => {
    const result = await sendToObsidian("addLine", params);
    return { content: [{ type: "text", text: result.success ? `Создана линия: ${result.id}` : `Ошибка: ${result.error}` }] };
  }
);

// ============================================================
// GENERIC — полный доступ к ExcalidrawAutomate (для всего, чего нет в инструментах выше)
// ============================================================

// --- eaMethods: справочник доступных методов EA ---
server.registerTool(
  "eaMethods",
  {
    title: "Список методов EA",
    description: "Возвращает все доступные методы ExcalidrawAutomate и ключи style. Используй перед eaCall/eaScript, чтобы узнать что доступно.",
    inputSchema: {},
  },
  async () => {
    const result = await sendToObsidian("eaMethods");
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- eaCall: вызвать любой метод EA ---
server.registerTool(
  "eaCall",
  {
    title: "Вызвать метод EA",
    description: "Вызывает любой метод ExcalidrawAutomate напрямую. Для возможностей, которых нет в специализированных инструментах (addImage, addFrame, addMermaid, группы, z-index, экспорт и т.д.). Список методов — через eaMethods.",
    inputSchema: {
      method: z.string().describe("Имя метода EA, напр. 'addImage'"),
      args: z.array(z.any()).optional().describe("Аргументы метода по порядку"),
      commit: z.boolean().optional().describe("Закоммитить в доску после (по умолч. true)"),
      loadView: z.boolean().optional().describe("Загрузить элементы доски в EA перед вызовом (по умолч. true)"),
    },
  },
  async (params) => {
    const result = await sendToObsidian("ea_call", params);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// --- eaScript: выполнить произвольный EA-скрипт ---
server.registerTool(
  "eaScript",
  {
    title: "Выполнить EA-скрипт",
    description: "Выполняет произвольный JS-код с доступом к ExcalidrawAutomate. В теле доступны: ea (API), view (текущие элементы), plugin. Верни результат через return. Это 'запасной ход' для любой операции, которой нет среди инструментов. Пример code: \"const id=ea.addImage(100,100,'path.png'); return id;\"",
    inputSchema: {
      code: z.string().describe("Тело JS-функции (async). Доступны ea, view, plugin. Возвращай данные через return."),
      commit: z.boolean().optional().describe("Закоммитить в доску после (по умолч. true)"),
      loadView: z.boolean().optional().describe("Загрузить элементы доски в EA перед запуском (по умолч. true)"),
    },
  },
  async (params) => {
    const result = await sendToObsidian("eaScript", params);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

// ============================================================
// HTTP API для Obsidian Bridge
// ============================================================

const app = express();
app.use(cors());
app.use(express.json());

// Health check
app.get("/health", (req, res) => {
  res.json({ status: "ok", obsidianConnected: false });
});

// Запуск MCP Server
async function main() {
  // Запускаем HTTP сервер
  const httpServer = app.listen(HTTP_PORT, () => {
    console.log(`🌐 HTTP API: http://localhost:${HTTP_PORT}`);
    console.log(`📡 Ожидание подключения Obsidian Bridge...`);
  });

  // MCP через stdio
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.log("✅ MCP Server запущен (stdio)");
}

main().catch(console.error);
