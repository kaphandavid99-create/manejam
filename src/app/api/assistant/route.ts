import { z } from "zod";
import { apiTenant } from "@/lib/auth/api";
import { ASSISTANT_MODEL, buildSystemPrompt, GROQ_API_URL } from "@/lib/services/assistant";

const messageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().min(1).max(8000),
});

const bodySchema = z.object({
  messages: z.array(messageSchema).min(1).max(40),
});

export async function POST(req: Request) {
  const t = await apiTenant();
  if ("error" in t) return t.error;

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "AI assistant is not configured on this deployment." }, { status: 503 });
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await req.json());
  } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const { organization: org, user } = t;
  const messages = [
    {
      role: "system",
      content: buildSystemPrompt(
        { name: org.name, type: org.type, activeModules: org.activeModules },
        `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email,
      ),
    },
    ...body.messages,
  ];

  let res: Response;
  try {
    res = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: ASSISTANT_MODEL,
        messages,
        stream: true,
        temperature: 0.4,
        max_tokens: 4096,
        reasoning_effort: "low",
      }),
    });
  } catch (err) {
    console.error("[assistant] Groq request failed:", err);
    return Response.json({ error: "Assistant is unreachable right now. Please try again." }, { status: 502 });
  }

  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    console.error(`[assistant] Groq responded ${res.status}:`, detail.slice(0, 500));
    return Response.json({ error: "Assistant is unavailable right now. Please try again." }, { status: 502 });
  }

  // Proxy Groq's SSE stream straight through to the client.
  return new Response(res.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
