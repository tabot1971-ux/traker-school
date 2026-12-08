# 04. Данные, API и форматы

## 1. Архитектура

### 1.1. Рекомендуемая схема

```text
┌─────────────────────┐        HTTPS         ┌──────────────────────────┐
│ Браузер             │ ───────────────────► │ Nginx                    │
│ React SPA           │                      │ TLS, статика, прокси     │
│ (desktop/tablet/    │ ◄─────────────────── │ /api → приложение        │
│  mobile)            │        JSON          └────────────┬─────────────┘
└─────────────────────┘                                   │
                                                          ▼
                                              ┌──────────────────────────┐
                                              │ API + Worker (NestJS)    │
                                              │ REST /api/v1             │
                                              │ фоновые задачи, письма   │
                                              └───────┬─────────┬────────┘
                                                      │         │
                                       ┌──────────────▼──┐  ┌───▼─────────────┐
                                       │ PostgreSQL 15+  │  │ S3/MinIO         │
                                       │ данные, jobs    │  │ файлы            │
                                       └─────────────────┘  └─────────────────┘
                                                      │
                                               ┌──────▼──────┐
                                               │ SMTP        │
                                               │ Яндекс 360  │
                                               └─────────────┘
```

**Принципы:**
- модульный монолит, не микросервисы;
- SPA + REST API;
- файлы — в объектном хранилище или локальном томе с бэкапом;
- фоновые задачи — таблица `jobs` в PostgreSQL (без обязательного Redis);
- один сервер для 51 основной учётной записи достаточен; администратор может быть 52-й;
- все компоненты в Docker Compose.

### 1.2. Рекомендуемый стек

| Слой | Технология | Обоснование |
|---|---|---|
| Frontend | React 18 + TypeScript + Vite | Зрелость, скорость, кадры |
| UI | Tailwind CSS + shadcn/ui или MUI | Быстрая адаптивность, доступность |
| Роутинг | React Router | Стандарт |
| Данные | TanStack Query | Кэш, инвалидация, оптимистичные обновления |
| Формы | React Hook Form + Zod | Валидация на клиенте |
| Графики | Recharts | Простые адаптивные графики |
| Drag-and-drop | dnd-kit | Канбан и порядок этапов |
| Backend | Node.js 20 + NestJS | Структура, DI, валидация, OpenAPI |
| ORM | Prisma или TypeORM | Миграции, типы |
| БД | PostgreSQL 15+ | Надёжность, JSONB, полнотекстовый поиск |
| Файлы | S3-совместимое хранилище (MinIO) | Отделение файлов от БД |
| Письма | SMTP (Яндекс 360 / Mail.ru) | Без внешних сервисов |
| Деплой | Docker Compose + Nginx | Простота |
| CI/CD | GitHub Actions / GitLab CI | Линтеры, тесты, сборка |
| Мониторинг | Uptime-бот + Sentry (self-hosted) | Ошибки и доступность |

Допускается другой стек (например, Django + DRF), если выполнены функциональные и нефункциональные требования, а также предоставлены OpenAPI и миграции. Стек согласуется до старта.

### 1.3. Ожидаемая структура репозитория

```text
/apps
  /web                 # React SPA
  /api                 # NestJS API + worker
/packages
  /shared              # типы, схемы валидации, константы
/infra
  docker-compose.yml
  nginx.conf
  backup.sh
/docs                  # это ТЗ, инструкции, ADR
openapi.yaml
.env.example
```

---

## 2. Модель данных

### 2.1. Соглашения

- Первичные ключи — UUID v4.
- В БД — `snake_case`, в API — `camelCase`.
- Все временные метки — `timestamptz`, хранение в UTC, отображение Europe/Moscow.
- Даты без времени — `date`.
- Мягкое удаление/архивация — поля `archived_at` или `deleted_at`.
- Версионирование — целое `version` для оптимистичной блокировки.
- Денежные значения отсутствуют.
- Персональные данные — только сотрудники.

### 2.2. ER-схема

```text
directions 1 ─── * users
directions 1 ─── * goals
periods    1 ─── * goals
users      1 ─── * goals (owner_id)
users      1 ─── * goals (curator_id)

goals 1 ─── * stages
goals 1 ─── * tasks (напрямую, stage_id = null)
stages 1 ─── * tasks
tasks 1 ─── * checklist_items

goals/stages/tasks 1 ─── * comments
goals/stages/tasks/checklist_items 1 ─── * attachments
users 1 ─── * notifications
users 1 ─── * refresh_sessions
users 1 ─── * activity_log (actor)
```

### 2.3. Перечисления

| Enum | Значения |
|---|---|
| `user_role` | `director`, `admin`, `deputy`, `employee`, `teacher` |
| `user_status` | `invited`, `active`, `deactivated` |
| `goal_status` | `draft`, `active`, `paused`, `completed`, `cancelled` |
| `stage_status` | `not_started`, `in_progress`, `blocked`, `done`, `cancelled` |
| `task_status` | `not_started`, `in_progress`, `blocked`, `review`, `done`, `cancelled` |
| `priority` | `low`, `normal`, `high`, `critical` |
| `risk` | `none`, `planned`, `on_track`, `at_risk`, `overdue` |
| `progress_mode` | `auto`, `manual` |
| `visibility` | `public`, `participants` |
| `participant_role` | `executor`, `observer` |
| `review_status` | `none`, `pending`, `approved`, `returned` |
| `comment_entity` | `goal`, `stage`, `task` |
| `attachment_entity` | `goal`, `stage`, `task`, `checklist_item` |
| `email_status` | `pending`, `sent`, `failed`, `skipped` |
| `job_status` | `pending`, `processing`, `done`, `failed` |

### 2.4. Таблицы

#### `users`

| Поле | Тип | Ограничения | Описание |
|---|---|---|---|
| `id` | uuid | PK | |
| `email` | citext | unique, not null | Логин |
| `password_hash` | text | null | Null до принятия приглашения |
| `full_name` | varchar(150) | not null | ФИО |
| `role` | user_role | not null | Роль |
| `direction_id` | uuid | FK directions, not null | Направление |
| `position` | varchar(100) | null | Должность |
| `phone` | varchar(20) | null | Телефон |
| `avatar_key` | text | null | Ключ файла |
| `status` | user_status | not null, default invited | Статус |
| `invited_at` | timestamptz | null | |
| `activated_at` | timestamptz | null | |
| `last_login_at` | timestamptz | null | |
| `deactivated_at` | timestamptz | null | |
| `created_at` | timestamptz | not null | |
| `updated_at` | timestamptz | not null | |

Индексы: `lower(email)` unique, `(direction_id, role, status)`, `(status)`.

Частичный уникальный индекс: только один активный пользователь с ролью `director` и только один активный с ролью `admin`. При смене директора/администратора старый сначала деактивируется/меняет роль.

