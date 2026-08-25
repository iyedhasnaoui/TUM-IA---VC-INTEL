import { supabase } from "./supabase";

const OPENAI_KEY = import.meta.env.VITE_OPENAI_KEY;

export function profileToText(startup) {
  return [
    startup.name,
    startup.summary,
    startup.business_model,
    startup.market,
    ...(startup.strengths || []),
    ...(startup.weaknesses || []),
  ]
    .filter(Boolean)
    .join(". ");
}

export async function generateEmbedding(text) {
  if (!OPENAI_KEY || !text) return null;
  try {
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: "text-embedding-3-small", input: text }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.data[0].embedding;
  } catch {
    return null;
  }
}

export async function storeEmbedding(startupId, vector) {
  if (!vector || !startupId) return;
  await supabase.from("startups").update({ embedding: vector }).eq("id", startupId);
}

export async function findSimilarStartups(vector, count = 3) {
  if (vector) {
    const { data } = await supabase.rpc("match_startups", {
      query_embedding: vector,
      match_count: count,
    });
    // RPC already returns { id, name, scores, similarity }
    if (data?.length) return data;
  }
  // Fallback: most recent scored startups — assign equal similarity weight
  const { data } = await supabase
    .from("startups")
    .select("id, name, scores, market")
    .not("scores", "is", null)
    .eq("source", "notes")
    .order("created_at", { ascending: false })
    .limit(count);
  return (data || []).map((s) => ({ ...s, similarity: 0.5 }));
}
