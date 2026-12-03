export default function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  return res.status(200).json({
    ok: true,
    message: "POST-запрос успешно дошёл до серверной функции Vercel",
    received: req.body ?? null,
    serverTime: new Date().toISOString()
  });
}