> Циклическая связь `directions.curator_id` ↔ `users.direction_id`: в миграции создавать `curator_id` nullable и добавлять внешний ключ после создания `users`.

#### `directions`

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK |
| `name` | varchar(100) | unique, not null |
| `description` | text | null |
| `curator_id` | uuid | FK users, null |
| `color` | varchar(7) | null, HEX |
| `archived_at` | timestamptz | null |
| `created_at`, `updated_at` | timestamptz | not null |

Куратор направления — пользователь с ролью `deputy`, `admin` или `director`.

#### `periods`

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK |
| `name` | varchar(100) | not null |
| `start_date` | date | not null |
| `end_date` | date | not null, ≥ start_date |
| `is_current` | boolean | default false |
| `archived_at` | timestamptz | null |
| `created_at`, `updated_at` | timestamptz | not null |

Частичный уникальный индекс: один `is_current = true`.

#### `goals`

| Поле | Тип | Ограничения | Описание |
|---|---|---|---|
| `id` | uuid | PK | |
| `title` | varchar(200) | not null | |
| `description` | text | null | |
| `direction_id` | uuid | FK, not null | |
| `period_id` | uuid | FK, not null | |
| `owner_id` | uuid | FK users, not null | Владелец |
| `curator_id` | uuid | FK users, null | Куратор |
| `start_date` | date | not null | |
| `due_date` | date | not null, ≥ start_date | |
| `priority` | priority | not null, default normal | |
| `status` | goal_status | not null, default draft | |
| `visibility` | visibility | not null, default public | |
| `progress` | smallint | 0..100, default 0 | Кэш |
| `progress_mode` | progress_mode | default auto | |
| `manual_progress` | smallint | 0..100, null | |
| `manual_reason` | text | null | |
| `manual_set_by` | uuid | FK users, null | |
| `manual_set_at` | timestamptz | null | |
| `risk` | risk | default planned | Кэш |
| `status_reason` | text | null | Пауза/отмена |
| `completed_at` | timestamptz | null | |
| `progress_updated_at` | timestamptz | null | |
| `archived_at` | timestamptz | null | |
| `created_by` | uuid | FK users | |
| `created_at`, `updated_at` | timestamptz | not null | |
| `version` | integer | default 1 | Оптимистичная блокировка |

Индексы: `(period_id, status, archived_at)`, `(direction_id)`, `(owner_id)`, `(curator_id)`, `(due_date)`, `(risk)`, `(status)`.

`owner_id` и `curator_id` должны ссылаться на пользователей с ролью `deputy`, `admin` или `director`; куратор по умолчанию — куратор направления. Если `curator_id` не задан, проверяющий задачи — куратор направления; если он же исполнитель — директор или администратор.

#### `goal_participants`

Только исполнители и наблюдатели. Владелец и куратор хранятся в `goals`.

| Поле | Тип | Ограничения |
|---|---|---|
| `goal_id` | uuid | FK goals, PK |
| `user_id` | uuid | FK users, PK |
| `role` | participant_role | not null |
| `created_at` | timestamptz | not null |

Уникальность `(goal_id, user_id)`. Индекс `(user_id)`.

При назначении задачи исполнитель автоматически добавляется с ролью `executor`, проверяющий и ответственный этапа — с ролью `observer`, если их ещё нет в списке. Удаление участника с активными задачами запрещено.

#### `stages`

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK |
| `goal_id` | uuid | FK goals, not null |
| `title` | varchar(200) | not null |
| `description` | text | null |
| `responsible_id` | uuid | FK users, null |
| `start_date` | date | not null |
| `due_date` | date | not null, ≥ start_date |
| `weight` | smallint | 1..10, default 1 |
| `status` | stage_status | default not_started |
| `progress` | smallint | 0..100, default 0 |
| `progress_mode` | progress_mode | default auto |
| `manual_progress` | smallint | null |
| `risk` | risk | default planned |
| `status_reason` | text | null — причина блокировки/отмены |
| `order_index` | integer | not null |
| `progress_updated_at` | timestamptz | null |
| `archived_at` | timestamptz | null |
| `created_at`, `updated_at` | timestamptz | not null |
| `version` | integer | default 1 |

Индексы: `(goal_id, order_index)`, `(responsible_id, status)`, `(due_date)`.

#### `tasks`

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK |
| `goal_id` | uuid | FK goals, not null |
| `stage_id` | uuid | FK stages, null — задача напрямую в цели |
| `title` | varchar(200) | not null |
| `description` | text | null |
| `assignee_id` | uuid | FK users, not null |
| `reviewer_id` | uuid | FK users, not null; заместитель, администратор или директор |
| `start_date` | date | not null |
| `due_date` | date | not null, ≥ start_date |
| `priority` | priority | default normal |
| `status` | task_status | default not_started |
| `weight` | smallint | 1..10, default 1 |
| `progress` | smallint | 0..100, default 0 |
| `progress_mode` | progress_mode | default auto |
| `manual_progress` | smallint | null |
| `review_status` | review_status | default none |
| `review_requested_at` | timestamptz | null |
| `review_comment` | text | null |
| `reviewed_by` | uuid | FK users, null |
| `reviewed_at` | timestamptz | null |
| `blocked_reason` | text | null |
| `cancelled_reason` | text | null |
| `completed_at` | timestamptz | null |
| `risk` | risk | default planned |
| `order_index` | integer | not null |
| `progress_updated_at` | timestamptz | null |
| `archived_at` | timestamptz | null |
| `created_by` | uuid | FK users |
| `created_at`, `updated_at` | timestamptz | not null |
| `version` | integer | default 1 |

**Целостность:** `stage_id` должен принадлежать тому же `goal_id`. Проверка в сервисе + составной внешний ключ `(stage_id, goal_id) → stages(id, goal_id)` при возможности. `reviewer_id` обязателен всегда, не может совпадать с `assignee_id`, должен ссылаться на пользователя с ролью `deputy`, `admin` или `director`. `stage_id = null` допустим только при отсутствии этапов у цели; при добавлении первого этапа задачи переносятся.

Индексы: `(assignee_id, status, due_date)`, `(reviewer_id, review_status)`, `(stage_id, order_index)`, `(goal_id)`, `(due_date)`, `(status)`, `(risk)`.

#### `checklist_items`

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK |
| `task_id` | uuid | FK tasks, not null |
| `title` | varchar(300) | not null |
| `weight` | smallint | 1..10, default 1 |
| `is_done` | boolean | default false |
| `done_at` | timestamptz | null |
| `done_by` | uuid | FK users, null |
| `comment` | varchar(500) | null |
| `order_index` | integer | not null |
| `created_by` | uuid | FK users |
| `created_at`, `updated_at` | timestamptz | not null |
| `deleted_at` | timestamptz | null |

