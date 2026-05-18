import express from "express";
import { createServer as createViteServer } from "vite";
import axios from "axios";
import * as cheerio from "cheerio";
import https from "https";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route to fetch URL content
  app.post("/api/fetch-url", async (req, res) => {
    let { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: "URL is required" });
    }

    url = url.trim();

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = 'https://' + url;
    }

    const fetchUrl = async (targetUrl: string, attempt = 1): Promise<any> => {
      try {
        const agent = new https.Agent({  
          rejectUnauthorized: false,
          // Allow legacy renegotiation and weaker ciphers to fix handshake failures
          ciphers: 'DEFAULT:@SECLEVEL=0',
          minVersion: 'TLSv1'
        });

        return await axios.get(targetUrl, {
          httpsAgent: agent,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
            "Referer": "https://www.google.com/",
            "Upgrade-Insecure-Requests": "1",
            "Cache-Control": "no-cache",
            "Pragma": "no-cache"
          },
          timeout: 15000, // 15 seconds timeout
          maxRedirects: 5,
          validateStatus: function (status) {
            return status >= 200 && status < 300; // default
          },
        });
      } catch (error: any) {
        // Retry Strategy
        if (attempt < 3 && error.response && (error.response.status === 404 || error.response.status === 403)) {
          let nextUrl = targetUrl;
          
          // Strategy 1: Toggle trailing slash (Attempt 2)
          if (attempt === 1) {
            const hasSlash = targetUrl.endsWith('/');
            nextUrl = hasSlash ? targetUrl.slice(0, -1) : targetUrl + '/';
            console.log(`Retry 1 (Slash): ${targetUrl} -> ${nextUrl}`);
            return fetchUrl(nextUrl, 2);
          }
          
          // Strategy 2: Toggle 'www.' (Attempt 3)
          if (attempt === 2) {
            // Reset slash logic first to base
            // Then toggle www
            const urlObj = new URL(targetUrl);
            if (urlObj.hostname.startsWith('www.')) {
              urlObj.hostname = urlObj.hostname.replace('www.', '');
            } else {
              urlObj.hostname = 'www.' + urlObj.hostname;
            }
            nextUrl = urlObj.toString();
            console.log(`Retry 2 (WWW): ${targetUrl} -> ${nextUrl}`);
            return fetchUrl(nextUrl, 3);
          }
        }
        throw error;
      }
    };

    try {
      const response = await fetchUrl(url);
      const html = response.data;
      const $ = cheerio.load(html);

      // Remove scripts, styles, and other non-content elements
      $("script").remove();
      $("style").remove();
      $("noscript").remove();
      $("iframe").remove();
      $("svg").remove(); // Remove SVGs as they often contain text that messes up flow
      $("template").remove();
      $("[hidden]").remove();
      $("[aria-hidden='true']").remove();
      $("[style*='display: none']").remove();
      $("[style*='display:none']").remove();
      $("[style*='visibility: hidden']").remove();
      $("[style*='visibility:hidden']").remove();

      // Replace <br> with space + newline
      $("br").replaceWith(" \n");
      
      // Add space after inline elements to prevent concatenation (like navigation links)
      $("a, button, span, label").after(" ");

      // Add space + newline after block elements to ensure separation
      $("p, div, h1, h2, h3, h4, h5, h6, li, tr, td, th, article, section, header, footer, nav, blockquote, pre").after(" \n");

      // Extract text
      let text = $("body").text();
      
      // Normalize whitespace: 
      // 1. Replace multiple spaces/tabs with a single space
      text = text.replace(/[ \t]+/g, " ");
      // 2. Replace multiple newlines with a double newline (to preserve paragraph breaks but remove excessive whitespace)
      text = text.replace(/\n\s*\n/g, "\n\n");
      
      // Deduplicate paragraphs to handle responsive design duplicates (mobile vs desktop content)
      const paragraphs = text.split("\n\n");
      const uniqueParagraphs = paragraphs.filter((p, index, self) => {
        const trimmed = p.trim();
        // Always keep short segments (titles, nav items) as they might be contextually important
        // Only deduplicate substantial content blocks (> 30 chars)
        if (trimmed.length < 30) return true;
        
        // Find if this paragraph exists elsewhere
        const firstIndex = self.findIndex(x => x.trim() === trimmed);
        return firstIndex === index;
      });
      
      text = uniqueParagraphs.join("\n\n");
      
      text = text.trim();
      const title = $("title").text().trim();

      // We limit the text length to avoid token limits if necessary, 
      // but Gemini Flash has a large context window.
      // Let's return a reasonable chunk.
      const truncatedText = text.slice(0, 50000); 

      res.json({ title, content: truncatedText });
    } catch (error: any) {
      // Only log unexpected errors (500s or network issues), suppress 404/403 logs
      const status = error.response ? error.response.status : 500;
      if (status >= 500) {
        console.error("Error fetching URL:", error.message);
      }
      
      let statusCode = 500;
      let errorMessage = "Failed to fetch URL content.";

      if (error.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        statusCode = error.response.status;
        errorMessage = `Failed to fetch URL: ${error.response.status} ${error.response.statusText}`;
        
        // If the target URL is not found, return 400 (Bad Request) to the client
        // to distinguish from a 404 on our own API
        if (statusCode === 404) {
          statusCode = 400;
          errorMessage = "The provided URL was not found (404). Please check the link.";
        }
        // Handle 403/401 specially
        if (statusCode === 403 || statusCode === 401) {
          statusCode = 400;
          errorMessage = "Access to the URL was denied (403/401). The site may block bots.";
        }
      } else if (error.request) {
        // The request was made but no response was received
        errorMessage = "No response received from the target URL. It might be down or blocking requests.";
        statusCode = 504; // Gateway Timeout
      } else {
        // Something happened in setting up the request that triggered an Error
        errorMessage = error.message;
        statusCode = 500;
      }

      // Handle DNS errors
      if (error.code === 'ENOTFOUND') {
        statusCode = 400;
        errorMessage = "Domain not found. Please check the URL for typos.";
      }
      
      res.status(statusCode).json({ error: errorMessage });
    }
  });

  // API Route to fetch YouTube transcripts
  app.post("/api/fetch-youtube", async (req, res) => {
    let { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: "URL is required" });
    }
    
    try {
      const { YoutubeTranscript } = await import('youtube-transcript');
      const transcriptList = await YoutubeTranscript.fetchTranscript(url);
      const fullText = transcriptList.map(t => t.text).join(' ');
      res.json({ content: fullText });
    } catch (error: any) {
      // If transcript is disabled or not found, just return a graceful message instead of a 500
      const isExpectedError = error.message && (error.message.includes('Transcript is disabled') || error.message.includes('Could not find transcripts'));
      if (isExpectedError) {
        return res.json({ disabled: true, message: error.message });
      }
      
      console.warn("YouTube Fetch Error:", error.message);
      res.status(500).json({ error: error.message || "Failed to fetch YouTube transcript" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // In production, we would serve static files from dist
    // But for this environment, we mostly rely on the dev server structure
    // If we were to build, we'd serve static here.
    // For now, we assume dev mode or handle static serving if needed.
    app.use(express.static('dist'));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log("API routes are ready.");
  });
}

startServer();
