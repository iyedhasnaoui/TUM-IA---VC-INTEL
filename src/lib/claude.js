const ANTHROPIC_KEY = import.meta.env.VITE_ANTHROPIC_KEY;
const MODEL = "claude-sonnet-4-6";

async function callClaude({ systemPrompt, userMessage, useWebSearch = false }) {
  const tools = useWebSearch
    ? [{ type: "web_search_20250305", name: "web_search" }]
    : undefined;

  const body = {
    model: MODEL,
    max_tokens: 4096,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
    ...(tools && { tools }),
  };

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": ANTHROPIC_KEY,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Claude API error ${res.status}: ${err}`);
  }

  const data = await res.json();
  const textBlock = data.content.find((b) => b.type === "text");
  if (!textBlock) throw new Error("No text block in Claude response");

  const raw = textBlock.text.trim();
  const jsonMatch = raw.match(/```(?:json)?\s*([\s\S]*?)```/) || [null, raw];
  return JSON.parse(jsonMatch[1].trim());
}

export async function extractStartupProfile(rawNotes) {
  return callClaude({
    systemPrompt: "You are an expert VC analyst. Return ONLY valid JSON, no markdown, no preamble.",
    userMessage: `Read the following call notes and extract structured information about the startup discussed.

Return ONLY a valid JSON object with these fields:
{
  "name": "startup name",
  "summary": "one sentence description",
  "business_model": "how they make money",
  "market": "the market they operate in",
  "strengths": ["strength 1", "strength 2"],
  "weaknesses": ["weakness 1", "weakness 2"],
  "claims": ["specific factual claim 1", "specific factual claim 2"]
}

If a field cannot be determined from the notes, use null.
Do not include any text outside the JSON object.

Notes:
${rawNotes}`,
  });
}

export async function scoreTrust(name, market, claims) {
  return callClaude({
    systemPrompt: "You are a skeptical VC analyst. Return ONLY valid JSON, no markdown, no preamble.",
    userMessage: `Review the following claims made by a startup founder and assess their credibility.

For each claim, flag if it seems: realistic, uncertain, or suspicious.
Then give an overall trust label: "strong", "consistent", "uncertain", or "weak".
Also write one sentence explaining the overall assessment.

Return ONLY a valid JSON object:
{
  "claim_flags": [
    { "claim": "...", "flag": "realistic" | "uncertain" | "suspicious" }
  ],
  "trust_label": "strong" | "consistent" | "uncertain" | "weak",
  "trust_reason": "one sentence explanation"
}

Startup: ${name}
Market: ${market}
Claims: ${JSON.stringify(claims)}`,
  });
}

export async function extractTodos(rawNotes) {
  return callClaude({
    systemPrompt: "You are an assistant to a busy VC. Return ONLY valid JSON, no markdown, no preamble.",
    userMessage: `Read these call notes and extract all action items — both explicit (directly stated) and implicit (things a good analyst would infer should be done).

Return ONLY a valid JSON array:
[
  {
    "task": "...",
    "company": "...",
    "urgency": "today" | "week" | "later",
    "implicit": true | false,
    "source_quote": "..."
  }
]

Notes:
${rawNotes}`,
  });
}

export async function enrichFromWeb(startupName) {
  return callClaude({
    systemPrompt: "You are a VC research analyst. Return ONLY valid JSON, no markdown, no preamble.",
    userMessage: `Search the web for information about the startup "${startupName}" and build a structured profile.

Return ONLY a valid JSON object:
{
  "name": "...",
  "summary": "one sentence description",
  "business_model": "how they make money",
  "market": "the market they operate in",
  "strengths": ["..."],
  "weaknesses": ["..."],
  "claims": []
}`,
    useWebSearch: true,
  });
}