Индексы: `(task_id, order_index)`, `(task_id, is_done)`.

#### `comments`

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK |
| `entity_type` | comment_entity | not null |
| `entity_id` | uuid | not null |
| `author_id` | uuid | FK users |
| `body` | text | 1..4000 |
| `parent_id` | uuid | FK comments, null (резерв) |
| `created_at`, `updated_at` | timestamptz | not null |
| `deleted_at` | timestamptz | null |

Индекс: `(entity_type, entity_id, created_at)`.

#### `comment_mentions`

| Поле | Тип |
|---|---|
| `comment_id` | uuid FK comments |
| `user_id` | uuid FK users |
| `created_at` | timestamptz |

PK `(comment_id, user_id)`.

#### `attachments`

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK |
| `entity_type` | attachment_entity | not null |
| `entity_id` | uuid | not null |
| `file_name` | varchar(255) | not null |
| `storage_key` | text | not null, unique |
| `mime_type` | varchar(100) | not null |
| `size_bytes` | bigint | not null |
| `checksum` | varchar(64) | null |
| `uploaded_by` | uuid | FK users |
| `created_at` | timestamptz | not null |
| `deleted_at` | timestamptz | null |

Индекс: `(entity_type, entity_id)`.

#### `notifications`

| Поле | Тип | Ограничения |
|---|---|---|
| `id` | uuid | PK |
| `user_id` | uuid | FK users |
| `type` | varchar(50) | not null |
| `entity_type` | varchar(20) | null |
| `entity_id` | uuid | null |
| `title` | varchar(200) | not null |
| `body` | varchar(500) | null |
| `link` | varchar(500) | null |
| `is_read` | boolean | default false |
| `read_at` | timestamptz | null |
| `email_status` | email_status | default pending |
| `email_sent_at` | timestamptz | null |
| `dedupe_key` | varchar(200) | null, unique |
| `created_at` | timestamptz | not null |

Индексы: `(user_id, is_read, created_at DESC)`, `(user_id, created_at DESC)`, `(created_at)` для очистки.

#### `notification_settings`

| Поле | Тип | По умолчанию |
|---|---|---|
| `user_id` | uuid PK | |
| `email_enabled` | boolean | true |
| `assignments` | boolean | true |
| `deadlines` | boolean | true |
| `comments` | boolean | true |
| `digest` | boolean | true |
| `updated_at` | timestamptz | |

#### `refresh_sessions`

| Поле | Тип |
|---|---|
| `id` | uuid PK |
| `user_id` | uuid FK |
| `token_hash` | text unique |
| `expires_at` | timestamptz |
| `revoked_at` | timestamptz null |
| `ip` | inet null |
| `user_agent` | text null |
| `last_used_at` | timestamptz |
| `created_at` | timestamptz |

#### `password_tokens`

| Поле | Тип |
|---|---|
| `id` | uuid PK |
| `user_id` | uuid FK |
| `token_hash` | text unique |
| `purpose` | `invite` / `reset` |
| `expires_at` | timestamptz |
| `used_at` | timestamptz null |
| `created_at` | timestamptz |

#### `activity_log`

| Поле | Тип | Описание |
|---|---|---|
| `id` | bigserial | PK |
| `actor_id` | uuid null | Пользователь или null для системы |
| `action` | varchar(50) | `goal.update`, `task.status`, `progress.manual` и т. д. |
| `entity_type` | varchar(30) | |
| `entity_id` | uuid | |
| `before` | jsonb | Только изменённые поля |
| `after` | jsonb | Только изменённые поля |
| `ip` | inet | |
| `user_agent` | text | |
| `request_id` | varchar(50) | |
| `created_at` | timestamptz | |

Индексы: `(entity_type, entity_id, created_at DESC)`, `(actor_id, created_at DESC)`, `(created_at)`. Журнал только на добавление.

#### `templates`

| Поле | Тип |
|---|---|
| `id` | uuid PK |
| `title` | varchar(200) |
| `description` | text null |
| `structure` | jsonb |
| `is_public` | boolean default false |
| `created_by` | uuid FK users |
| `archived_at` | timestamptz null |
| `created_at`, `updated_at` | timestamptz |

#### `settings`

| Поле | Тип |
|---|---|
| `key` | varchar(100) PK |
| `value` | jsonb |
| `updated_by` | uuid null |
| `updated_at` | timestamptz |

Ключи: `school.name`, `school.logoKey`, `school.primaryColor`, `risk.deviationPct`, `risk.nearDeadlineDays`, `risk.nearDeadlineProgress`, `email.fromName`, `email.support`, `smtp.*` (пароль шифруется).

#### `jobs`

| Поле | Тип |
|---|---|
| `id` | uuid PK |
| `type` | varchar(50) |
| `payload` | jsonb |
| `run_at` | timestamptz |
| `status` | job_status |
| `attempts` | int default 0 |
| `max_attempts` | int default 5 |
| `last_error` | text null |
| `locked_at` | timestamptz null |
| `locked_by` | varchar(100) null |
| `created_at` | timestamptz |
| `updated_at` | timestamptz |

Индекс: `(status, run_at)`. Выборка `FOR UPDATE SKIP LOCKED`.

### 2.5. Правила удаления

| Объект | Удаление | Каскад |
|---|---|---|
| Пользователь | Только деактивация | Задачи переназначаются |
| Цель | Только архив | Этапы/задачи остаются, скрываются вместе с целью |
| Этап | Архив | Задачи должны быть завершены/отменены или архивируются с подтверждением |
| Задача | Архив | Чек-лист остаётся |
| Пункт чек-листа | Мягкое удаление | Вложения остаются, скрываются |
| Комментарий | Мягкое удаление | Ответы (если появятся) остаются |
| Файл | Мягкое удаление | Физическое удаление по политике |
| Направление/период | Архив | Нельзя, если есть активные цели |

---

## 3. Расчёт прогресса и риска

### 3.1. Прогресс

**Псевдокод:**

