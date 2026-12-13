const http = require("node:http");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const topics = require("./api/topics");

const blogDirectory = path.join(__dirname, "blog");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/api/topics") {
      req.query = Object.fromEntries(url.searchParams);
      res.status = (code) => {
        res.statusCode = code;
        return res;
      };
      res.json = (data) => {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify(data));
      };
      res.send = (data) => res.end(data);
      if (req.method === "POST") {
        const chunks = [];
        let bytes = 0;
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > 1_500_000) {
            res.status(413).json({ error: "A publicação é grande demais." });
            return;
          }
          chunks.push(chunk);
        }
        if (bytes) req.body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      }
      return await topics(req, res);
    }

    if (url.pathname === "/") {
      res.writeHead(302, { Location: "/blog/index.html" }).end();
      return;
    }
    const pathname = decodeURIComponent(url.pathname);
    const file = path.resolve(__dirname, "." + pathname);
    const type = types[path.extname(file).toLowerCase()];
    if (!file.startsWith(blogDirectory + path.sep) || !type) {
      res.writeHead(404).end();
      return;
    }
    const asset = await readFile(file);
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" }).end(asset);
  } catch (error) {
    res.writeHead(error.code === "ENOENT" ? 404 : 400).end();
  }
});

server.listen(Number(process.env.PORT || 3000), "127.0.0.1", () => {
  console.log(`Prévia do blog: http://127.0.0.1:${server.address().port}/`);
});
