import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// Load environment variables from the root .env file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
app.use(cors());
app.use(express.json({ limit: "1mb" }));

const PORT = process.env.PORT || 5001;
const GROQ_API_KEY = process.env.GROQ_API_KEY || ""; // set in env to enable real AI
const GROQ_API_URL = process.env.GROQ_API_URL || "https://api.groq.com/openai/v1/chat/completions";

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    return null;
  }
}

function extractKeywordsSimple(text, max = 12) {
  if (!text) return [];
  // naive keyword extraction: look for tech-like tokens and capitalized words
  const techWords = [
    "React","Node","Express","JavaScript","TypeScript","Python","Django","Flask","AWS","GCP","Docker","Kubernetes","SQL","Postgres","MongoDB","GraphQL","REST","HTML","CSS","Sass","Tailwind","Redux","Llama","GPT","ML","TensorFlow","PyTorch"
  ];

  const found = new Map();
  const words = text.match(/[#@A-Za-z0-9+\-\.]{2,}/g) || [];
  for (const w of words) {
    const clean = w.replace(/[^A-Za-z0-9+\-\.]/g, "");
    if (!clean) continue;
    const cLower = clean.toLowerCase();
    // prefer known tech words
    for (const tech of techWords) {
      if (cLower === tech.toLowerCase() || cLower.includes(tech.toLowerCase())) {
        found.set(tech, (found.get(tech) || 0) + 1);
      }
    }
    // capitalized tokens (likely skills/products)
    if (/^[A-Z][A-Za-z0-9]{2,}$/.test(clean)) {
      found.set(clean, (found.get(clean) || 0) + 1);
    }
  }

  // fallback: take most frequent words that look like identifiers
  if (found.size === 0) {
    for (const w of words.slice(0, 120)) {
      const clean = w.toLowerCase();
      if (clean.length > 3 && !/^(the|and|for|with|that|this)$/.test(clean)) {
        found.set(clean, (found.get(clean) || 0) + 1);
      }
    }
  }

  return Array.from(found.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([k]) => k);
}

function rewriteBulletsSimple(resumeText, keywords = []) {
  if (!resumeText) return { experience: [], projects: [] };
  // split into lines and pick lines that look like bullets
  const lines = resumeText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const bullets = [];
  for (const l of lines) {
    if (/^[-*\u2022\d\.]/.test(l) || l.length < 140) bullets.push(l.replace(/^[-*\u2022\d\.\s]+/, ""));
    if (bullets.length >= 12) break;
  }
  // if none, split into sentences
  if (bullets.length === 0) {
    const sents = resumeText.split(/[\.\n]+/).map(s => s.trim()).filter(Boolean);
    bullets.push(...sents.slice(0, 8));
  }

  const experience = bullets.slice(0, 6).map((b, i) => ({
    title: `Role ${i + 1}`,
    sub: "",
    date: "",
    desc: augmentWithKeywords(b, keywords)
  }));

  const projects = bullets.slice(6, 10).map((b, i) => ({
    title: `Project ${i + 1}`,
    sub: "",
    date: "",
    desc: augmentWithKeywords(b, keywords)
  }));

  return { experience, projects };
}

function augmentWithKeywords(text, keywords) {
  if (!keywords || keywords.length === 0) return text;
  // ensure some keywords appear in the sentence: if not, append a short parenthetical
  const present = keywords.filter(k => new RegExp(`\\b${escapeRegExp(k)}\\b`, "i").test(text));
  if (present.length > 0) return text;
  const top = keywords.slice(0, 3).join(', ');
  return `${text} — focused on ${top}`;
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function computeMatchScore(keywords, resumeText) {
  if (!keywords || keywords.length === 0) return 0;
  const resume = (resumeText || "").toLowerCase();
  let hits = 0;
  for (const k of keywords) {
    if (resume.includes(k.toLowerCase())) hits++;
  }
  const ratio = hits / keywords.length;
  // scale to 0-100 and add small padding
  return Math.round(Math.min(100, Math.max(0, ratio * 100 + (hits > 0 ? 5 : 0))));
}

// /optimize endpoint
app.post('/optimize', async (req, res) => {
  try {
    const { resume_data, job_description } = req.body || {};
    if (typeof resume_data !== 'string' || typeof job_description !== 'string') {
      return res.status(400).json({ error: 'Invalid input: resume_data and job_description must be strings' });
    }

    // Build a prompt for the AI
    const prompt = `You are an expert recruiter.\n\nResume:\n${resume_data}\n\nJob Description:\n${job_description}\n\nTASK: Rewrite resume bullets to better match the job description, extract important keywords, and provide a match score (0-100). Return JSON only with the following exact keys: "experience" (array of objects with "title", "sub", "date", "desc"), "projects" (array of objects with "title", "sub", "date", "desc"), "keywords" (array of strings), "match_score" (number). Do not include any formatting like \`\`\`json. Return raw JSON.`;

    // If a GROQ API key is present, attempt a real AI call (best-effort). Otherwise use fallback.
    if (GROQ_API_KEY) {
      try {
        const body = {
          model: "llama3-8b-8192", // Using Llama-3-8b on Groq
          messages: [{ role: "user", content: prompt }],
          temperature: 0.2,
          response_format: { type: "json_object" }
        };

        const r = await fetch(GROQ_API_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${GROQ_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body),
          timeout: 30_000
        });

        if (!r.ok) {
           const e = await r.json().catch(() => ({}));
           console.error("Groq API error:", e);
           throw new Error(e.error?.message || `Groq API returned ${r.status}`);
        }

        const d = await r.json();
        
        // Extract text from OpenAI compatible response
        let text = null;
        if (d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) {
          text = d.choices[0].message.content;
        }

        if (text) {
          // strip code fences if any
          text = String(text).replace(/```json|```/g, '');
          const parsed = safeJsonParse(text);
          if (parsed && (parsed.experience || parsed.keywords || parsed.match_score !== undefined)) {
            return res.json(parsed);
          }
        }

        // if we reach here the AI output wasn't parseable — fall through to fallback
        console.warn('AI response not parseable, falling back to local heuristics');
      } catch (err) {
        console.error('AI call failed, falling back:', err && err.message ? err.message : err);
        // fallthrough to fallback
      }
    }

    // Fallback deterministic/fast logic
    const keywords = extractKeywordsSimple(job_description, 12);
    const { experience, projects } = rewriteBulletsSimple(resume_data, keywords);
    const match_score = computeMatchScore(keywords, resume_data);

    return res.json({ experience, projects, keywords, match_score });

  } catch (err) {
    console.error('Unexpected error in /optimize:', err);
    return res.status(500).json({ error: 'Internal server error', experience: [], projects: [], keywords: [], match_score: 0 });
  }
});

// /generate endpoint for Resume Builder
app.post('/generate', async (req, res) => {
  try {
    const { target_role, highlight_project, highlight_experience } = req.body || {};
    
    // Build a prompt for the AI
    const prompt = `You are an expert recruiter and resume writer.
I need a tailored resume for the role of: ${target_role || "Software Engineer Intern"}

Here is my best project:
${highlight_project || "(No specific project provided)"}

Here is my work experience:
${highlight_experience || "(No specific experience provided)"}

TASK: Generate a full resume structured specifically for this role. Return JSON only with the following exact keys: "summary" (string), "experience" (array of objects with "title", "sub", "date", "desc" where desc is a single string with bullets separated by \\n), "projects" (array of objects with "title", "sub", "date", "desc" where desc is a single string with bullets separated by \\n), "education" (array of objects with "title", "sub", "date", "desc"). Do not include any formatting like \`\`\`json. Return raw JSON.`;

    if (GROQ_API_KEY) {
      try {
        const body = {
          model: "llama3-8b-8192",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
          response_format: { type: "json_object" }
        };

        const r = await fetch(GROQ_API_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${GROQ_API_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body),
          timeout: 45000
        });

        if (!r.ok) {
           const e = await r.json().catch(() => ({}));
           console.error("Groq API error:", e);
           throw new Error(e.error?.message || `Groq API returned ${r.status}`);
        }

        const d = await r.json();
        
        let text = null;
        if (d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) {
          text = d.choices[0].message.content;
        }

        if (text) {
          text = String(text).replace(/```json|```/g, '');
          const parsed = safeJsonParse(text);
          if (parsed && (parsed.summary || parsed.experience || parsed.projects || parsed.education)) {
            return res.json(parsed);
          }
        }
        console.warn('AI response not parseable, falling back to local heuristics');
      } catch (err) {
        console.error('AI call failed, falling back:', err && err.message ? err.message : err);
      }
    }

    // Fallback if no AI or AI fails
    return res.json({
      summary: `Motivated and results-driven individual seeking a position as ${target_role || "Software Engineer Intern"} to utilize my skills and experience.`,
      experience: highlight_experience ? [{ title: "Relevant Experience", sub: "Tech Company", date: "2023 - Present", desc: `• ${highlight_experience}` }] : [],
      projects: highlight_project ? [{ title: "Highlighted Project", sub: "Personal Project", date: "2023", desc: `• ${highlight_project}` }] : [],
      education: [{ title: "B.S. Computer Science", sub: "University", date: "Expected 2025", desc: "Relevant coursework: Data Structures, Algorithms" }]
    });

  } catch (err) {
    console.error('Unexpected error in /generate:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, () => console.log(`🔥 Backend running on http://localhost:${PORT}`));