```text
function taskProgress(task):
  if task.status == done: return 100
  if task.status == cancelled: return null  // исключается
  items = activeChecklistItems(task)
  if items.length > 0:
    total = sum(i.weight for i in items)
    done = sum(i.weight for i in items if i.is_done)
    return total == 0 ? 0 : done / total * 100
  return task.manual_progress ?? 0

function stageProgress(stage):
  if stage.status == done: return 100
  if stage.status == cancelled: return null
  tasks = activeTasks(stage)
  if tasks.length > 0:
    weighted = sum(taskProgress(t) * t.weight for t in tasks if taskProgress(t) != null)
    activeWeight = sum(t.weight for t in tasks if taskProgress(t) != null)
    return activeWeight == 0 ? 0 : weighted / activeWeight
  return stage.manual_progress ?? 0

function goalProgress(goal):
  if goal.status == completed: return 100
  if goal.status == cancelled: return null
  if goal.progress_mode == manual: return goal.manual_progress
  stages = activeStages(goal)
  if stages.length > 0:
    activeWeight = sum(s.weight for s in stages if stageProgress(s) != null)
    weighted = sum(stageProgress(s) * s.weight for s in stages if stageProgress(s) != null)
    return activeWeight == 0 ? 0 : weighted / activeWeight
  tasks = activeDirectTasks(goal)
  if tasks.length > 0:
    activeWeight = sum(t.weight for t in tasks if taskProgress(t) != null)
    weighted = sum(taskProgress(t) * t.weight for t in tasks if taskProgress(t) != null)
    return activeWeight == 0 ? 0 : weighted / activeWeight
  return 0
```

**Правила:**
- промежуточные значения не округляются;
- в ответе API и кэше — целое `roundHalfUp`;
- отменённые/архивные/удалённые исключаются;
- если знаменатель 0 — 0;
- `done` всегда 100;
- ручной режим цели переопределяет авторасчёт.

### 3.2. Пересчёт

Выполняется в транзакции изменения:

```text
on checklist item change:
  recalc task
  recalc stage (if task.stage_id)
  recalc goal
  update risk for task/stage/goal
  write progress_updated_at
```

Возвращать в ответе `progress` для задачи/этапа/цели, чтобы фронтенд обновил все полосы одним запросом.

**Ночной пересчёт** (02:00) пересчитывает все активные цели и исправляет расхождения кэша.

### 3.3. Риск

```text
expected = clamp((today - start) / (due - start), 0, 1) * 100

if status in (done, cancelled): risk = none
else if today < start: risk = planned
else if today > due: risk = overdue
else if status == blocked: risk = at_risk
else if progress < expected - riskDeviationPct: risk = at_risk
else if (due - today) <= nearDeadlineDays and progress < nearDeadlineProgress: risk = at_risk
else risk = on_track
```

Для цели:
- собственный срок прошёл → `overdue`;
- есть просроченный этап/задача → `at_risk`;
- есть заблокированный этап/задача → `at_risk`;
- иначе — по формуле.

Если дата начала совпадает со сроком, ожидаемый прогресс = 100 в день срока и 0 до него; деления на ноль быть не должно.

Пороговые значения — в `settings`:
- `risk.deviationPct` = 15;
- `risk.nearDeadlineDays` = 3;
- `risk.nearDeadlineProgress` = 80.

### 3.4. Пример

**Цель «Аккредитация», 58%.**

| Этап | Вес | Задачи | Прогресс этапа |
|---|---:|---|---:|
| Сбор документов | 2 | 100%, 50%, 0% (веса 1, 1, 2) | 37,5 |
| Обучение | 1 | 100% | 100 |
| Проверка | 1 | 100% | 100 |
| Отчёт | 1 | 0% | 0 |

Прогресс = (37,5×2 + 100×1 + 100×1 + 0×1) / 5 = 47,5 → **48%**.

---

## 4. Права доступа

### 4.1. Правила на уровне строк

> Администратор (`admin`) имеет полный доступ, эквивалентный директору. В таблицах ниже он подразумевается вместе с директором, если не указано иное.

| Объект | Доступ |
|---|---|
| Цель `draft` | Только директор, владелец, куратор; участники не видят до публикации |
| Цель `public` | Все активные пользователи |
| Цель `participants` | Директор, владелец, куратор, исполнители, наблюдатели |
| Этап/задача | Наследуют доступ цели |
| Комментарий/файл | Наследуют доступ родительского объекта |
| Пользователи | Директор — все; заместитель — своё направление (чтение) |
| Отчёты | Директор — все; заместитель — своё направление |
| Аудит/настройки | Только директор |
| Шаблоны | Публичные — все; личные — автор и директор |

### 4.2. Разрешения API

| Разрешение | director | admin | deputy | employee | teacher |
|---|---|---|---|---|---|
| `goal:create` | Да | Да | Да (своё направление) | Нет | Нет |
| `goal:read` | Все | Все | Доступные | Доступные | Доступные |
| `goal:update` | Все | Все | Свои | Нет | Нет |
| `goal:archive` | Да | Да | Свои | Нет | Нет |
| `goal:manual_progress` | Да | Да | Нет | Нет | Нет |
| `goal:manage_participants` | Да | Да | Свои | Нет | Нет |
| `stage:create/update` | Да | Да | Свои | Нет | Нет |
| `task:create` | Да | Да | Свои | Только себе | Только себе |
| `task:update_any` | Да | Да | Свои | Нет | Нет |
| `task:update_own` | Да | Да | Да | Да | Да |
| `task:reassign` | Да | Да | Свои | Нет | Нет |
| `task:review` | Да | Да | Свои | Нет | Нет |
| `checklist:update` | Да | Да | Свои | Свои задачи | Свои задачи |
| `report:export` | Все | Все | Своё направление | Мои задачи | Мои задачи |
| `user:manage` | Да | Да | Нет | Нет | Нет |
| `dictionary:manage` | Да | Да | Нет | Нет | Нет |
| `audit:read` | Да | Да | Нет | Нет | Нет |
| `settings:manage` | Да | Да | Нет | Нет | Нет |

**Проверка:** middleware аутентификации → загрузка объекта → проверка доступа к объекту → проверка разрешения на действие. Ошибка — 403 без раскрытия существования конфиденциального объекта (для чужих — 404).

### 4.3. Ограничения на уровне полей

- Исполнитель может менять у задачи: статус до `review`, прогресс (если нет чек-листа), чек-лист, описание, комментарии, файлы.
- Не может: исполнителя, проверяющего, срок, вес, этап, название (после создания), удаление.
- Проверяющий может только подтвердить/вернуть и комментировать.
- Проверяющим может быть только заместитель директора, администратор или директор; самопроверка запрещена.
- Заместитель может менять всё в своих целях, кроме ручного прогресса цели и смены владельца (только директор).

---

## 5. API

### 5.1. Общие соглашения

| Параметр | Значение |
|---|---|
| Base URL | `https://tracker.school.ru/api/v1` |
| Формат | JSON, UTF-8 |
| Именование | camelCase |
| Даты | `YYYY-MM-DD` |
| Дата-время | ISO 8601 с offset, например `2026-12-07T14:32:00+03:00` |
| ID | UUID |
| Аутентификация | HttpOnly cookie + CSRF |
| Версионирование | `/api/v1` |
| Документация | OpenAPI 3.1, `/api/docs` на staging |

### 5.2. Аутентификация

