// Vercel Serverless Function — OpenAI Responses API
module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const message = req.body && req.body.message;
    if (typeof message !== "string" || !message.trim() || message.length > 2000) {
      return res.status(400).json({ error: "Pesan tidak valid (maksimal 2000 karakter)." });
    }
    const key = process.env.OPENAI_API_KEY;
    if (!key) return res.status(500).json({ error: "OPENAI_API_KEY belum diatur di Vercel." });

    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        instructions: "Kamu adalah PLAYROOM Assistant. Jawab dalam Bahasa Indonesia dengan ramah, singkat, dan bantu pengguna memahami fitur serta permainan di PLAYROOM.",
        input: message,
        max_output_tokens: 500
      })
    });
    const data = await upstream.json();
    if (!upstream.ok) {
      console.error("OpenAI API error:", data);
      return res.status(502).json({ error: "Layanan AI sedang bermasalah." });
    }
    const reply = (data.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n");
    return res.status(200).json({ reply: reply || "Maaf, belum ada jawaban." });
  } catch (error) {
    console.error("Chat function error:", error);
    return res.status(500).json({ error: "Terjadi kesalahan server." });
  }
};
