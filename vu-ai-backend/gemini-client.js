const breakers = new Map();
const TRANSIENT = new Set([408, 429, 500, 502, 503, 504]);

function breakerFor(model) {
  const state = breakers.get(model) || { failures: 0, openUntil: 0 };
  breakers.set(model, state);
  return state;
}

export function isOpen(model) {
  return breakerFor(model).openUntil > Date.now();
}

function recordSuccess(model) {
  breakers.set(model, { failures: 0, openUntil: 0 });
}

function recordFailure(model, status) {
  const state = breakerFor(model);
  state.failures += 1;
  // A missing model or unsupported model should not be retried on every request.
  if (status === 404) state.openUntil = Date.now() + 10 * 60 * 1000;
  else if (state.failures >= 3) state.openUntil = Date.now() + 30 * 1000;
}

export function resetBreakers() {
  breakers.clear();
}

async function requestModel({ apiKey, model, contents, systemInstruction, generationConfig, timeoutMs }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: systemInstruction }] }, contents, generationConfig }),
        signal: controller.signal
      }
    );
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload?.error?.message || `Gemini returned HTTP ${response.status}`);
      error.status = response.status;
      throw error;
    }
    const answer = payload?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
    if (!answer) {
      const error = new Error("Gemini returned an empty answer.");
      error.status = 502;
      throw error;
    }
    recordSuccess(model);
    return { ok: true, text: answer, model, finishReason: payload?.candidates?.[0]?.finishReason || null };
  } catch (error) {
    recordFailure(model, error.status || 0);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateWithFallback(options) {
  const started = Date.now();
  const plan = [
    { model: options.fastModel, timeoutMs: options.fastTimeoutMs },
    { model: options.primaryModel, timeoutMs: options.primaryTimeoutMs }
  ].filter((item, index, all) => item.model && all.findIndex(other => other.model === item.model) === index);
  const attempts = [];
  let lastError;
  for (const item of plan) {
    if (Date.now() - started >= options.totalBudgetMs) break;
    if (isOpen(item.model)) {
      attempts.push({ model: item.model, skipped: "circuit_open" });
      continue;
    }
    try {
      const result = await requestModel({ ...options, ...item });
      return { ...result, attempts, elapsedMs: Date.now() - started };
    } catch (error) {
      lastError = error;
      attempts.push({ model: item.model, status: error.status || 0 });
      if (error.status && !TRANSIENT.has(error.status) && error.status !== 404) break;
    }
  }
  return {
    ok: false,
    reason: lastError?.message || "AI models are temporarily unavailable.",
    status: lastError?.status || 503,
    attempts,
    elapsedMs: Date.now() - started
  };
}