- `access_token` — JWT, 15 минут, HttpOnly, Secure, SameSite=Lax, path `/`.
- `refresh_token` — случайные 256 бит, 30 дней, HttpOnly, Secure, path `/api/v1/auth`, хранится хэшем.
- `csrf_token` — читаемая cookie + заголовок `X-CSRF-Token` для POST/PATCH/PUT/DELETE.
- Ротация refresh при каждом обновлении; повторное использование старого токена отзывает сессию.
- Логаут удаляет refresh из БД.

### 5.3. Формат ответов

**Один объект:**
```json
{ "data": { "id": "…" } }
```

**Список:**
```json
{
  "data": [],
  "meta": { "page": 1, "limit": 20, "total": 137, "totalPages": 7 }
}
```

**Ошибка (RFC 7807):**
```json
{
  "type": "https://tracker.school.ru/errors/validation",
  "title": "Ошибка валидации",
  "status": 422,
  "detail": "Проверьте поля формы",
  "instance": "/api/v1/goals",
  "traceId": "01J…",
  "errors": [
    { "field": "dueDate", "message": "Срок не может быть раньше даты начала" }
  ]
}
```

### 5.4. Коды

| Код | Когда |
|---|---|
| 200 | Успех |
| 201 | Создано |
| 204 | Удалено/архивировано без тела |
| 400 | Некорректный запрос |
| 401 | Не авторизован |
| 403 | Нет прав |
| 404 | Не найдено или нет доступа |
| 409 | Конфликт версий/статуса |
| 422 | Ошибка валидации |
| 429 | Слишком много запросов |
| 500 | Внутренняя ошибка |

### 5.5. Пагинация, сортировка, фильтры

- `page` — с 1, по умолчанию 1;
- `limit` — по умолчанию 20, максимум 100;
- `sort=dueDate` / `sort=-dueDate`;
- фильтры — query-параметры;
- `q` — поиск;
- `archived=true` — включить архив.

### 5.6. Блокировка версий

`PATCH` содержит `version`. Если версия устарела — `409`:
```json
{
  "type": "https://tracker.school.ru/errors/conflict",
  "title": "Данные изменились",
  "status": 409,
  "detail": "Обновите страницу и повторите изменение",
  "traceId": "01J…"
}
```

### 5.7. Ограничения запросов

- 100 запросов в минуту на пользователя;
- 5 попыток входа в минуту на IP;
- 20 загрузок файлов в час;
- 10 экспортов в час.

### 5.8. Эндпоинты

#### Аутентификация

| Метод | Путь | Доступ | Описание |
|---|---|---|---|
| POST | `/auth/login` | Все | Вход |
| POST | `/auth/logout` | Авторизованные | Выход |
| POST | `/auth/logout-all` | Авторизованные | Выйти везде |
| POST | `/auth/refresh` | Cookie | Обновить токен |
| POST | `/auth/password/forgot` | Все | Запросить сброс |
| POST | `/auth/password/reset` | Все | Сбросить по токену |
| POST | `/auth/password/change` | Авторизованные | Сменить пароль |
| GET | `/auth/invite/:token` | Все | Проверить приглашение |
| POST | `/auth/invite/accept` | Все | Установить пароль |
| GET | `/me` | Авторизованные | Профиль |
| PATCH | `/me` | Авторизованные | Обновить профиль |
| GET | `/me/notification-settings` | Авторизованные | Настройки |
| PATCH | `/me/notification-settings` | Авторизованные | Изменить настройки |

#### Пользователи

| Метод | Путь | Доступ |
|---|---|---|
| GET | `/users` | Директор; заместитель — чтение |
| POST | `/users` | Директор |
| GET | `/users/:id` | Директор; заместитель — своё направление |
| PATCH | `/users/:id` | Директор |
| POST | `/users/:id/deactivate` | Директор |
| POST | `/users/:id/activate` | Директор |
| POST | `/users/:id/resend-invite` | Директор |
| POST | `/users/:id/reset-password` | Директор |
| POST | `/users/import` | Директор |
| GET | `/users/import-template` | Директор |
| GET | `/users/export` | Директор |

#### Справочники

| Метод | Путь | Доступ |
|---|---|---|
| GET | `/directions` | Все |
| POST | `/directions` | Директор |
| PATCH | `/directions/:id` | Директор |
| DELETE | `/directions/:id` | Директор (архив) |
| GET | `/periods` | Все |
| POST | `/periods` | Директор |
| PATCH | `/periods/:id` | Директор |
| DELETE | `/periods/:id` | Директор (архив) |

#### Цели

| Метод | Путь | Доступ |
|---|---|---|
| GET | `/goals` | Все (с учётом видимости) |
| POST | `/goals` | Директор, заместитель |
| GET | `/goals/:id` | Доступные |
| PATCH | `/goals/:id` | Директор, владелец, куратор |
| POST | `/goals/:id/publish` | Владелец, директор |
| POST | `/goals/:id/archive` | Директор, владелец |
| POST | `/goals/:id/restore` | Директор |
| POST | `/goals/:id/duplicate` | Директор, заместитель |
| PATCH | `/goals/:id/progress` | Директор, администратор |
| POST | `/goals/:id/complete` | Директор, владелец |
| POST | `/goals/:id/pause` | Директор, владелец |
| POST | `/goals/:id/resume` | Директор, владелец |
| POST | `/goals/:id/reopen` | Директор, владелец |
| POST | `/goals/:id/cancel` | Директор, владелец |
| GET | `/goals/:id/history` | Доступные |
| GET | `/goals/:id/participants` | Доступные |
| POST | `/goals/:id/participants` | Директор, владелец, куратор |
| DELETE | `/goals/:id/participants/:userId` | Директор, владелец, куратор |
| POST | `/goals/:id/save-as-template` | Директор, заместитель |
| POST | `/goals/from-template` | Директор, заместитель |

#### Этапы

| Метод | Путь | Доступ |
|---|---|---|
| POST | `/goals/:id/stages` | Директор, владелец, куратор |
| PATCH | `/stages/:id` | Директор, владелец, куратор; ответственный — статус/прогресс |
| DELETE | `/stages/:id` | Директор, владелец, куратор |
| POST | `/stages/:id/restore` | Директор, куратор |
| POST | `/stages/:id/status` | Директор, владелец, куратор, ответственный |
| POST | `/stages/:id/reorder` | Директор, владелец, куратор |

#### Задачи