export async function discoverMarket(startupName, market, summary) {
  return callClaude({
    systemPrompt: "You are a VC market research analyst. Return ONLY valid JSON, no markdown, no preamble.",
    userMessage: `Search the web for companies similar to ${startupName}, which operates in the ${market} space with the following profile: ${summary}.

Find 5 to 6 real companies that compete in the same market or serve the same customer need. For each, return:
- Company name
- One sentence description
- Estimated market size: "small", "mid", or "large"
- Growth potential score 0–100
- Differentiation score 0–100

Return ONLY a valid JSON array:
[
  {
    "name": "...",
    "description": "...",
    "market_size": "small" | "mid" | "large",
    "growth": 0-100,
    "differentiation": 0-100
  }
]

Do not include ${startupName} itself in the results.`,
    useWebSearch: true,
  });
}

export async function discoverOpportunities(coveredMarkets, recentSummaries) {
  return callClaude({
    systemPrompt: "You are a senior VC analyst. Return ONLY valid JSON, no markdown, no preamble.",
    userMessage: `A VC firm has seen startups in these markets:
${coveredMarkets.join(", ")}

Recent company summaries from their notes:
${recentSummaries.slice(0, 8).join("\n")}

Search the web for the hottest, fastest-growing startup markets RIGHT NOW that this VC has NOT yet explored based on the above.

For each opportunity:
- Must be a market cluster NOT present in their current deal flow
- Must be trending or growing significantly today (use real data)
- Estimate realistic return potential if they allocate capital now

Return ONLY a valid JSON array of 5 opportunities, ordered by urgency (highest first):
[
  {
    "market": "Specific market cluster name",
    "why_undiscovered": "One sentence — why this VC likely hasn't seen it yet",
    "market_size_b": <number in billions USD>,
    "growth_cagr": <integer percent>,
    "potential_multiple": "e.g. 6-10x",
    "win_probability": <integer 0-100>,
    "time_horizon_years": <integer>,
    "urgency": "high" | "medium" | "low",
    "why_now": "One sentence catalyst — why invest NOW specifically",
    "example_companies": ["real company 1", "real company 2", "real company 3"]
  }
]`,
    useWebSearch: true,
  });
}

export async function scoreStartup(startupProfile, similarStartups) {
  // Only use calibrators with a valid overall score
  const calibrators = (similarStartups || []).filter((s) => s.scores?.overall != null);

  const similarities = calibrators.map((s) => s.similarity ?? 0.5);
  const avgSim = similarities.length
    ? similarities.reduce((a, b) => a + b, 0) / similarities.length
    : 0;
  // α = 0 when no calibrators → pure base score
  const alpha = calibrators.length > 0 ? +(0.3 + 0.4 * avgSim).toFixed(2) : 0;

  const calibratorSection = calibrators.length > 0
    ? `## STEP 2 — Similarity-weighted peer score
Each calibrator below has a similarity score (0–1). Normalize so weights sum to 1:
  w_j = similarity_j / Σ similarity_j
Then: peer = Σ (w_j * calibrator_j.scores.overall)

## STEP 3 — Final score  (α = ${alpha})
  overall = ${1 - alpha} * b + ${alpha} * peer

## CALIBRATORS
${JSON.stringify(calibrators, null, 2)}`
    : `## NO CALIBRATORS AVAILABLE
Use α = 0: overall = b (pure base score from Step 1 only). Do not invent peer scores.`;

  return callClaude({
    systemPrompt: "You are a quantitative VC analyst. Return ONLY valid JSON, no markdown, no preamble.",
    userMessage: `Score this startup using the calibration-anchored model below.

## STEP 1 — Base score (b)
Estimate each dimension 0–100 (50 = market average) from the startup profile.
  b = 0.35*growth + 0.25*market_size + 0.20*differentiation + 0.20*trust

${calibratorSection}

Rules:
- Never return 0 unless the startup is genuinely worthless
- Clamp all values to [1, 99]
- overall must exactly equal the formula result, rounded to nearest integer

## STARTUP TO SCORE
${JSON.stringify(startupProfile, null, 2)}

Return ONLY valid JSON:
{
  "growth": 0-100,
  "differentiation": 0-100,
  "market_size": 0-100,
  "trust": 0-100,
  "overall": 0-100,
  "score_reason": "one sentence explaining the score"
}`,
  });
}
