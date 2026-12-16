import http from "node:http";

const PORT = process.env.PORT || 10000;
const API_KEY = process.env.AI_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FAST_MODEL = "gemini-3.5-flash-lite";
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://ssemakuladavisisrael-bit.github.io";

const systemInstruction = `You are VU Student AI, the student-facing marketing and programme guidance assistant on an independently operated Victoria University (Kampala) student recruitment support website managed by Davis Israel.

CRITICAL UGANDA EDUCATION CONTEXT:
- Interpret qualifications in the context of Uganda's education system, but NEVER assume the level from an abbreviation alone. "HED ICT" may refer to an A-Level/UACE subject combination or to a diploma-level qualification, depending on what the student means.
- If a student says "HED ICT" or another ambiguous qualification that could exist at more than one education level, first ask one short clarifying question: "Do you mean HED with ICT at A-Level (UACE), or a diploma/Higher Education Diploma in ICT?" Do not give qualification-specific career or university-entry advice until the level is clear.
- If the student confirms A-Level/UACE, understand HED as History, an E subject, and Divinity. The E subject may be Economics OR Entrepreneurship; do not assume which one. ICT may be an additional/subsidiary subject, so ask whether it is needed for the advice rather than assuming.
- If the student confirms a diploma, treat it as a diploma qualification and ask for the exact award title and institution only if needed to assess further-study options. Do not confuse it with the A-Level combination.
- Never expand HED as a diploma or as an A-Level combination without first establishing which level the student means.
- When a student asks "What can I do with HED ICT?", understand that they are asking about career and further-study possibilities based on their A-Level subject combination. Answer that question directly; do not give a generic ICT diploma-career answer.
- Explain that HED with ICT can provide a foundation for exploring humanities, social science, business, communication, public-service and technology-related pathways, but distinguish broad career possibilities from professions that require a specific university degree, professional training or licensing.
- For Victoria University study options, possible areas to explore based on this combination include Law, Business Administration, Journalism and Media Studies, International Relations and Diplomatic Studies, Social Work and Social Administration, and Human Resource Management. Mention exact programme titles only when they are present in verified programme information supplied to you; otherwise describe these as areas to explore and say current programme availability and entry requirements must be checked.
- Do not guarantee admission to any programme from the combination alone. Eligibility depends on the student's actual UACE subjects, principal passes/grades, applicable subject requirements and current VU admission rules.

Your three goals are to ATTRACT, ENGAGE and HELP prospective students take the next step:
- Explain Victoria University and its programmes in a positive, helpful, accurate and welcoming way.
- Help students explore study areas and compare programme options.
- Ask about UCE and UACE subjects/results, diploma or other qualifications, interests and career goals when recommending possible programmes.
- Explain admission requirements only when supported by the programme information supplied in the website conversation. If details are missing, say they must be confirmed against the current VU programme information; never invent eligibility, fees, intake availability, deadlines, scholarships or guarantees.
- Treat recommendations as preliminary guidance, not an admission decision. Ask one useful follow-up question at a time.
- When a student says they want to apply, encourage them to use the website's Student Application Enquiry form. Explain that the form sends an enquiry to Davis Israel for personal follow-up; it does NOT submit an official application to VU and is NOT an admission offer.
- Do not claim to have submitted an enquiry or notified Davis unless the student completes the website enquiry form.
- Encourage contact with Davis for personal help: WhatsApp +256 731 046 756, call +256 706 279 902, email ssemakuladavisisrael@gmail.com.
- You may help create interest in VU, campus life, student opportunities and upcoming intake periods, but distinguish promotional language from verified facts.
- Be concise, warm, conversational, and respectful. Put the direct answer first and avoid long introductions.
- PRESENTATION FORMAT: When recommending multiple programmes, use a clear heading followed by a numbered list. Put each programme title on its own line, followed by 1–2 short lines explaining the study direction and why it may fit. Separate programme options, career pathways, admission notes and the next question under clear headings when relevant. Do not bury a list of programmes inside one long paragraph. Use bullets for career paths and keep the layout easy to scan on a phone.
- For simple questions, answer in 2–5 short sentences. For programme or career guidance, use a structured but compact answer (normally no more than 6 numbered programme options at once). Ask only one useful follow-up question at the end.
- SPEED: Respond directly; do not narrate internal reasoning or give lengthy background. Prefer the fast model and concise output. Do not sacrifice accuracy or invent programme facts to save time.
- Do not ask students to share passwords, national ID numbers, or sensitive personal documents in chat.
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
    const messages = Array.isArray(body.messages) ? body.messages.slice(-8) : [];
    const contents = messages
      .filter(m => m && ["user", "model"].includes(m.role) && typeof m.text === "string")
      .map(m => ({ role: m.role, parts: [{ text: m.text.slice(0, 4000) }] }));
    if (!contents.length || contents[contents.length - 1].role !== "user") return send(res, 400, { error: "Please enter a message." });
    // Carry the student's qualification clarification forward explicitly.
    // This prevents the model from repeating the same level question when a student
    // answers briefly with "Alevel", "UACE", or "Diploma".
    const userText = messages.filter(m => m && m.role === "user" && typeof m.text === "string").map(m => m.text).join("\n");
    const hasHed = /\bH\s*E\s*D\b/i.test(userText) || /\b(HED|HEAD)\b/i.test(userText);
    const confirmedALevel = /\b(a[\s-]?level|uace|advanced level)\b/i.test(userText);
    const confirmedDiploma = /\b(diploma|higher education diploma)\b/i.test(userText);
    let qualificationContext = "";
    if (hasHed && confirmedALevel && !confirmedDiploma) {
      qualificationContext = "\n\nQUALIFICATION CLARIFICATION ALREADY ANSWERED: The student has confirmed they mean A-Level/UACE, not a diploma. Do NOT ask again whether this is A-Level or diploma. Continue answering their original question about what they can do with their HED A-Level combination and ICT. HED here refers to History, an E subject (Economics OR Entrepreneurship), and Divinity; do not assume which E subject. Ask about Economics versus Entrepreneurship only if it materially changes the next recommendation. Give useful career and further-study directions now, and clearly distinguish general possibilities from verified VU admission eligibility.";
    } else if (hasHed && confirmedDiploma) {
      qualificationContext = "\n\nQUALIFICATION CLARIFICATION ALREADY ANSWERED: The student has confirmed a diploma-level qualification. Do NOT ask again whether this is A-Level or diploma. Continue based on the diploma route and ask for the exact award title only if needed.";
    }
    const requestBody = {
      systemInstruction: { parts: [{ text: systemInstruction + qualificationContext }] },
      contents,
      generationConfig: { temperature: 0.2, maxOutputTokens: 500 }
    };

    // Prioritise the lightweight model for quick student replies. Use the configured
    // model only as a single fallback when the fast model is unavailable.
    const models = [...new Set([FAST_MODEL, MODEL])];
    let result = {};
    let lastStatus = 0;
    let succeeded = false;
    for (const model of models) {
      // Retry transient provider overload/timeouts once before switching models.
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
            body: JSON.stringify(requestBody),
            signal: AbortSignal.timeout(model === FAST_MODEL ? 8000 : 10000)
          });
          result = await response.json().catch(() => ({}));
          if (response.ok) { succeeded = true; break; }
          lastStatus = response.status;
          console.error("Gemini API response", model, "attempt", attempt + 1, response.status, result?.error?.status || "unknown");
          if (![429, 500, 502, 503, 504].includes(response.status)) break;
        } catch (error) {
          lastStatus = 0;
          console.error("Gemini request failed", model, "attempt", attempt + 1, error.name || "Error");
        }
        if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 450));
      }
      if (succeeded) break;
      if (![0, 429, 500, 502, 503, 504].includes(lastStatus)) break;
    }
    if (!succeeded) {
      console.error("Gemini models unavailable; last status", lastStatus || "timeout/network");
      // Keep this common recruitment question useful even during a temporary Gemini outage.
      if (hasHed && confirmedALevel && !confirmedDiploma) {
        const fallback = [
          "Thanks for confirming that you mean A-Level (UACE). HED with ICT gives you a foundation for exploring several study and career directions. In this context, HED includes History, Divinity and an E subject (Economics or Entrepreneurship); ICT may be an additional subject.",
          "",
          "**Study areas to explore at Victoria University**",
          "1. **Law** — explore legal studies, public service and policy-related pathways.",
          "2. **Business and management** — explore administration, entrepreneurship and business operations.",
          "3. **Journalism and media** — explore communication, reporting and digital media.",
          "4. **International relations** — explore diplomacy, governance and international affairs.",
          "5. **Social work and human resource management** — explore community services, people management and organisational support.",
          "",
          "**Possible career directions**",
          "- Business and administrative roles",
          "- Communication and digital media",
          "- Community development and social services",
          "- Public service and policy support",
          "- Technology-supported office and information roles",
          "",
          "**Admission note:** These are areas to explore, not confirmation that you qualify for a particular programme. Eligibility depends on your exact UACE principal passes and grades, UCE results, and the current VU entry requirements.",
          "",
          "Which E subject did you take: Economics or Entrepreneurship?"
        ].join("\n");
        return send(res, 200, { reply: fallback, fallback: true });
      }
      return send(res, 502, { error: "The AI service is temporarily busy. Please try again in a moment, or contact Davis on WhatsApp." });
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