| Метод | Путь | Доступ |
|---|---|---|
| GET | `/tasks` | Все (свои/доступные) |
| POST | `/stages/:id/tasks` | Директор, владелец, куратор; исполнитель — только себе |
| POST | `/goals/:id/tasks` | Директор, владелец, куратор; исполнитель — только себе, если у цели нет этапов |
| GET | `/tasks/:id` | Доступные |
| PATCH | `/tasks/:id` | По полям (см. 4.3) |
| DELETE | `/tasks/:id` | Директор, куратор |
| POST | `/tasks/:id/restore` | Директор, куратор |
| POST | `/tasks/:id/status` | Исполнитель, куратор, директор |
| POST | `/tasks/:id/review` | Проверяющий, администратор, директор |
| POST | `/tasks/:id/duplicate` | Директор, куратор |
| POST | `/tasks/:id/reorder` | Директор, куратор |
| POST | `/tasks/bulk` | Директор, куратор (до 100 задач) |
| GET | `/tasks/:id/history` | Доступные |

`POST /tasks/:id/status` принимает `not_started`, `in_progress`, `blocked`, `review`, `cancelled`; статус `done` выставляется только через `POST /tasks/:id/review` после подтверждения. Проверяющий обязан иметь роль `deputy`, `admin` или `director`.

#### Чек-лист

| Метод | Путь | Доступ |
|---|---|---|
| POST | `/tasks/:id/checklist-items` | Исполнитель, куратор, директор |
| PATCH | `/checklist-items/:id` | Исполнитель, куратор, директор |
| DELETE | `/checklist-items/:id` | Исполнитель, куратор, директор |
| POST | `/tasks/:id/checklist-items/reorder` | Исполнитель, куратор, директор |
| POST | `/tasks/:id/checklist-items/bulk` | Исполнитель, куратор, директор |

#### Комментарии и файлы

| Метод | Путь | Доступ |
|---|---|---|
| GET | `/comments?entityType=&entityId=` | Доступные |
| POST | `/comments` | Доступные |
| PATCH | `/comments/:id` | Автор |
| DELETE | `/comments/:id` | Автор, директор |
| POST | `/attachments` | Доступные |
| GET | `/attachments/:id` | Доступные |
| GET | `/attachments/:id/download` | Доступные |
| DELETE | `/attachments/:id` | Автор, куратор, директор |

#### Уведомления, поиск, отчёты

| Метод | Путь | Доступ |
|---|---|---|
| GET | `/notifications` | Свои |
| POST | `/notifications/:id/read` | Свои |
| POST | `/notifications/read-all` | Свои |
| GET | `/notifications/unread-count` | Свои |
| GET | `/search?q=` | Все |
| GET | `/dashboard` | Директор, заместитель |
| GET | `/reports/goals-status` | Директор, заместитель |
| GET | `/reports/overdue` | Директор, заместитель |
| GET | `/reports/workload` | Директор, заместитель |
| GET | `/reports/dynamics` | Директор, заместитель |
| POST | `/reports/export` | Директор, заместитель |
| GET | `/calendar` | Все |

#### Администрирование

| Метод | Путь | Доступ |
|---|---|---|
| GET | `/audit` | Директор, администратор |
| GET | `/audit/export` | Директор, администратор |
| GET | `/settings` | Директор, администратор |
| PATCH | `/settings` | Директор, администратор |
| POST | `/settings/test-email` | Директор, администратор |
| GET | `/templates` | Все (публичные/свои) |
| POST | `/templates` | Директор, заместитель |
| PATCH | `/templates/:id` | Автор, директор |
| DELETE | `/templates/:id` | Автор, директор |
| GET | `/health` | Без авторизации, только статус |

Health-check и readiness-проверки находятся вне версионированного API: `GET /health` и `GET /ready`.

**Поиск:** для MVP достаточно `ILIKE` + индексы `pg_trgm` по названиям; для 10 000 задач это укладывается в 300 мс. При росте — `tsvector` и GIN-индекс.

### 5.9. Примеры

#### Вход

```http
POST /api/v1/auth/login
Content-Type: application/json

{ "email": "ivanova@school.ru", "password": "…", "rememberMe": true }
```

```json
{
  "data": {
    "id": "0f7e…",
    "fullName": "Иванова Мария Петровна",
    "role": "deputy",
    "direction": { "id": "…", "name": "Учебная работа" },
    "avatarUrl": null
  }
}
```

#### Список целей

```http
GET /api/v1/goals?periodId=…&directionId=…&status=active&risk=at_risk&sort=-dueDate&page=1&limit=20
```

```json
{
  "data": [
    {
      "id": "a1…",
      "title": "Подготовка к аккредитации",
      "direction": { "id": "…", "name": "Учебная работа" },
      "owner": { "id": "…", "fullName": "Петрова Анна Сергеевна" },
      "startDate": "2026-09-01",
      "dueDate": "2026-12-25",
      "status": "active",
      "risk": "at_risk",
      "progress": 58,
      "progressMode": "auto",
      "stagesTotal": 4,
      "stagesDone": 1,
      "tasksTotal": 12,
      "tasksDone": 4,
      "overdueTasks": 2,
      "updatedAt": "2026-12-07T14:32:00+03:00"
    }
  ],
  "meta": { "page": 1, "limit": 20, "total": 18, "totalPages": 1 }
}
```

#### Карточка цели

```http
GET /api/v1/goals/a1…?expand=stages,tasks
```

```json
{
  "data": {
    "id": "a1…",
    "title": "Подготовка к аккредитации",
    "description": "…",
    "status": "active",
    "risk": "at_risk",
    "priority": "high",
    "visibility": "public",
    "progress": 58,
    "progressMode": "auto",
    "startDate": "2026-09-01",
    "dueDate": "2026-12-25",
    "owner": { "id": "…", "fullName": "Петрова Анна Сергеевна" },
    "curator": { "id": "…", "fullName": "Иванов Пётр Ильич" },
    "direction": { "id": "…", "name": "Учебная работа" },
    "period": { "id": "…", "name": "2026/2027" },
    "stats": {
      "stagesTotal": 4,
      "stagesDone": 1,
      "tasksTotal": 12,
      "tasksDone": 4,
      "overdue": 2,
      "review": 1
    },
    "stages": [
      {
        "id": "s1…",
        "title": "Сбор документов",
        "status": "in_progress",
        "risk": "at_risk",
        "progress": 38,
        "weight": 2,
        "startDate": "2026-09-01",
        "dueDate": "2026-12-10",
        "responsible": { "id": "…", "fullName": "Петрова Анна Сергеевна" },
        "tasks": [
          {
            "id": "t1…",
            "title": "Согласовать программу",
            "status": "in_progress",
            "risk": "overdue",
            "progress": 60,
            "dueDate": "2026-12-05",
            "assignee": { "id": "…", "fullName": "Сидорова Ольга Львовна" },
            "reviewer": { "id": "…", "fullName": "Иванов Пётр Ильич" },
            "checklist": { "total": 5, "done": 3 }
          }
        ]
      }
    ]
  }
}
```

#### Создание задачи

