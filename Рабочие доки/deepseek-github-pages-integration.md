# Безопасная интеграция чата DeepSeek на сайт GitHub Pages

Поскольку **GitHub Pages** размещает только статические файлы (HTML, CSS, JS), любой клиентский код выполняется непосредственно в браузере пользователя. Хранить API-ключ в таком коде небезопасно — его легко извлечь через инструменты разработчика (DevTools).

Для защиты ключа используется **бессерверный (serverless) прокси-сервер**, например **Cloudflare Workers**. Сайт отправляет запрос на ваш прокси, тот подставляет скрытый ключ из переменных окружения и пересылает запрос в DeepSeek API.

---

## Рекомендуемый способ: Cloudflare Workers

Бесплатный тариф Cloudflare Workers включает до **100 000 запросов в день**, не требует аренды VPS и настраивается прямо в браузере.

### Шаг 1. Создание прокси на Cloudflare

1. Перейдите в панель управления [Cloudflare](https://dash.cloudflare.com/), откройте раздел **Workers & Pages** и нажмите **Create Worker**.
2. В настройках созданного воркера перейдите в **Settings → Variables and Secrets**.
3. Добавьте новую переменную:
   - **Name:** `DEEPSEEK_API_KEY`
   - **Value:** ваш API-ключ от DeepSeek
   - **Type:** обязательно выберите **Secret**
4. Нажмите **Edit code** и замените содержимое файла `worker.js` следующим кодом:

```javascript
export default {
  async fetch(request, env) {
    // Разрешаем запросы только с вашего домена на GitHub Pages
    const allowedOrigin = "https://ВАШ_НИК.github.io";
    const origin = request.headers.get("Origin");

    const corsHeaders = {
      "Access-Control-Allow-Origin": origin === allowedOrigin ? allowedOrigin : "",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    // Обработка предварительного CORS-запроса браузера
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return new Response("Method Not Allowed", { status: 405, headers: corsHeaders });
    }

    try {
      const body = await request.json();

      // Пересылаем запрос в DeepSeek, подставляя секретный ключ
      const deepseekResponse = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${env.DEEPSEEK_API_KEY}`,
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          messages: body.messages,
          max_tokens: 1000,
          stream: false
        }),
      });

      const data = await deepseekResponse.json();

      return new Response(JSON.stringify(data), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  },
};
```

5. Нажмите **Deploy** и скопируйте выданную ссылку вида `https://имя-воркера.ваш-субдомен.workers.dev`.

---

### Шаг 2. Подключение на стороне GitHub Pages

В клиентском JavaScript-коде вашего сайта обращайтесь к созданному воркеру без передачи каких-либо ключей:

```javascript
async function sendMessage(userText) {
  const response = await fetch("https://имя-воркера.ваш-субдомен.workers.dev", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages: [
        { role: "system", content: "Ты полезный ассистент." },
        { role: "user", content: userText }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`Ошибка сервера: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}
```

---

## Альтернативные подходы

| Способ | Суть работы | Плюсы и минусы |
| :--- | :--- | :--- |
| **Vercel / Netlify Functions** | Размещение бессерверной функции на [Vercel](https://vercel.com/) или [Netlify](https://www.netlify.com/) аналогично Cloudflare. | **Плюс:** удобно, если сайт собирается через Node.js.<br>**Минус:** требует привязки репозитория и настройки сборки. |
| **BYOK (Bring Your Own Key)** | На странице размещается поле ввода, куда каждый посетитель вводит *свой* ключ DeepSeek (сохраняется в `localStorage` браузера). | **Плюс:** не нужен бэкенд, вы не тратите свой баланс.<br>**Минус:** подходит только для технических пользователей. |

---

## Важные меры защиты

1. **Установите лимиты расходов в кабинете DeepSeek.** Даже при проверке заголовка `Origin` злоумышленник может отправлять запросы к воркеру напрямую через скрипты (например, `curl`), подделывая заголовки браузера. Задайте жесткий месячный лимит (Usage Limits) в панели управления DeepSeek.
2. **Ограничивайте параметры запросов на уровне воркера.** Жестко задавайте `max_tokens` (например, `1000`), проверяйте длину массива `messages` и при необходимости добавьте ограничение частоты запросов (Rate Limiting) в настройках Cloudflare.
