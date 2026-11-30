import { createServer } from "node:http";
import { readdir, stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, "public");
const photosDir = path.join(publicDir, "photos");
const port = Number(process.env.PORT) || 3000;
const imageTypes = new Map([
  [".avif", "image/avif"],
  [".bmp", "image/bmp"],
  [".gif", "image/gif"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
]);
const monthNames = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];
const monthNumbers = new Map();
monthNames.forEach((name, index) => {
  monthNumbers.set(name, index + 1);
  monthNumbers.set(name.slice(0, 3), index + 1);
});
monthNames.forEach((_, index) => monthNumbers.set(String(index + 1), index + 1));

async function getGallery() {
  let yearEntries;
  try {
    yearEntries = await readdir(photosDir, { withFileTypes: true });
  } catch (error) {
    if (error.code === "ENOENT") return { years: [] };
    throw error;
  }

  const years = [];
  for (const yearEntry of yearEntries) {
    if (!yearEntry.isDirectory() || !/^\d{4}$/.test(yearEntry.name)) continue;
    const yearPath = path.join(photosDir, yearEntry.name);
    const monthEntries = await readdir(yearPath, { withFileTypes: true });
    const months = [];

    for (const monthEntry of monthEntries) {
      if (!monthEntry.isDirectory()) continue;
      const month = monthNumbers.get(monthEntry.name.toLowerCase());
      if (!month) continue;

      const monthPath = path.join(yearPath, monthEntry.name);
      const files = await readdir(monthPath, { withFileTypes: true });
      const photos = [];

      for (const file of files) {
        if (!file.isFile() || !imageTypes.has(path.extname(file.name).toLowerCase())) continue;
        const filePath = path.join(monthPath, file.name);
        const details = await stat(filePath);
        photos.push({
          name: file.name,
          url: `/photos/${encodeURIComponent(yearEntry.name)}/${encodeURIComponent(monthEntry.name)}/${encodeURIComponent(file.name)}`,
          uploadedAt: details.mtime.toISOString(),
          size: details.size,
        });
      }

      if (photos.length) {
        photos.sort((a, b) => Date.parse(b.uploadedAt) - Date.parse(a.uploadedAt));
        months.push({ number: month, photos });
      }
    }

    if (months.length) {
      months.sort((a, b) => a.number - b.number);
      years.push({ year: Number(yearEntry.name), months });
    }
  }

  years.sort((a, b) => b.year - a.year);
  return { years };
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(value));
}

const server = createServer(async (request, response) => {
  try {
    const pathname = new URL(request.url, "http://localhost").pathname;
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" });
      response.end("Method not allowed");
      return;
    }

    if (pathname === "/api/gallery") {
      sendJson(response, 200, await getGallery());
      return;
    }

    let decodedPath;
    try {
      decodedPath = decodeURIComponent(pathname);
    } catch {
      response.writeHead(400);
      response.end("Invalid path");
      return;
    }
    const relativePath = decodedPath === "/" ? "index.html" : decodedPath.slice(1);
    const filePath = path.resolve(publicDir, relativePath);
    if (!filePath.startsWith(`${publicDir}${path.sep}`)) {
      response.writeHead(403);
      response.end("Forbidden");
      return;
    }

    const fileInfo = await stat(filePath);
    if (!fileInfo.isFile()) {
      response.writeHead(404);
      response.end("Not found");
      return;
    }

    const contentType = imageTypes.get(path.extname(filePath).toLowerCase())
      ?? (filePath.endsWith(".css") ? "text/css; charset=utf-8"
        : filePath.endsWith(".js") ? "text/javascript; charset=utf-8"
          : filePath.endsWith(".html") ? "text/html; charset=utf-8"
            : "application/octet-stream");
    response.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": fileInfo.size,
      "Cache-Control": filePath.includes(`${path.sep}photos${path.sep}`)
        ? "public, max-age=3600"
        : "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    if (request.method === "HEAD") response.end();
    else createReadStream(filePath).pipe(response);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") {
      response.writeHead(404);
      response.end("Not found");
      return;
    }
    console.error("Gallery request failed:", error);
    sendJson(response, 500, { error: "Unable to load gallery" });
  }
});

server.listen(port, () => {
  console.log(`Photo gallery is ready at http://localhost:${port}`);
});
