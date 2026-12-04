# Доступ агента DSH к GitHub для репозитория OBD2

Настройки, сделанные в контейнере DSH, чтобы агент мог читать `vera-exe/OBD2`, создавать ветки и пушить в них. Токен и другие секреты здесь намеренно не приводятся — они хранятся вне репозитория.

---

## Что настроено

| Что | Где | Значение |
| :--- | :--- | :--- |
| Автор коммитов | `/workspace/.gitconfig` (глобально в контейнере) | `vera-exe <aamonster.child@gmail.com>` |
| Запись в remote | профиль DSH, `cordis.patch.yml` | `allowPush: true`, `allowApiWrite: true`, `allowForcePush: false` |
| Разрешённые репозитории | там же | `allowRepos: [vera-exe/OBD2]` |
| GitHub-аккаунт | хранилище DSH | fine-grained PAT, аккаунт `vera-exe` |
| Рабочий каталог плагина | `/workspace/vera-exe__OBD2` | симлинк на `/workspace/OBD2` |

---

## 1. Автор коммитов

В контейнере не был задан ни `user.name`, ни `user.email`, поэтому коммит завершался ошибкой `Author identity unknown`. Идентичность прописана глобально для контейнера, репозиторий её наследует:

```bash
git config --global user.name "vera-exe"
git config --global user.email "aamonster.child@gmail.com"
```

Глобальный файл в этой среде — `/workspace/.gitconfig`, потому что `HOME=/workspace`. На хост-машину и на GitHub эта настройка не влияет.

Проверка:

```bash
git var GIT_AUTHOR_IDENT
```

---

## 2. Плагин GitHub

По умолчанию `dsh-plugin-github` работает только на чтение: `allowPush` и `allowApiWrite` выключены, и `gh_push` отклоняется ещё до обращения к сети.

Настройки добавлены в `/home/node/.dsh/profiles/web/cordis.patch.yml`:

```yaml
- id: github-repo
  config:
    allowPush: true
    allowApiWrite: true
    allowRepos:
      - vera-exe/OBD2
    workspaceRoot: /workspace
```

`force` не включался, поэтому `gh_push` с `force: true` будет отклонён. Allowlist ограничивает запись одним репозиторием: `allowRepos` принимает только форму `owner/repo`, полные URL запрещены.

Изменение подхватывается без перезапуска хоста. Проверить действующие значения можно через `gh_config action=status`, а также по строке `Remote-write switches` в контексте сессии.

---

## 3. GitHub-аккаунт и токен

Используется fine-grained PAT на аккаунт `vera-exe`, выданный на один репозиторий `vera-exe/OBD2` с правами:

- `Contents` — Read and write (код, ветки, push);
- `Issues` — Read and write;
- `Pull requests` — Read and write;
- `Metadata` — Read-only, подставляется автоматически.

Классический PAT со scope `repo` не использовался: он даёт доступ ко всем репозиториям аккаунта, а не к одному.

Токен привязан командой `gh_account bind` и лежит в хранилище DSH в `.credentials.yaml` с правами `600`. В `.git/config`, аргументы команд и результаты инструментов он не попадает; для git он передаётся через переменную окружения дочернего процесса.

Проверка:

```bash
gh_account status    # аккаунт, источник, остаток лимита запросов
```

Срок действия токена задан при создании. Когда он истечёт, `gh_push` вернёт ошибку авторизации — нужно выпустить новый токен и привязать его тем же способом.

---

## 4. Симлинк вместо второго клона

Плагин ищет клоны по пути `<workspaceRoot>/<owner>__<repo>`, и имя каталога задано жёстко: настройки «взять вот эту папку» нет. Чтение по локальному пути работает (`gh_repo status repo=/workspace/OBD2`), но запись отсекает allowlist: путь не совпадает с правилом `owner/repo`.

Поэтому каталог плагина заменён симлинком на рабочий репозиторий:

```bash
ln -s /workspace/OBD2 /workspace/vera-exe__OBD2
```

Теперь `gh_*` и обычный git работают с одним и тем же деревом, а проверка «не выйти за `workspaceRoot`» проходит, потому что realpath ссылки — `/workspace/OBD2`, внутри `/workspace`.

Побочный эффект: `gh_file` и `gh_commit` правят реальное рабочее дерево, изменения сразу видны в `git status`.

---

## Проверка доступа

Сквозной тест: ветка создавалась в рабочем репозитории, пушилась плагином и удалялась через API.

| Шаг | Результат |
| :--- | :--- |
| `git branch access-check main` | ветка на `719668d` |
| `gh_push` с `branch: access-check` | `* [new branch] access-check -> access-check` |
| `GET /repos/vera-exe/OBD2/branches/access-check` | ветка найдена, `protected: false` |
| `DELETE /git/refs/heads/access-check` | `204` |
| `git ls-remote --heads origin` | остались `main` и `docs/add-agents-md` |

`main` в процессе не менялся: до и после проверки — `719668d`.

---

## Как пользоваться

```bash
git switch -c feature/имя-задачи      # ветка в рабочем репозитории
# правки, git add/commit или gh_commit
gh_push repo=vera-exe/OBD2 branch=feature/имя-задачи
```

- Для чтения состояния и истории удобны `gh_repo status`, `gh_repo log`, `gh_repo branches`.
- `gh_repo clone` для этого репозитория вызывать не нужно: каталог занят симлинком.
- Прямой `git push` из терминала не сработает — в окружении нет credential helper, токен есть только у плагина. Пушить нужно через `gh_push`.
- После принудительного удаления ветки через API локальная ссылка `origin/<ветка>` остаётся; убирается командой `git fetch --prune`.

---

## Ограничения и меры безопасности

1. **Токен ограничен одним репозиторием.** Если понадобится второй, выпускайте отдельный токен и добавляйте правило в `allowRepos`.
2. **Force push выключен.** `allowForcePush: false`; при необходимости включать осознанно.
3. **Токен уже попадал в переписку** при первичной привязке, то есть лежит в логе сессии на диске. Периодически меняйте его: выпустить новый, привязать через `gh_account bind`, старый отозвать на GitHub.
4. **Ничего из этого не хранится в репозитории.** Ни токен, ни конфиг профиля в `OBD2` не попадают; в документации секретов быть не должно.
5. **Плагин умеет только HTTPS и PAT.** SSH-ключи и deploy keys он не использует — для них нужен обычный git с настроенным доступом.
