const { createHash, timingSafeEqual } = require("node:crypto");

const topicsKey = "moon-os:public:topics";
const imagesKey = "moon-os:public:images";
const hiddenKey = "moon-os:public:hidden-examples";
const examples = new Set(["featured", "miku", "miku-2"]);
const topicId = /^[a-zA-Z0-9-]{1,80}$/;
const imageData = /^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+={0,2})$/;

async function redis(command, transaction = false) {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Banco não configurado");

  const path = transaction ? "/multi-exec" : "";
  const response = await fetch(`${url.replace(/\/$/, "")}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(8000),
  });
  const data = await response.json();
  const results = transaction ? data : [data];
  if (!response.ok || !Array.isArray(results) || results.some((item) => item.error)) {
    throw new Error("Falha no armazenamento");
  }
  return transaction ? results.map((item) => item.result) : data.result;
}

function authorized(header) {
  const key = process.env.TOPICS_ADMIN_KEY;
  if (!key || typeof header !== "string" || !header.startsWith("Bearer ")) return false;

  const expected = createHash("sha256").update(key).digest();
  const supplied = createHash("sha256").update(header.slice(7)).digest();
  return timingSafeEqual(expected, supplied);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  const { id, image, example } = req.query;
  try {
    if (req.method === "GET") {
      if (image !== undefined) {
        if (typeof image !== "string" || !topicId.test(image)) return res.status(400).end();
        const value = await redis(["HGET", imagesKey, image]);
        const match = typeof value === "string" && imageData.exec(value);
        if (!match) return res.status(404).end();
        res.setHeader("Content-Type", match[1]);
        return res.status(200).send(Buffer.from(match[2], "base64"));
      }

      const [records, hiddenExamples] = await Promise.all([
        redis(["HVALS", topicsKey]),
        redis(["SMEMBERS", hiddenKey]),
      ]);
      const topics = records.map(JSON.parse).sort((a, b) => b.createdAt - a.createdAt);
      return res.status(200).json({ topics, hiddenExamples });
    }

    if (req.method !== "POST" && req.method !== "DELETE") {
      res.setHeader("Allow", "GET, POST, DELETE");
      return res.status(405).json({ error: "Método não permitido." });
    }
    if (!process.env.TOPICS_ADMIN_KEY) {
      return res.status(503).json({ error: "A chave de administração ainda não foi configurada." });
    }
    if (!authorized(req.headers.authorization)) {
      return res.status(401).json({ error: "Chave de administração incorreta." });
    }
    if (req.method === "POST" && req.query.access === "verify") {
      return res.status(204).end();
    }

    if (req.method === "DELETE") {
      if (examples.has(example)) {
        await redis(["SADD", hiddenKey, example]);
      } else if (typeof id === "string" && topicId.test(id)) {
        await redis([["HDEL", topicsKey, id], ["HDEL", imagesKey, id]], true);
      } else {
        return res.status(400).json({ error: "Tópico inválido." });
      }
      return res.status(204).end();
    }

    const post = req.body;
    if (!post || typeof post.id !== "string" || !topicId.test(post.id) ||
        typeof post.title !== "string" || post.title.length > 80 ||
        typeof post.text !== "string" || post.text.length > 280 ||
        !["compact", "featured"].includes(post.layout)) {
      return res.status(400).json({ error: "Título, texto ou formato inválido." });
    }
    const hasImage = post.image !== undefined;
    const match = hasImage && typeof post.image === "string" &&
      post.image.length <= 1_333_400 && imageData.exec(post.image);
    if ((hasImage && (!match || Buffer.byteLength(match[2], "base64") > 1_000_000)) ||
        (post.layout === "featured" && !match) || (!post.text.trim() && !match)) {
      return res.status(400).json({ error: "Envie texto ou uma imagem válida de até 1 MB para o formato escolhido." });
    }
    const topic = {
      id: post.id,
      title: post.title.trim(),
      text: post.text.trim(),
      layout: post.layout,
      createdAt: Date.now(),
      hasImage,
    };
    await redis([
      ["HSET", topicsKey, topic.id, JSON.stringify(topic)],
      hasImage ? ["HSET", imagesKey, topic.id, post.image] : ["HDEL", imagesKey, topic.id],
    ], true);
    return res.status(201).json(topic);
  } catch {
    return res.status(503).json({ error: "O armazenamento de tópicos está indisponível no momento." });
  }
};
