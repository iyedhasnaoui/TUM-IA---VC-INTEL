export const CATEGORY_RULES = [
  { name: "AI & ML",    color: "#818cf8", re: /\b(llm|gpt|claude|ai\b|ml\b|machine.?learn|neural|inference|embedding|vector.?db|nlp|language.?model|foundation.?model|observabilit|mlops)\b/i },
  { name: "Fintech",    color: "#06b6d4", re: /\b(fintech|payment|finance|treasury|spend.?manage|banking|lending|credit|invoice|payroll|accounting|b2b.?pay|saas.*finance)\b/i },
  { name: "Healthcare", color: "#34d399", re: /\b(health|medical|clinical|pharma|drug|biotech|hospital|patient|ehr|fda|ema|trial|genomic|diagnostic|regulatory.*submiss)\b/i },
  { name: "Climate",    color: "#4ade80", re: /\b(climate|carbon|sustainab|green|emission|decarboni|renewabl|clean.?tech|esg|scope.?[123]|cbam)\b/i },
  { name: "Security",   color: "#fb923c", re: /\b(securi|cyber|fraud|compliance|risk|zero.?trust|identity|auth)\b/i },
  { name: "Dev Tools",  color: "#a78bfa", re: /\b(devops|developer|infrastructure|api.?platform|cloud|deploy|cicd|container|observ)\b/i },
  { name: "Logistics",  color: "#f472b6", re: /\b(logistics|fleet|supply.?chain|transport|delivery|freight|warehouse|last.?mile)\b/i },
];

export const OTHER_COLOR = "#64748b";

export function getCategory(startup) {
  const text = [startup.name, startup.market, startup.summary, startup.business_model]
    .filter(Boolean).join(" ");
  for (const rule of CATEGORY_RULES) {
    if (rule.re.test(text)) return rule;
  }
  return { name: "Other", color: OTHER_COLOR };
}