```http
POST /api/v1/stages/s1…/tasks
Content-Type: application/json

{
  "title": "Согласовать программу",
  "description": "…",
  "assigneeId": "u2…",
  "reviewerId": "u3…",
  "startDate": "2026-12-08",
  "dueDate": "2026-12-15",
  "priority": "high",
  "weight": 1,
  "checklist": [
    { "title": "Проект приказа", "weight": 1 },
    { "title": "Согласование с юристом", "weight": 1 }
  ]
}
```

`reviewerId` обязателен, должен ссылаться на заместителя, администратора или директора и не совпадать с `assigneeId`.

#### Отметка пункта чек-листа
```http
PATCH /api/v1/checklist-items/ci1…
Content-Type: application/json

{ "isDone": true }
```

```json
{
  "data": {
    "id": "ci1…",
    "isDone": true,
    "doneAt": "2026-12-07T14:35:00+03:00"
  },
  "progress": {
    "task": { "id": "t1…", "progress": 60, "status": "in_progress", "risk": "overdue" },
    "stage": { "id": "s1…", "progress": 42, "risk": "at_risk" },
    "goal": { "id": "a1…", "progress": 58, "risk": "at_risk" }
  }
}
```

#### Отправка на проверку с неполным чек-листом

```http
POST /api/v1/tasks/t1…/status
{ "status": "review", "version": 7 }
```

```json
{
  "type": "https://tracker.school.ru/errors/checklist-incomplete",
  "title": "Чек-лист не выполнен",
  "status": 409,
  "detail": "Осталось 2 пункта из 5",
  "traceId": "01J…",
  "meta": {
    "remaining": [
      { "id": "ci4…", "title": "Регистрация в журнале" },
      { "id": "ci5…", "title": "Копии в дело" }
    ]
  }
}
```

#### Подтверждение задачи

```http
POST /api/v1/tasks/t1…/review
Content-Type: application/json

{ "decision": "approve", "version": 8 }
```

Ответ:
```json
{
  "data": {
    "id": "t1…",
    "status": "done",
    "reviewStatus": "approved",
    "progress": 100,
    "reviewedBy": { "id": "u3…", "fullName": "Иванов Пётр Ильич" },
    "reviewedAt": "2026-12-07T15:20:00+03:00"
  }
}
```

Возврат:
```json
{ "decision": "return", "comment": "Не хватает подписи юриста", "version": 8 }
```

#### Ручной прогресс

```http
PATCH /api/v1/goals/a1…/progress
{ "mode": "manual", "value": 70, "reason": "Учтены фактически выполненные работы по акту" }
```

```json
{
  "data": {
    "id": "a1…",
    "progress": 70,
    "progressMode": "manual",
    "manualReason": "Учтены фактически выполненные работы по акту",
    "manualSetBy": { "id": "…", "fullName": "Директор" },
    "manualSetAt": "2026-12-07T15:00:00+03:00"
  }
}
```

#### Дашборд

```http
GET /api/v1/dashboard?periodId=…&directionId=…
```

```json
{
  "data": {
    "kpi": {
      "activeGoals": 18,
      "averageProgress": 64,
      "atRisk": 3,
      "overdueTasks": 2,
      "completedThisPeriod": 5
    },
    "attention": [
      {
        "type": "overdue_task",
        "title": "Согласовать программу",
        "goalTitle": "Подготовка к аккредитации",
        "dueDate": "2026-12-05",
        "daysOverdue": 2,
        "assignee": { "id": "…", "fullName": "Сидорова Ольга Львовна" },
        "link": "/tasks/t1…"
      }
    ],
    "goals": [],
    "updatedAt": "2026-12-07T14:40:00+03:00"
  }
}
```

#### Импорт пользователей

```http
POST /api/v1/users/import
Content-Type: multipart/form-data
Idempotency-Key: 7c1e…

file: users.xlsx
sendInvites: true
```

Успех:
```json
{
  "data": {
    "created": 51,
    "skipped": 0,
    "errors": []
  }
}
```

Ошибка валидации:
```json
{
  "type": "https://tracker.school.ru/errors/import",
  "title": "Импорт не выполнен",
  "status": 422,
  "detail": "Найдены ошибки. Исправьте файл и повторите.",
  "errors": [
    { "row": 12, "column": "email", "message": "Некорректный email" },
    { "row": 18, "column": "direction", "message": "Направление не найдено" }
  ]
}
```

#### Деактивация пользователя

```http
POST /api/v1/users/u1…/deactivate
Content-Type: application/json

{
  "taskReassignments": [
    { "taskId": "t1…", "assigneeId": "u2…" }
  ],
  "reviewerReassignments": [
    { "taskId": "t3…", "reviewerId": "u4…" }
  ],
  "goalReassignments": [
    { "goalId": "g1…", "ownerId": "u5…", "curatorId": "u6…" }
  ]
}
```

Если остались активные задачи или цели без переназначения — `409` со списком.

#### Экспорт отчёта

```http
POST /api/v1/reports/export
Content-Type: application/json

{
  "reportType": "goals_status",
  "format": "xlsx",
  "filters": {
    "periodId": "…",
    "directionId": "…",
    "status": ["active", "paused"]
  }
}
```

Ответ — бинарный файл:
```text
200 OK
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="Статус_целей_2026-12-07.xlsx"
```

При ошибке — JSON в формате RFC 7807.

---

## 6. Форматы

### 6.1. Даты, числа, файлы

| Данные | Формат |
|---|---|
| Дата | `YYYY-MM-DD` в API, `ДД.ММ.ГГГГ` в UI |
| Дата-время | ISO 8601 с offset |
| Часовой пояс | Europe/Moscow |
| Процент | целое 0–100, знак `%` в UI |
| Вес | целое 1–10 |
| Файлы | PDF, DOCX, XLSX, PPTX, JPG, PNG, WebP, TXT; до 20 МБ |
| Имя файла | оригинальное, санитизированное; хранение — UUID-ключ |
| Кодировка CSV | UTF-8 с BOM |
| Разделитель CSV | `;` |
| XLSX | первый лист, первая строка — заголовки |

### 6.2. Импорт пользователей

Шаблон XLSX: лист «Пользователи», колонки:

`full_name | email | role | direction | position | phone`

Пример строки:
`Иванова Мария Петровна | ivanova@school.ru | teacher | Учебная работа | Учитель математики | +79001234567`

**Валидация:**
- обязательные: `full_name`, `email`, `role`, `direction`;
- роль — русское или английское значение;
- направление — точное название;
- email — формат и уникальность;
- телефон — необязателен, нормализуется;
- пустые строки игнорируются;
- максимум 500 строк;
- импорт атомарный;
- ошибки — список с номером строки и колонкой.

### 6.3. Экспорт целей

XLSX, лист «Цели»:

`ID | Цель | Направление | Период | Владелец | Куратор | Старт | Срок | Статус | Риск | Прогресс, % | Этапов всего | Этапов завершено | Задач всего | Задач завершено | Просрочено | Обновлено`

