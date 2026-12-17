# jiracopy

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Vue (Official)](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Recommended Browser Setup

- Chromium-based browsers (Chrome, Edge, Brave, etc.):
  - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
  - [Turn on Custom Object Formatter in Chrome DevTools](http://bit.ly/object-formatters)
- Firefox:
  - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)
  - [Turn on Custom Object Formatter in Firefox DevTools](https://fxdx.dev/firefox-devtools-custom-object-formatters/)

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Compile and Minify for Production

```sh
npm run build
```

## CLI для ИИ-агента (`npm run task`)

Позволяет ИИ-агенту (или разработчику из терминала) создавать задачи, менять их статус/колонку и назначать исполнителей через аккаунт участника workspace.

### Настройка

1. Зарегистрируйте отдельный аккаунт для агента и добавьте его в нужный workspace (рекомендуется роль `admin`, чтобы он мог создавать задачи, либо выдайте `INSERT` на `tasks` для `member` в Supabase RLS).
2. Скопируйте `.env.example` в `.env` и заполните `AGENT_EMAIL`, `AGENT_PASSWORD` (и при желании `AGENT_WORKSPACE`).

### Команды

```sh
npm run task -- workspaces
npm run task -- list --json
npm run task -- create --title "Починить форму входа" --status "В работе" --priority "Высокий" --assignee "Иван"
npm run task -- status <task_id> "На проверке"
npm run task -- assign <task_id> "Анна"
npm run task -- delete <task_id>
```

Поддерживаются алиасы статусов (`todo`, `in_progress`, `review`, `done`) и приоритетов (`low`, `medium`, `high`, `critical`), а также флаг `--json`.
