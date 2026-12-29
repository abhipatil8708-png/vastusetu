/**
 * Vercel Serverless Proxy for VahanaSetu AI Complaint Intelligence.
 * Keeps HF_API_TOKEN strictly server-side (NEVER prefix with VITE_!).
 * Set VITE_HF_API_ENDPOINT=/api/classify-complaint in .env / Vercel env vars.
 */
export default async function handler(
  req: { method?: string; body?: { inputs?: string; parameters?: { candidate_labels?: string[] } } },
  res: {
    status: (code: number) => { json: (body: unknown) => void };
    setHeader: (name: string, value: string) => void;
  }
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const token = process.env.HF_API_TOKEN;
  const model = process.env.HF_MODEL || 'facebook/bart-large-mnli';
  if (!token) {
    return res.status(503).json({
      error: 'HF_API_TOKEN is not configured on the server.',
    });
  }

  const inputs = req.body?.inputs?.trim();
  const candidateLabels = req.body?.parameters?.candidate_labels;
  if (!inputs || !Array.isArray(candidateLabels) || candidateLabels.length === 0) {
    return res.status(400).json({ error: 'Missing inputs or candidate_labels.' });
  }

  try {
    const hfRes = await fetch(`https://router.huggingface.co/hf-inference/models/${model}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        inputs: inputs.slice(0, 1500),
        parameters: { candidate_labels: candidateLabels.slice(0, 12) },
      }),
    });

    const data = await hfRes.json().catch(() => ({}));
    if (!hfRes.ok) {
      return res.status(hfRes.status).json({ error: 'Hugging Face inference error', detail: data });
    }

    // Normalize both router array format ([{ label, score }]) and legacy ({ labels, scores })
    if (Array.isArray(data)) {
      return res.status(200).json({
        labels: data.map((d: { label: string }) => d.label),
        scores: data.map((d: { score: number }) => d.score),
      });
    }
    return res.status(200).json(data);
  } catch (err) {
    return res.status(502).json({
      error: 'Failed to reach Hugging Face inference router.',
      message: err instanceof Error ? err.message : 'Network error',
    });
  }
}