### 6.4. Экспорт задач

`ID | Задача | Цель | Этап | Исполнитель | Проверяющий | Старт | Срок | Статус | Приоритет | Прогресс, % | Пунктов всего | Пунктов выполнено | Просрочено, дней | Обновлено`

### 6.5. PDF-отчёт

- A4, альбомная ориентация для таблиц;
- поля 15 мм;
- шапка: логотип, название школы, название отчёта, период, дата формирования;
- таблица: 9–11 pt, чередование строк, переносы;
- подвал: страница N из M, «Сформировано в Трекере целей»;
- подписи: директор, заместитель (для отчёта к педсовету);
- шрифт с кириллицей (например, PT Sans / Noto Sans).

### 6.6. Email-шаблоны

| Письмо | Тема | Переменные |
|---|---|---|
| Приглашение | `Доступ к Трекеру целей {{schoolName}}` | `userName`, `inviteUrl`, `schoolName`, `expiresDays` |
| Назначение | `Вам назначена задача «{{taskTitle}}»` | `userName`, `taskTitle`, `goalTitle`, `dueDate`, `taskUrl` |
| Дедлайн | `Через {{days}} дн. срок задачи «{{taskTitle}}»` | `userName`, `taskTitle`, `dueDate`, `taskUrl` |
| Просрочка | `Просрочена задача «{{taskTitle}}»` | `userName`, `taskTitle`, `daysOverdue`, `taskUrl` |
| Проверка | `Задача «{{taskTitle}}» ждёт проверки` | `reviewerName`, `taskTitle`, `assigneeName`, `taskUrl` |
| Возврат | `Задача «{{taskTitle}}» возвращена на доработку` | `userName`, `taskTitle`, `comment`, `taskUrl` |
| Дайджест | `Итоги недели в Трекере целей` | `userName`, `period`, `atRisk`, `overdue`, `completed`, `dashboardUrl` |
| Сброс пароля | `Сброс пароля в Трекере целей` | `userName`, `resetUrl`, `expiresMinutes` |

**Требования к письмам:**
- HTML + текстовая версия;
- ширина 600 px, табличная вёрстка, inline CSS;
- логотип и название школы;
- кнопка «Открыть в трекере»;
- футер: «Вы получили письмо, потому что участвуете в целях школы», ссылка на настройки;
- не более 100 КБ;
- ссылки абсолютные, HTTPS;
- SPF, DKIM, DMARC настроены.

### 6.7. JSON шаблона цели

```json
{
  "stages": [
    {
      "title": "Сбор документов",
      "description": "…",
      "weight": 2,
      "startOffsetDays": 0,
      "durationDays": 14,
      "tasks": [
        {
          "title": "Согласовать программу",
          "weight": 1,
          "startOffsetDays": 0,
          "durationDays": 3,
          "priority": "high",
          "checklist": [
            { "title": "Проект приказа", "weight": 1 },
            { "title": "Согласование с юристом", "weight": 1 },
            { "title": "Подпись директора", "weight": 1 }
          ]
        }
      ]
    }
  ]
}
```

При применении `startDate` цели + `startOffsetDays` = дата начала этапа/задачи; `durationDays` = срок минус начало.

---

## 7. Фоновые задачи

| Задача | Расписание | Что делает |
|---|---|---|
| `email.send` | По событию | Отправляет письмо, обновляет `notifications.email_status` |
| `digest.weekly` | Пн 08:00 | Формирует и отправляет дайджест |
| `deadline.remind` | Ежедневно 08:00 | Письма за 3 и 1 день |
| `overdue.notify` | Ежедневно 08:05 | Письма о просрочке |
| `risk.recalculate` | Ежедневно 02:00 | Пересчёт риска всех активных объектов |
| `progress.recalculate` | Ежедневно 03:00 | Страховочный пересчёт прогресса |
| `notifications.cleanup` | Ежедневно 04:00 | Удаляет in-app старше 90 дней |
| `sessions.cleanup` | Ежедневно 04:10 | Удаляет истёкшие refresh-токены |
| `attachments.cleanup` | Еженедельно | Удаляет физические файлы, помеченные удалёнными |
| `backup.verify` | Ежемесячно | Проверка восстановления (инфраструктура) |

**Очередь:** таблица `jobs`, воркер забирает `FOR UPDATE SKIP LOCKED`, ретраи с экспоненциальной задержкой (1, 5, 15, 60 минут), максимум 5 попыток, затем `failed` и алерт.

**Идемпотентность:** `dedupe_key` в уведомлениях; повторная задача не создаёт дубль.

---

## 8. Кэширование и актуальность

- Прогресс и риск — денормализованные поля, обновляются в транзакции.
- Дашборд не кэшируется на сервере; клиент кэширует на 30 секунд.
- После мутации клиент инвалидирует `goals`, `goal/:id`, `dashboard`, `tasks`.
- Уведомления — polling каждые 60 секунд + при фокусе.
- Реального времени через WebSocket в MVP нет.
- Данные на дашборде считаются актуальными в пределах 60 секунд; в UI — «Обновлено в ЧЧ:ММ».

---

## 9. OpenAPI и миграции

### 9.1. OpenAPI

- спецификация 3.1 в репозитории `openapi.yaml`;
- генерируется из кода (NestJS Swagger) или поддерживается вручную;
- все эндпоинты, схемы, коды ошибок, примеры;
- `/api/docs` — на staging; на production отключён или закрыт basic-auth;
- Postman-коллекция для QA.

### 9.2. Миграции

- только через миграции, без ручных изменений схемы;
- каждая миграция — обратимая или с описанным планом отката;
- seed-скрипт создаёт:
  - директора;
  - направления (6);
  - текущий учебный год и четверти;
  - 3 шаблона;
  - настройки по умолчанию.
- тестовые данные — отдельный seed для staging, не для production.

### 9.3. Резервное копирование

- `pg_dump` ежедневно 01:00, хранение 30 дней;
- ежемесячная копия — 12 месяцев;
- файлы — синхронизация в S3/отдельный том;
- шифрование бэкапов;
- проверка восстановления раз в месяц;
- RPO 24 часа, RTO 4 часа.

---

## 10. Технические лимиты

| Параметр | Лимит |
|---|---|
| Пользователи | 100 |
| Цели | 500 |
| Этапы на цель | 30 |
| Задачи на этап | 100 |
| Пункты чек-листа на задачу | 100 |
| Вложения на объект | 20 |
| Размер файла | 20 МБ |
| Длина названия цели | 200 |
| Длина описания | 5000 |
| Комментарий | 4000 |
| Импорт пользователей | 500 строк |
| Экспорт | 500 целей / 10 000 задач |
| Одновременные сессии | 50 |
