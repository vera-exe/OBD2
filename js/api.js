const PROXY_URL = "https://obd2-nine.vercel.app/api/chat";

export async function callProxy(prompt) {
  const resp = await fetch(PROXY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "deepseek-chat",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3
    })
  });

  if (!resp.ok) {
    throw new Error("HTTP " + resp.status);
  }

  const data = await resp.json();

  if (typeof data === "string") return data;
  if (data.choices && data.choices[0]) {
    if (data.choices[0].message && data.choices[0].message.content) {
      return data.choices[0].message.content;
    }
    if (data.choices[0].text) return data.choices[0].text;
  }
  if (data.response) return data.response;
  if (data.content) return data.content;
  if (data.result) return data.result;

  return JSON.stringify(data);
}
