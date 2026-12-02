// Vercel serverless function: keeps your OpenAI API key on the server.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const prompt = (req.body && req.body.prompt) || "";
  if (!prompt || prompt.length > 60000) return res.status(400).json({ error: "Bad prompt" });
  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.OPENAI_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-5.6-terra",
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: "Upstream error" });
    const text = (data.choices && data.choices[0] && data.choices[0].message.content) || "";
    res.status(200).json({ text });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
}
