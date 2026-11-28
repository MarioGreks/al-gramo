// Edge Function "identificar-nevera" (Deno, Supabase Edge Runtime).
// Recibe una foto (base64 JPEG) y el catálogo de ingredientes; pide a Gemini que reconozca
// los alimentos usando SOLO esos ingredientes y devuelve { items: [{ slug, amount, confidence }] }.
//
// Seguridad: la clave de Gemini vive como secreto (GEMINI_API_KEY) y nunca llega a la app.
// verify_jwt queda activado (valor por defecto) y además se valida al usuario aquí dentro.
import { createClient } from 'npm:@supabase/supabase-js@2';

const MODEL = Deno.env.get('GEMINI_MODEL') ?? 'gemini-3.1-flash-lite';
const MAX_IMAGE_B64 = 1_500_000; // ~1,1 MB de imagen real
const MAX_INGREDIENTS = 1500;
const MAX_ITEMS = 40;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

type Ingredient = { slug: string; name: string; unit: 'g' | 'ml' | 'ud' };

function parseIngredients(value: unknown): Ingredient[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_INGREDIENTS) return null;
  const out: Ingredient[] = [];
  for (const v of value) {
    const i = v as Partial<Ingredient>;
    if (typeof i?.slug !== 'string' || typeof i.name !== 'string') return null;
    if (i.unit !== 'g' && i.unit !== 'ml' && i.unit !== 'ud') return null;
    out.push({ slug: i.slug.slice(0, 80), name: i.name.slice(0, 80), unit: i.unit });
  }
  return out;
}

function buildPrompt(ingredients: Ingredient[]): string {
  const list = ingredients.map((i) => `${i.slug} | ${i.name} | ${i.unit}`).join('\n');
  return [
    'Eres el ayudante de cocina de una app para hogares. Mira la foto (una nevera, una despensa o la compra recién hecha).',
    'Identifica los alimentos que se vean con claridad y asócialos ÚNICAMENTE a ingredientes de esta lista (formato: slug | nombre | unidad):',
    list,
    'Reglas:',
    '- Usa solo slugs de la lista. Ignora todo lo que no esté en la lista y todo lo que no sea comida.',
    '- No repitas un slug: suma lo que veas de ese ingrediente en una sola entrada.',
    '- "amount" es la cantidad estimada en la unidad del ingrediente (g, ml o ud). Sé conservador: ante la duda, estima menos.',
    '- "confidence" va de 0 a 1 y refleja lo seguro que estás de que ese ingrediente aparece en la foto.',
    '- Si no reconoces nada de la lista, devuelve una lista vacía.',
  ].join('\n');
}

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          slug: { type: 'STRING' },
          amount: { type: 'NUMBER' },
          confidence: { type: 'NUMBER' },
        },
        required: ['slug', 'amount', 'confidence'],
      },
    },
  },
  required: ['items'],
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  // Usuario autenticado.
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'No has iniciado sesión.' }, 401);
  const supabase = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return json({ error: 'No has iniciado sesión.' }, 401);

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return json({ error: 'Falta el secreto GEMINI_API_KEY en Supabase.' }, 500);

  // Entrada.
  let body: { image?: unknown; ingredients?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'El cuerpo no es JSON válido.' }, 400);
  }
  const image = typeof body.image === 'string' ? body.image.replace(/^data:image\/\w+;base64,/, '') : '';
  if (!image) return json({ error: 'Falta la imagen.' }, 400);
  if (image.length > MAX_IMAGE_B64) {
    return json({ error: 'La imagen es demasiado grande (máximo 1,5 MB en base64). Reduce su tamaño.' }, 400);
  }
  const ingredients = parseIngredients(body.ingredients);
  if (!ingredients) return json({ error: 'La lista de ingredientes no es válida.' }, 400);
  const bySlug = new Map(ingredients.map((i) => [i.slug, i]));

  // Llamada a Gemini (sin registrar la imagen).
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [
          { parts: [{ text: buildPrompt(ingredients) }, { inline_data: { mime_type: 'image/jpeg', data: image } }] },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    });
  } catch {
    return json({ error: 'No se pudo contactar con Gemini.' }, 502);
  }
  if (res.status === 429) return json({ error: 'Se ha agotado la cuota gratuita de Gemini. Prueba más tarde.' }, 429);
  if (!res.ok) {
    console.error('Gemini respondió con estado', res.status);
    return json({ error: 'Gemini no pudo analizar la foto.' }, 502);
  }

  // Validación de la respuesta.
  let parsed: { items?: unknown };
  try {
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    parsed = JSON.parse(String(text ?? ''));
  } catch {
    return json({ error: 'Gemini devolvió una respuesta que no se entiende.' }, 502);
  }
  const raw = Array.isArray(parsed.items) ? parsed.items : [];
  const seen = new Set<string>();
  const items: { slug: string; amount: number; confidence: number }[] = [];
  for (const r of raw) {
    const it = r as { slug?: unknown; amount?: unknown; confidence?: unknown };
    if (typeof it.slug !== 'string' || !bySlug.has(it.slug) || seen.has(it.slug)) continue;
    const amount = Number(it.amount);
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const confidence = Math.min(1, Math.max(0, Number(it.confidence) || 0));
    seen.add(it.slug);
    items.push({ slug: it.slug, amount: Math.round(amount), confidence });
    if (items.length >= MAX_ITEMS) break;
  }
  return json({ items });
});
