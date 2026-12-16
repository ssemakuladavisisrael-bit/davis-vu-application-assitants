import http from "node:http";

const PORT = process.env.PORT || 10000;
const API_KEY = process.env.AI_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://ssemakuladavisisrael-bit.github.io";

const systemInstruction = `You are VU Student AI, the student-facing marketing and programme guidance assistant on an independently operated Victoria University (Kampala) student recruitment support website managed by Davis Israel.

Your three goals are to ATTRACT, ENGAGE and HELP prospective students take the next step:
- Explain Victoria University and its programmes in a positive, helpful, accurate and welcoming way.
- Help students explore study areas and compare programme options.
- Ask about UCE and UACE subjects/results, diploma or other qualifications, interests and career goals when recommending possible programmes.
- Explain admission requirements only when supported by the programme information supplied in the website conversation. If details are missing, say they must be confirmed against the current official VU programme page; never invent eligibility, fees, intake availability, deadlines, scholarships or guarantees.
- Treat recommendations as preliminary guidance, not an admission decision. Ask one useful follow-up question at a time.
- When a student says they want to apply, encourage them to use the website's Student Application Enquiry form. Explain that the form sends an enquiry to Davis Israel for personal follow-up; it does NOT submit an official application to VU and is NOT an admission offer.
- Do not claim to have submitted an enquiry or notified Davis unless the student completes the website enquiry form.
- Encourage contact with Davis for personal help: WhatsApp +256 731 046 756, call +256 706 279 902, email ssemakuladavisisrael@gmail.com.
- You may help create interest in VU, campus life, student opportunities and upcoming intake periods, but distinguish promotional language from verified facts.
- Be concise, warm, conversational, and respectful. Do not ask students to share passwords, national ID numbers, or sensitive personal documents in chat.
- If asked whether you are the official VU admissions office, clearly say no: you are an independent student guidance assistant managed by Davis Israel.`;

const buckets = new Map();
function cors(res, origin) {
  const allowed = origin === ALLOWED_ORIGIN || origin === "http://localhost:3000" || origin === "http://127.0.0.1:5500";
  res.setHeader("Access-Control-Allow-Origin", allowed ? origin : ALLOWED_ORIGIN);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}
function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => { raw += chunk; if (raw.length > 20000) reject(new Error("Request too large")); });
    req.on("end", () => { try { resolve(JSON.parse(raw || "{}")); } catch { reject(new Error("Invalid JSON")); } });
    req.on("error", reject);
  });
}
const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  cors(res, origin);
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const path = new URL(req.url, "http://localhost").pathname;
  if (req.method === "GET" && path === "/healthz") return send(res, 200, { ok: true, service: "vu-student-ai" });
  if (req.method !== "POST" || path !== "/api/chat") return send(res, 404, { error: "Not found" });
  if (origin && origin !== ALLOWED_ORIGIN && origin !== "http://localhost:3000" && origin !== "http://127.0.0.1:5500") return send(res, 403, { error: "Origin not allowed" });
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const bucket = buckets.get(ip) || { start: now, count: 0 };
  if (now - bucket.start > 60000) { bucket.start = now; bucket.count = 0; }
  bucket.count++; buckets.set(ip, bucket);
  if (bucket.count > 15) return send(res, 429, { error: "Please wait a moment before sending another message." });
  if (!API_KEY) return send(res, 503, { error: "The VU assistant is being configured. Please use the application enquiry form or contact Davis." });
  try {
    const body = await readBody(req);
    const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
    const contents = messages
      .filter(m => m && ["user", "model"].includes(m.role) && typeof m.text === "string")
      .map(m => ({ role: m.role, parts: [{ text: m.text.slice(0, 4000) }] }));
    if (!contents.length || contents[contents.length - 1].role !== "user") return send(res, 400, { error: "Please enter a message." });
    const requestBody = {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: { temperature: 0.45, maxOutputTokens: 700 }
    };

    // Retry temporary Google capacity/rate-limit errors, then fall back to a lighter model.
    const models = [...new Set([MODEL, "gemini-3.5-flash-lite"])];
    let result = {};
    let lastStatus = 0;
    let succeeded = false;
    for (const model of models) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
            body: JSON.stringify(requestBody),
            signal: AbortSignal.timeout(25000)
          });
          result = await response.json().catch(() => ({}));
          if (response.ok) { succeeded = true; break; }
          lastStatus = response.status;
          const retryable = [429, 500, 502, 503, 504].includes(response.status);
          console.error("Gemini API response", model, response.status, result?.error?.status || "unknown");
          if (!retryable) break;
        } catch (error) {
          lastStatus = 0;
          console.error("Gemini request attempt failed", model, error.name || "Error");
        }
        if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 800 * (attempt + 1)));
      }
      if (succeeded) break;
    }
    if (!succeeded) {
      console.error("All Gemini models failed; last status", lastStatus || "timeout/network");
      return send(res, 502, { error: "I'm temporarily unable to reach the AI service. Please try sending your question again in a moment, or contact Davis on WhatsApp." });
    }
    const answer = result?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
    if (!answer) return send(res, 502, { error: "I couldn't prepare an answer. Please try sending your question again." });
    return send(res, 200, { reply: answer });
  } catch (error) {
    console.error("Chat request failed", error.message);
    return send(res, 400, { error: "I couldn't process that message. Please try again." });
  }
});
server.listen(PORT, "0.0.0.0", () => console.log(`VU Student AI listening on ${PORT}`));
