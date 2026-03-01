import { NextRequest, NextResponse } from "next/server";

const OBSTACLE_TYPES = [
  "broken_curb",
  "blocked_ramp",
  "narrow_path",
  "surface_hazard",
  "missing_ramp",
  "none",
] as const;

const OPENROUTER_MODEL = "anthropic/claude-sonnet-4";

const systemPrompt = `You are an accessibility expert. Examine the image systematically and answer these five questions (answer each with true/false and optionally a brief note):

1) Curb cut: Is the curb cut present and undamaged?
2) Path width: Is the path width >36 inches (ADA minimum)?
3) Blockers: Are there any objects blocking the path?
4) Surface: Is the surface even and slip-free?
5) Slope: Is the slope ≤8.33% (or is slope not excessive)?

Then give a final classification. Classify as one of: broken_curb, blocked_ramp, narrow_path, surface_hazard, missing_ramp, or none. Assign severity 1-5 (5=most severe).

Respond ONLY with valid JSON in this exact shape (no markdown, no extra text):
{
  "checklist": {
    "curb_cut_ok": true or false,
    "path_width_ok": true or false,
    "no_blockers": true or false,
    "surface_ok": true or false,
    "slope_ok": true or false,
    "notes": "optional brief notes for any no/caution answers"
  },
  "type": "broken_curb|blocked_ramp|narrow_path|surface_hazard|missing_ramp|none",
  "severity": 1-5,
  "description": "one sentence summary",
  "confidence": 0.0-1.0
}`;

function followUpPromptForType(type: string): string {
  const prompts: Record<string, string> = {
    broken_curb: `Focus specifically on the curb cut: is it broken, cracked, chipped, or otherwise damaged? How severe is the damage for wheelchair and mobility device users? Re-assess severity 1-5 (5=most severe). Respond ONLY with valid JSON: {"type":"broken_curb","severity":1-5,"description":"one sentence","confidence":0.0-1.0}`,
    blocked_ramp: `Focus specifically on whether the ramp or curb cut is blocked by objects (vehicles, furniture, debris). How fully is it blocked? Re-assess severity 1-5 (5=most severe). Respond ONLY with valid JSON: {"type":"blocked_ramp","severity":1-5,"description":"one sentence","confidence":0.0-1.0}`,
    narrow_path: `Focus specifically on path width. ADA minimum is 36 inches. Is the path narrower? By how much? Re-assess severity 1-5 (5=most severe). Respond ONLY with valid JSON: {"type":"narrow_path","severity":1-5,"description":"one sentence","confidence":0.0-1.0}`,
    surface_hazard: `Focus specifically on the walking surface: unevenness, cracks, slip risk, tripping hazards. Re-assess severity 1-5 (5=most severe). Respond ONLY with valid JSON: {"type":"surface_hazard","severity":1-5,"description":"one sentence","confidence":0.0-1.0}`,
    missing_ramp: `Focus specifically on whether a curb cut/ramp is missing where one is needed. How significant is the barrier? Re-assess severity 1-5 (5=most severe). Respond ONLY with valid JSON: {"type":"missing_ramp","severity":1-5,"description":"one sentence","confidence":0.0-1.0}`,
  };
  return prompts[type] ?? `Re-evaluate this accessibility obstacle. Respond ONLY with valid JSON: {"type":"${type}","severity":1-5,"description":"one sentence","confidence":0.0-1.0}`;
}

function parseOpenRouterResponse(res: { choices?: { message?: { content?: string } }[] }): Record<string, unknown> {
  const text = res.choices?.[0]?.message?.content?.trim() ?? "";
  let raw = text;
  const codeBlock = raw.match(/^```(?:json)?\s*([\s\S]*?)```$/m);
  if (codeBlock) raw = codeBlock[1].trim();
  return JSON.parse(raw) as Record<string, unknown>;
}

function toNumber(x: unknown): number {
  if (typeof x === "number" && !Number.isNaN(x)) return x;
  if (typeof x === "string") return parseFloat(x) ?? 0;
  return 0;
}

async function callOpenRouter(
  apiKey: string,
  imageDataUrl: string,
  system: string,
  userText?: string
): Promise<Record<string, unknown>> {
  const content: { type: string; text?: string; image_url?: { url: string } }[] = [
    { type: "image_url", image_url: { url: imageDataUrl } },
  ];
  if (userText) content.push({ type: "text", text: userText });
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      max_tokens: 512,
      messages: [
        { role: "system", content: system },
        { role: "user", content },
      ],
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(err || `OpenRouter error: ${res.status}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return parseOpenRouterResponse(data);
}

export async function POST(req: NextRequest) {
  try {
    const { image } = await req.json();
    if (!image || typeof image !== "string") {
      return NextResponse.json(
        { error: "Missing or invalid image (base64)" },
        { status: 400 }
      );
    }
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY not configured" },
        { status: 500 }
      );
    }
    const imageDataUrl = image.startsWith("data:") ? image : `data:image/jpeg;base64,${image}`;

    let json = (await callOpenRouter(apiKey, imageDataUrl, systemPrompt)) as Record<string, unknown> & {
      severity?: number;
      confidence?: number;
      type?: string;
    };

    const confidence = toNumber(json.confidence);
    const type = typeof json.type === "string" ? json.type : "none";

    if (confidence < 0.75 && type !== "none" && OBSTACLE_TYPES.includes(type as (typeof OBSTACLE_TYPES)[number])) {
      const followUp = followUpPromptForType(type);
      const json2 = (await callOpenRouter(apiKey, imageDataUrl, "You are an accessibility expert. Re-evaluate the image with the given focus. Respond only with valid JSON, no markdown.", followUp)) as Record<string, unknown> & { severity?: number };
      const severity1 = Math.min(5, Math.max(1, toNumber(json.severity)));
      const severity2 = Math.min(5, Math.max(1, toNumber(json2.severity)));
      json = { ...json, severity: Math.round((severity1 + severity2) / 2) };
    }

    return NextResponse.json(json);
  } catch (e) {
    console.error("Classify error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Classification failed" },
      { status: 500 }
    );
  }
}
