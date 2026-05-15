import { createServer, IncomingMessage, ServerResponse } from "http";
import { scraper } from "./src/index.js";

const PORT = Number(process.env.PORT) || 3000;

function parseBody(req: IncomingMessage): Promise<any> {
    return new Promise((resolve, reject) => {
        let body = "";
        req.on("data", chunk => (body += chunk));
        req.on("end", () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch {
                reject(new Error("Invalid JSON body"));
            }
        });
    });
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
    }

    const [pathname, rawQuery] = (req.url ?? "/").split("?");

    if (pathname !== "/reviews") {
        res.writeHead(404);
        res.end(JSON.stringify({
            error: "Not found.",
            usage: {
                GET: "GET /reviews?place_id=0xXXX:0xXXX&sort_type=newest&pages=max&clean=true",
                POST: "POST /reviews  body: { place_id, sort_type?, pages?, clean?, search_query? }"
            }
        }));
        return;
    }

    try {
        let place_id: string | undefined;
        let sort_type = "newest";
        let search_query = "";
        let pages: string | number = "max";
        let clean = true;
        let experimental = false;

        if (req.method === "GET") {
            // URLSearchParams handles = and & correctly (values must be encoded by client)
            const q = new URLSearchParams(rawQuery ?? "");
            place_id = q.get("place_id") ?? undefined;
            if (q.get("sort_type")) sort_type = q.get("sort_type")!;
            if (q.get("search_query")) search_query = q.get("search_query")!;
            if (q.get("pages")) pages = q.get("pages") === "max" ? "max" : Number(q.get("pages")!);
            if (q.has("clean")) clean = q.get("clean") !== "false";
            if (q.has("experimental")) experimental = q.get("experimental") === "true";
        } else if (req.method === "POST") {
            const body = await parseBody(req);
            place_id = body.place_id;
            if (body.sort_type) sort_type = body.sort_type;
            if (body.search_query) search_query = body.search_query;
            if (body.pages !== undefined) pages = body.pages;
            if (body.clean !== undefined) clean = body.clean;
            if (body.experimental !== undefined) experimental = body.experimental;
        } else {
            res.writeHead(405);
            res.end(JSON.stringify({ error: "Method not allowed. Use GET or POST." }));
            return;
        }

        if (!place_id) {
            res.writeHead(400);
            res.end(JSON.stringify({
                error: "Missing required parameter: place_id",
                format: "Hex CID from Google Maps URL, e.g. 0x317527b55ef75c61:0xa32a35994964b924",
                hint: "Extract from Google Maps URL: the value after !1s and before next ! in the data= segment"
            }));
            return;
        }

        console.log(`[${new Date().toISOString()}] place_id=${place_id} sort=${sort_type} pages=${pages}`);
        const reviews = await scraper(place_id, { sort_type, search_query, pages, clean, experimental });

        if (reviews === 0) {
            res.writeHead(200);
            res.end(JSON.stringify({ success: true, count: 0, reviews: [] }));
            return;
        }

        res.writeHead(200);
        res.end(JSON.stringify({ success: true, count: (reviews as any[]).length, reviews }));

    } catch (e: any) {
        console.error(e);
        res.writeHead(500);
        res.end(JSON.stringify({ error: e.message ?? "Internal server error" }));
    }
});

server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
        console.error(`\n[ERROR] Port ${PORT} is already in use.`);
        console.error(`Run this command to free it, then try again:\n`);
        console.error(`  Windows : FOR /F "tokens=5" %P IN ('netstat -ano ^| findstr :${PORT} ^| findstr LISTENING') DO taskkill /PID %P /F`);
        console.error(`  PowerShell: Get-Process -Id (Get-NetTCPConnection -LocalPort ${PORT}).OwningProcess | Stop-Process -Force\n`);
    } else {
        console.error("[ERROR]", err.message);
    }
    process.exit(1);
});

server.listen(PORT, () => {
    console.log(`\nGoogle Maps Review Scraper API`);
    console.log(`================================`);
    console.log(`Server: http://localhost:${PORT}`);
    console.log(`\nGET  /reviews?place_id=0xXXX:0xXXX&sort_type=newest&pages=max&clean=true`);
    console.log(`POST /reviews  body: { "place_id": "0xXXX:0xXXX", "sort_type": "newest" }\n`);
    console.log(`place_id for Dreamplex Ngo Quang Huy : 0x317527b55ef75c61:0xa32a35994964b924`);
    console.log(`place_id for Nha hang Qua Ngon       : 0x317528d50af73fcb:0x3a1550f5be1d7af8\n`);
});
