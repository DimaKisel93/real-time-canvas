# RealTimeCanvas — веб-интерфейс

Фронтенд-часть RealTimeCanvas — FigJam-подобная доска с стикерами, стрелками и комментариями на бесконечном холсте.

**Стек:** React 19 · TypeScript · Vite · Tailwind CSS v4 · Socket.io Client · Konva / react-konva

## Структура (Feature-Sliced Design)

```
web/
├── src/
│   ├── app/                    # App entry point and root
│   │   ├── main.tsx           # createRoot + App in StrictMode
│   │   └── App.tsx           # Shell: авторизация, доски, canvas-зона
│   │
│   ├── features/              # Feature slices
│   │   ├── auth/              # Auth feature
│   │   │   ├── lib/           # useAuth hook
│   │   │   │   └── useAuth.ts
│   │   │   └── ui/            # Auth UI components
│   │   │       ├── LoginForm.tsx
│   │   │       ├── RegisterForm.tsx
│   │   │       └── index.ts
│   │   │
│   │   └── canvas/            # Canvas feature
│   │       ├── lib/           # useCanvas hook
│   │       │   └── useCanvas.ts
│   │       ├── ui/            # Canvas UI components
│   │       │   ├── BoardHeader.tsx
│   │       │   ├── BoardJoiner.tsx
│   │       │   ├── ElementsList.tsx
│   │       │   ├── OnlineUsers.tsx
│   │       │   ├── CursorsList.tsx
│   │       │   ├── SelectionsList.tsx
│   │       │   └── CanvasActions.tsx
│   │       └── index.ts       # Barrel exports
│   │   │
│   │   ├── boards/            # Boards feature
│   │   │   ├── lib/           # useBoards hook
│   │   │   │   ├── useBoards.ts
│   │   │   │   └── index.ts   # Barrel exports
│   │   │   └── ui/            # Boards UI components
│   │   │       ├── BoardsList.tsx
│   │   │       └── index.ts   # Barrel exports
│   │
│   ├── entities/              # Entity definitions
│   │   ├── user/              # AuthUser, AuthUserPublic
│   │   │   └── user.ts
│   │   └── canvasElement/     # CanvasElement, RemoteCursor, RemoteSelection, PresenceUser
│   │       └── model.ts
│   │
│   ├── shared/                # Shared libraries
│   │   └── lib/               # api.ts, socket.ts
│   │
│   └── main.tsx              # Entry point (top-level)
├── eslint.config.js      # ESLint flat-конфиг
├── postcss.config.js     # @tailwindcss/postcss + autoprefixer
├── tailwind.config.js    # Tailwind v4 конфиг
├── vite.config.ts        # Vite + @vitejs/plugin-react
├── tsconfig.app.json / tsconfig.node.json
└── package.json
```

## useAuth (`src/features/auth/lib/useAuth.ts`)
Хук авторизации. Возвращает `{ user, loading, login, register, logout }`.
- `login(email, password)` → `AuthUser`
- `register(email, password, displayName)` → `AuthUser`
- `logout()` — очищает токен из `localStorage` и сбрасывает пользователя
- При монтировании проверяет токен в `localStorage`, если есть — вызывает `GET /auth/me`. Все запросы автоматически добавляют `Authorization: Bearer <token>`.

## useCanvas (`src/features/canvas/lib/useCanvas.ts`)
Хук WebSocket-сессии доски. Состояния: `elements`, `cursors`, `selections`, `onlineUsers`, `joined`. Методы: `createElement(data)`, `updateElement(data)`, `deleteElement(id)`, `addSelection(elementIds)`, `removeSelection(elementIds)`, `clearSelection()`, `sendCursorMove(x, y)`. Подключается к namespace `/canvas`, отправляет `'board:join'` после подключения, подписывается на `board:joined`, `cursor:move`, `selection:change`, `element:*`, `typing:*`, `presence:*`.

## api (`src/shared/lib/api.ts`)
REST-клиент на native `fetch`. Методы `get<T>`, `post<T>`, `put<T,D>`, `delete(endpoint)`. Автоматически добавляет `Authorization: Bearer <token>` если токен есть. Экспортирует интерфейс `AuthUser`.

## socket (`src/shared/lib/socket.ts`)
Типизированный Socket.io-клиент `CanvasSocket` над `io(VITE_WS_BASE_URL)/canvas`. Карты событий `CanvasEventsMap` (входящие) и `EmitMap` (исходящие): `board:join/left`, `presence:joined/left/list`, `cursor:move`, `selection:add/remove/clear`, `element:create/update/delete/conflict`, `typing:start/stop`, `arrow:*`, `comments:*`.

## Переменные окружения
```bash
VITE_API_BASE_URL=http://localhost:3000
VITE_WS_BASE_URL=http://localhost:3000
```

## Команды
| Команда | Описание |
|---------|----------|
| `pnpm dev` | Start dev server (Vite HMR) |
| `pnpm build` | Production build (`tsc -b && vite build`) |
| `pnpm lint` | ESLint |
| `pnpm preview` | Preview сборки |


## Взаимодействие с бэкендом

**REST:**
- `POST /auth/register` (без токена) → `{ accessToken, user }`
- `POST /auth/login` (без токена) → `{ accessToken, user }`
- `GET /auth/me` (JWT) → текущий пользователь
- `POST /users` (без токена) → регистрация без аутентификации
- `GET /users/:id` (JWT) → публичный профиль

**WebSocket (namespace `/canvas`):**
- `board:join` — присоединиться к доске
- `board:left` — покинуть
- `presence:joined / left / list` — онлайн пользователи
- `cursor:move` — координаты курсора другого пользователя
- `selection:add / remove / clear` — выделение элементов
- `element:create / update / delete / conflict` — управление элементами (optimistic locking)
- `typing:start / stop` — индикатор ввода
- `arrow/create/update/delete` — стрелки
- `comments:*` — комментарии

## Разработка
1. Запустите бэкенд по root [`README.md`](../README.md): `cp .env.example .env && docker compose up -d`
2. В папке `web`: `pnpm install && pnpm dev`
3. Откройте `http://localhost:5173` (или порт, указанный Vite)

