# Excalidraw MCP — Приклади

## ⛔ КРИТИЧНО: Переноси рядків

**Завжди використовуй `\n` — НІКОЛИ `\\n`!**

```json
// ✅ ПРАВИЛЬНО — текст з переносами рядків:
{
  "action": "updateElement",
  "id": "блок_id",
  "text": "Заголовок\n\n• Пункт 1\n• Пункт 2\n• Пункт 3"
}

// ❌ НЕПРАВИЛЬНО — побачиш \n у тексті:
{
  "action": "updateElement",
  "id": "блок_id",
  "text": "Заголовок\\n\\n• Пункт 1\\n• Пункт 2"
}
```

---

## 1. Створити блок з текстом

```json
{
  "action": "addRect",
  "x": 100, "y": 100, "width": 200, "height": 80,
  "text": "Привіт світ!",
  "backgroundColor": "#74c0fc",
  "strokeColor": "#1e1e1e",
  "strokeWidth": 2
}
```

---

## 2. Створити блок БЕЗ тексту, потім додати

```json
// Крок 1: Створити пустий блок
{
  "action": "addRect",
  "x": 100, "y": 100, "width": 200, "height": 80,
  "text": "",
  "backgroundColor": "#fcc419"
}

// Крок 2: Додати текст
{
  "action": "updateElement",
  "id": "блок_id",
  "text": "Текст додано!",
  "fontSize": 18
}
```

---

## 3. Оновити існуючий блок

```json
{
  "action": "updateElement",
  "id": "abc123",
  "x": 200, "y": 150,
  "width": 300, "height": 100,
  "backgroundColor": "#ff6b6b",
  "text": "Новий текст",
  "fontSize": 24
}
```

---

## 4. Пошук і оновлення

```json
// Крок 1: Знайти блок
{ "action": "searchElements", "query": "Multi Movement" }
// Повертає: { "elements": [{ "id": "xyz789", "text": "Multi Movement" }] }

// Крок 2: Оновити
{
  "action": "updateElement",
  "id": "xyz789",
  "backgroundColor": "#40c057",
  "text": "Оновлено!"
}
```

---

## 5. З'єднати два блоки стрілкою

```json
// Спочатку створити блоки
{ "action": "addRect", "x": 100, "y": 100, "width": 150, "height": 60, "text": "Блок A" }
{ "action": "addRect", "x": 350, "y": 100, "width": 150, "height": 60, "text": "Блок B" }

// Потім з'єднати
{
  "action": "connectObjects",
  "objectA": "id_блоку_A",
  "connectionA": "right",
  "objectB": "id_блоку_B", 
  "connectionB": "left",
  "endArrowHead": "arrow"
}
```

---

## 6. Побудувати діаграму

```json
{
  "action": "buildDiagram",
  "blocks": [
    { "text": "Frontend", "x": 50, "y": 100, "backgroundColor": "#74c0fc" },
    { "text": "Backend", "x": 300, "y": 100, "backgroundColor": "#40c057" },
    { "text": "Database", "x": 550, "y": 100, "backgroundColor": "#fcc419" }
  ],
  "connections": [
    { "from": "Frontend", "to": "Backend" },
    { "from": "Backend", "to": "Database" }
  ]
}
```

---

## 7. Отримати всі елементи

```json
{
  "action": "getElements",
  "includeText": true
}
```

---

## 8. Видалити елемент

```json
{
  "action": "deleteElement",
  "id": "блок_id"
}
```

⚠️ **НЕ видаляй текстові елементи напряму!**

---

## 9. Очистити дошку

```json
{
  "action": "clearBoard"
}
```

⚠️ **Це незворотня дія!**
