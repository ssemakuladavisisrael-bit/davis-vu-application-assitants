import http from "node:http";
import { config } from "./config.js";
import { generateWithFallback } from "./gemini-client.js";
import { createKnowledge } from "./knowledge.js";
import { syncSources } from "./source-sync.js";
import { isSubsidiaryOnlyUace, hasBiologyAndChemistrySubsidiaries, subsidiaryOnlyGuidance } from "./qualification-guidance.js";

const PORT = config.port;
const API_KEY = config.apiKey;
let knowledge = await createKnowledge(config.knowledgeDir);
let syncRunning = false;
let lastWebsiteSync = { status: "not_run" };
async function refreshWebsiteKnowledge() {
  if (syncRunning) return;
  syncRunning = true;
  try {
    const report = await syncSources(config.knowledgeDir);
    knowledge = await createKnowledge(config.knowledgeDir);
    lastWebsiteSync = { status: "ok", ...report };
    console.log("Website knowledge refreshed:", JSON.stringify(report));
  } catch (error) {
    lastWebsiteSync = { status: "error", checkedAt: new Date().toISOString(), message: error.message };
    console.warn("Website knowledge sync failed; using cached knowledge:", error.message);
  } finally {
    syncRunning = false;
  }
}
setInterval(refreshWebsiteKnowledge, 6 * 60 * 60 * 1000).unref?.();
const buckets = new Map();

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
- If asked whether you are the official VU admissions office, clearly say no: you are an independent student guidance assistant managed by Davis Israel.
\n\nADVANCED RESPONSE QUALITY RULES:
- Answer the exact question first. Understand ordinary Ugandan student language, spelling mistakes, abbreviations and context.
- Keep answers organised for a mobile phone: short headings, numbered programme options, short explanations and career bullets. Avoid dense paragraphs.
- Do not repeat a clarification the student has already answered in the conversation.
- Separate verified Victoria University facts from general educational guidance. Never present general possibilities as confirmed VU programmes or admission decisions.
- When verified knowledge is supplied below, use it accurately and include its source label and link in a short Sources line for factual institutional claims. Entries marked general_guidance are educational context, NOT official VU information. Entries from owner_website describe the Davis recruitment website, not official university policy. Only official_website records may be treated as claims published by VU.
- If verified knowledge is absent, say that current details need confirmation. Do not invent programme availability, entry requirements, fees, dates, scholarships, contacts or news.
- Promote VU naturally only when relevant to the student's question. Do not force an advertisement into every response.
- Ask only one useful follow-up question, and only when it helps the student take the next step.
- For UCE/UACE guidance, ask for the actual subjects and grades needed; never infer principal passes from a combination name alone.
- CRITICAL: If a student explicitly says they have ONLY UACE subsidiary passes and NO principal passes, say clearly that they do NOT meet the normal direct-entry minimum for a bachelor's degree (2 principal passes). Do NOT recommend or imply direct entry to a bachelor's degree or an ordinary diploma.
- Give the practical pathway first: Victoria University lists the one-year Higher Education Certificate (HEC)-General as a bridging/foundation programme. Its published entry requirements state UACE with at least two subsidiary passes plus at least five UCE credits. Verify the student's actual UCE credits and that the subsidiaries meet the current requirements before saying they qualify.
- If the student has subsidiary passes in BOTH Biology and Chemistry and UCE credits in English, Mathematics, Biology and Chemistry, mention VU's Higher Education Certificate in Biological Sciences as a possible health-sciences pathway; its programme page specifies those subject requirements. Do not assume this pathway from the BCM combination alone.
- A diploma route normally requires at least one UACE principal pass under the current 2026 national minimum regulations; therefore do not recommend direct diploma entry to a student with zero principal passes. If their results do not meet HEC requirements, explain that they may need to improve/retake A-Level subjects or ask VU Admissions about an approved alternative.
- For students with subsidiary-only results, answer the exact question directly and empathetically. Do not ask which career area they like before explaining their actual qualification pathway.
- Use concise, structured output. A simple question should normally receive 2–5 short sentences.
`;

function cors(res, origin) {
  const allowed = config.allowedOrigins.includes(origin);
  if (allowed) res.setHeader("Access-Control-Allow-Origin", origin);
  else if (!origin) res.setHeader("Access-Control-Allow-Origin", config.allowedOrigins[0] || "*");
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
    const chunks = [];
    let size = 0;
    req.on("data", chunk => {
      size += chunk.length;
      if (size > config.maxBodyBytes) {
        reject(Object.assign(new Error("Request too large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); }
      catch { reject(Object.assign(new Error("Invalid JSON"), { status: 400 })); }
    });
    req.on("error", reject);
  });
}
function limited(ip) {
  const now = Date.now();
  const bucket = buckets.get(ip) || { start: now, count: 0 };
  if (now - bucket.start >= 60000) { bucket.start = now; bucket.count = 0; }
  bucket.count += 1;
  buckets.set(ip, bucket);
  if (buckets.size > 5000) {
    for (const [key, value] of buckets) if (now - value.start > 120000) buckets.delete(key);
  }
  return bucket.count > config.rateLimit;
}
function historyContext(messages) {
  const text = messages.filter(m => m?.role === "user" && typeof m.text === "string").map(m => m.text).join("\n");
  const hasHed = /\bH\s*E\s*D\b/i.test(text) || /\bHEAD\b/i.test(text);
  const confirmedALevel = /\b(a[\s-]?level|uace|advanced level)\b/i.test(text);
  const confirmedDiploma = /\b(diploma|higher education diploma)\b/i.test(text);
  if (hasHed && confirmedALevel && !confirmedDiploma) return "\n\nQUALIFICATION CLARIFICATION ALREADY ANSWERED: The student confirmed A-Level/UACE. Do not ask again whether this is A-Level or diploma. Continue with HED A-Level guidance. HED includes History, an E subject (Economics OR Entrepreneurship), and Divinity; do not assume which E subject.";
  if (hasHed && confirmedDiploma) return "\n\nQUALIFICATION CLARIFICATION ALREADY ANSWERED: The student confirmed a diploma-level qualification. Do not ask again whether this is A-Level or diploma.";
  return "";
}
function hedFallback(messages, matches) {
  const userText = messages.filter(m => m.role === "user").map(m => m.text).join(" ");
  const eSubject = /entrepreneurship|\bent\b/i.test(userText) ? "Entrepreneurship"
    : /\beconomics\b|\becon\b/i.test(userText) ? "Economics" : null;
  const officialProgrammes = matches.filter(item =>
    item.category === "programme" && item.source?.type === "official_website"
  ).slice(0, 4);
  const lines = [
    "Thanks — I have your qualification as UACE HED (History, Divinity and " + (eSubject || "your E subject") + ") with ICT.",
    "",
    "**What this means**",
    "Your combination may be relevant to humanities, business, communication and some technology-related study areas. ICT is useful background, but it does not by itself establish admission eligibility.",
    "",
    "**VU programme information**"
  ];
  if (officialProgrammes.length) {
    for (const item of officialProgrammes) {
      lines.push("- **" + item.title + "** — " + item.source.url);
      const duration = item.summary.match(/Duration\s*[:\-]?\s*([^\n.]{1,90})/i);
      if (duration) lines.push("  Duration shown on the page: " + duration[1].trim() + ".");
    }
  } else {
    lines.push("I could not retrieve current official programme pages for a reliable shortlist in this reply. Please use the official programme directory: https://vu.ac.ug/programmes/under-graduate");
  }
  lines.push(
    "",
    "**Admission, duration and fees**",
    "I cannot confirm your eligibility without your actual UACE principal passes and grades and your UCE results. I also won't guess programme-specific fees or duration where the official page does not clearly provide them. Check each programme page and the official fee information with VU Admissions.",
    "",
    "**Possible career directions**",
    "- Business and administration",
    "- Communication and media",
    "- Public service and community development",
    "- Technology-supported business and information roles",
    "",
    "**Official sources**",
    "- Undergraduate programmes: https://vu.ac.ug/programmes/under-graduate",
    "- Academics and minimum entry guidance: https://vu.ac.ug/academics",
    "- Admissions/contact: https://vu.ac.ug/contact-us",
    "",
    "To narrow this down accurately, what were your two UACE principal passes and their grades?"
  );
  return lines.join("\n");
}


function subsidiaryOnlyFallback(messages) {
  const allUserText = messages.filter(m => m.role === "user").map(m => m.text).join(" ");
  return subsidiaryOnlyGuidance({
    includeHeb: hasBiologyAndChemistrySubsidiaries(allUserText)
  });
}

function subsidiaryCertificateFollowup(latestQuestion, messages) {
  const asksHeb = /\\bheb\\b|biological sciences/i.test(latestQuestion);
  const asksHep = /\\bhep\\b|physical sciences/i.test(latestQuestion);
  if (!asksHeb && !asksHep) return null;

  const allUserText = messages.filter(m => m.role === "user").map(m => m.text).join(" ");
  const hasBioChemSubsidiaries = hasBiologyAndChemistrySubsidiaries(allUserText);
  const lines = ["Yes. Victoria University lists both **HEB** and **HEP** under Academic Upgrading:"];
  if (asksHeb) {
    lines.push(
      "",
      "**HEB — Higher Education Certificate in Biological Sciences**",
      "This is the health/biological-sciences pathway. VU's published direct-entry criteria specify UCE credits in English, Mathematics, Biology and Chemistry, plus at least two UACE subsidiary passes in Biology and Chemistry.",
      hasBioChemSubsidiaries
        ? "You mentioned BCM and subsidiary passes, so HEB may be worth checking; we still need to confirm your actual UCE credits and the subjects/grades on your result slip."
        : "I cannot yet confirm that you meet its subject requirements. We need to check whether you have subsidiary passes in both Biology and Chemistry and the required UCE credits.",
      "Official page: https://vu.ac.ug/programme/higher-education-certificate-in-biological-sciences-heb"
    );
  }
  if (asksHep) {
    lines.push(
      "",
      "**HEP — Higher Education Certificate in Physical Sciences**",
      "VU's Academic Upgrading catalogue lists this programme under the Faculty of Science and Technology. I have not verified its detailed entry requirements from the programme page, so I won't guess whether your BCM results qualify.",
      "Official catalogue: https://vu.ac.ug/programmes/academic-upgrading"
    );
  }
  lines.push("", "Do you have credit passes in English, Mathematics, Biology and Chemistry at UCE?");
  return lines.join("\\n");
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  cors(res, origin);
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  const path = new URL(req.url, "http://localhost").pathname;
  if (req.method === "GET" && path === "/healthz") {
    return send(res, 200, { ok: true, service: "vu-student-ai", knowledge: knowledge.stats(), websiteSync: lastWebsiteSync });
  }
  if (req.method !== "POST" || path !== "/api/chat") return send(res, 404, { error: "Not found" });
  if (origin && !config.allowedOrigins.includes(origin)) return send(res, 403, { error: "Origin not allowed" });
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || "unknown";
  if (limited(ip)) return send(res, 429, { error: "Please wait a moment before sending another message." });
  if (!API_KEY) return send(res, 503, { error: "The VU assistant is being configured. Please use the enquiry form or contact Davis." });

  try {
    const body = await readBody(req);
    const rawMessages = Array.isArray(body.messages) ? body.messages.slice(-config.maxMessages) : [];
    const messages = rawMessages
      .filter(m => m && ["user", "model"].includes(m.role) && typeof m.text === "string")
      .map(m => ({ role: m.role, text: m.text.slice(0, config.maxMessageChars) }));
    const contents = messages.slice(-(config.historyTurns * 2))
      .map(m => ({ role: m.role, parts: [{ text: m.text }] }));
    if (!contents.length || contents.at(-1).role !== "user") return send(res, 400, { error: "Please enter a message." });

    const latestQuestion = [...messages].reverse().find(m => m.role === "user")?.text || "";
    const conversationQuestion = messages.filter(m => m.role === "user").slice(-6).map(m => m.text).join(" ");
    const isMarketingRequest = /market(ing)?|campaign|recruitment strategy|content plan|promot(e|ion)|enrolment strategy/i.test(conversationQuestion);
    const normalMatches = knowledge.search(conversationQuestion, { limit: 8 });
    const marketingMatches = isMarketingRequest
      ? knowledge.search("marketing campaign recruitment strategy graduation news events intake opportunities programmes", {
          limit: 12, categories: ["news", "graduation", "opportunity", "intake", "programme", "fees"]
        })
      : [];
    const matches = [...new Map([...normalMatches, ...marketingMatches].map(item => [item.id, item])).values()].slice(0, isMarketingRequest ? 14 : 6);
    const evidence = matches.length
      ? "\n\nWEBSITE AND CURATED KNOWLEDGE (use only what is relevant; source type identifies whether it is official VU or the owner-managed recruitment site):\n" + matches.map((item, i) =>
          `[${i + 1}] ${item.title} | Category: ${item.category} | Status: ${item.freshness} | Last checked: ${item.fetchedAt || item.verifiedAt} | Source type: ${item.source.type} | Source: ${item.source.label}${item.source.url ? " (" + item.source.url + ")" : ""}\n${item.summary}`
        ).join("\n\n")
      : "\n\nNO MATCHING VERIFIED VU KNOWLEDGE WAS FOUND. Do not claim current VU-specific facts that are not in the conversation. Give general guidance only and clearly say what needs confirmation.";

    // Deterministic guard: explicit subsidiary-only UACE cases must be guided
    // before Gemini, so a fluent but incorrect model answer cannot override the result.
    const allUserText = messages.filter(m => m.role === "user").map(m => m.text).join("\n");
    const hasALevel = /\b(a[\s-]?level|uace|advanced level|bcm)\b/i.test(allUserText);
    const hasDiploma = /\b(diploma|higher education diploma)\b/i.test(allUserText);
    const subsidiaryOnly = isSubsidiaryOnlyUace(allUserText);
    if (hasALevel && !hasDiploma && subsidiaryOnly) {
      // Follow-up questions must be answered in context; do not replay the initial
      // subsidiary-only eligibility response on every subsequent turn.
      const certificateReply = subsidiaryCertificateFollowup(latestQuestion, messages);
      if (certificateReply) return send(res, 200, { reply: certificateReply, fallback: true, sources: [
        { title: "Higher Education Certificate in Biological Sciences (HEB)", url: "https://vu.ac.ug/programme/higher-education-certificate-in-biological-sciences-heb", sourceType: "official_website" },
        { title: "Victoria University Academic Upgrading catalogue (includes HEP)", url: "https://vu.ac.ug/programmes/academic-upgrading", sourceType: "official_website" }
      ] });
      const isInitialEligibilityQuestion = /\\b(what can i do|what can i study|which course|am i eligible|do i qualify|what are my options|only subsidiary|subsidiary passes)\\b/i.test(latestQuestion);
      if (isInitialEligibilityQuestion) return send(res, 200, { reply: subsidiaryOnlyFallback(messages), fallback: true, sources: [
        { title: "Higher Education Certificate (HEC)-General", url: "https://vu.ac.ug/programme/higher-education-certificate-hec-general-heg", sourceType: "official_website" },
        { title: "Higher Education Certificate in Biological Sciences", url: "https://vu.ac.ug/programme/higher-education-certificate-in-biological-sciences-heb", sourceType: "official_website" },
        { title: "Victoria University Academics and minimum entry requirements", url: "https://vu.ac.ug/academics", sourceType: "official_website" }
      ] });
    }

    const result = await generateWithFallback({
      apiKey: API_KEY,
      fastModel: config.fastModel,
      primaryModel: config.primaryModel,
      fastTimeoutMs: config.fastTimeoutMs,
      primaryTimeoutMs: config.primaryTimeoutMs,
      totalBudgetMs: config.totalBudgetMs,
      maxOutputTokens: config.maxOutputTokens,
      systemInstruction: systemInstruction + historyContext(messages) + evidence,
      contents,
      generationConfig: { temperature: 0.25, maxOutputTokens: config.maxOutputTokens }
    });

    if (!result.ok) {
      const allUserText = messages.filter(m => m.role === "user").map(m => m.text).join("\n");
      const hasHed = /\bH\s*E\s*D\b/i.test(allUserText) || /\bHEAD\b/i.test(allUserText);
      if (hasHed && hasALevel && !hasDiploma) return send(res, 200, { reply: hedFallback(messages, matches), fallback: true, sources: matches.filter(m => m.source?.type === "official_website").map(m => ({ title: m.title, url: m.source.url })) });
      console.error("Gemini unavailable:", result.reason, result.attempts);
      return send(res, 503, { error: "The AI service is temporarily busy. Please try again shortly, or contact Davis on WhatsApp." });
    }
    return send(res, 200, { reply: result.text, model: result.model, sources: matches.map(m => ({ title: m.title, label: m.source.label, url: m.source.url || null, sourceType: m.source.type, checkedAt: m.fetchedAt || m.verifiedAt })) });
  } catch (error) {
    console.error("Chat request failed:", error.message);
    return send(res, error.status || 400, { error: error.status === 413 ? "Your message is too large. Please shorten it and try again." : "I couldn't process that message. Please try again." });
  }
});
server.listen(PORT, "0.0.0.0", () => {
  console.log(`VU Student AI listening on ${PORT}; cached knowledge records: ${knowledge.stats().total}`);
  void refreshWebsiteKnowledge();
});
