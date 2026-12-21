# Публичный API фронтенда

Браузер обращается только к Spring API на том же origin через `/api`. ML и объектное хранилище доступны через backend.

| Метод | Путь | Данные |
| --- | --- | --- |
| GET | /api/auth/csrf | `{ token }` |
| POST | /api/auth/register | `{ email, password }` → `201`, `{ id, email }` |
| POST | /api/auth/login | `{ email, password }` → `{ id, email }` |
| POST | /api/auth/logout | Без тела → `204` |
| GET | /api/me | `{ id, email }` |
| GET | /api/letters | Массив `{ code, gestureType, exampleUrl, exampleMediaType }` |
| GET | /api/letters/{code}/example | JPEG-байты |
| POST | /api/attempts | FormData: `letterCode`, `image` |
| GET | /api/progress | `{ totalAttempts, correctAttempts, byLetter, recentAttempts }` |

Сессия — HttpOnly cookie, браузерный токен не хранится. Перед POST используется CSRF-токен в `X-XSRF-TOKEN`. После входа, регистрации и выхода токен обновляется. Email при регистрации уникален без учёта регистра, пароль 8–128 символов. Пароль не изменяется клиентом.

Буквы: А, Б, В, Г, Е, Ж, И, К, Л, М, Н, О, П, Р, С, Т, У, Ф, Ч, Ш, Ы, Э, Ю, Я. Тип жеста `STATIC`, образец `image/jpeg`. Код буквы кодируется через encodeURIComponent.

Проверка возвращает одну из форм:

- `correct`: targetLetter, predictedLetter, attemptId.
- `incorrect`: targetLetter, predictedLetter (буква или null), exampleUrl, attemptId.
- `retry`: targetLetter, reason, message. Причины: no_hand, multiple_hands, low_quality, uncertain. В историю retry не записывается.

`byLetter` содержит все 24 буквы и счётчики total/correct. `recentAttempts` — до 20 последних попыток от новых к старым: id, targetLetter, status, predictedLetter, createdAt (ISO UTC).

Ошибка: `{ code, message }`. 400 — некорректные данные; 401 — нужна сессия; 413 — слишком большой кадр; 415 — нужен JPEG; 429 — превышение частоты; 503 — сервис недоступен. 403 обрабатывается как отказ доступа, а не как уверенный выход пользователя.

При отклонении CSRF backend возвращает 403 с `code: "CSRF_INVALID"`. Клиент сбрасывает токен и запрашивает свежий перед следующим действием пользователя, без автоматического повтора POST. Ответы `/api/me`, `/api/progress` и CSRF загружаются с `cache: "no-store"`; backend также должен выставлять `Cache-Control: no-store` для персональных данных и токенов.

Нечитаемый JSON и нарушение контракта отображаются как `INVALID_RESPONSE`. Для ответа на проверку снимка это неопределённый результат: сервер уже мог записать попытку. Клиент предлагает открыть историю и не добавляет оценку самостоятельно. Суммы `byLetter.total` и `byLetter.correct` должны совпадать с общими счётчиками; записи `correct` должны содержать совпадающие targetLetter/predictedLetter.

Передаётся один JPEG, не более 1 MiB и 2 млн пикселей. Большая сторона максимум 1280 px, качество около 0.85. Зеркалирование только на экране, не в передаваемом кадре. Клиентский тайм-аут 15 секунд, внутренний тайм-аут ML на backend — 8 секунд. POST не повторяется автоматически. При потере ответа сервер мог уже записать попытку, поэтому клиент не создаёт локальную оценку.

## Демонстрационный режим

MSW включается только при `DEV` и `VITE_API_MOCKING=true`. Для запуска используется `npm run dev -- --mode demo`. В production worker не запускается. Заглушка имитирует сессию в памяти, но не создаёт HttpOnly cookie. Данные сбрасываются при полной перезагрузке; реальные сессии, хранение и ограничения загрузки проверяются отдельно с backend. Демонстрационная авторизация принимает валидную форму, не проверяет реальный аккаунт и не хранит пароль.

Ошибки реального сервера не заменяются демонстрационными данными. JPEG-заполнитель является однотонным изображением, не эталоном жеста.
