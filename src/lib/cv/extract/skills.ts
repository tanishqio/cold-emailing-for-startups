import { appearsIn } from "@/lib/cv/extract/text";

// Skills are atomic keywords only ("Python", "Node.js", "RAG"), never sentences.
// Code only, no model: strip category prefixes, split lists, normalise names, keep what the CV says.

export const SKILL_GROUPS = ["Languages", "Frameworks", "Databases", "AI / ML", "Tools", "Other"] as const;
export type SkillGroup = (typeof SKILL_GROUPS)[number];

// Canonical name and group for well-known keywords. Keys are lowercase.
const KNOWN: Record<string, [string, SkillGroup]> = {};
function add(group: SkillGroup, names: string[]) {
  for (const name of names) KNOWN[name.toLowerCase()] = [name, group];
}
add("Languages", [
  "Python", "Java", "C", "C++", "C#", "Go", "Golang", "Rust", "JavaScript", "TypeScript", "Kotlin", "Swift", "Dart",
  "Ruby", "PHP", "Scala", "R", "MATLAB", "SQL", "HTML", "CSS", "Bash", "Shell", "Solidity", "Verilog", "SystemVerilog",
  "VHDL", "Assembly", "Lua", "Perl", "Haskell", "Elixir", "Julia",
]);
add("Frameworks", [
  "React", "React Native", "Next.js", "Node.js", "Express.js", "NestJS", "FastAPI", "Django", "Django REST Framework",
  "Flask", "Spring Boot", "Spring", "Angular", "Vue.js", "Svelte", "Laravel", "Rails", "Flutter", "Tailwind CSS",
  "Bootstrap", "Redux", ".NET", "ASP.NET", "Streamlit", "Gradio", "Bun", "Deno", "GraphQL", "REST APIs", "gRPC",
  "WebSocket", "Prisma", "Prisma ORM", "Hibernate", "jQuery", "Three.js", "Electron", "Zod", "Pydantic",
]);
add("Databases", [
  "PostgreSQL", "MySQL", "SQLite", "MongoDB", "Redis", "Cassandra", "DynamoDB", "Firebase", "Firestore", "Supabase",
  "Elasticsearch", "Neo4j", "Oracle", "MariaDB", "FAISS", "ChromaDB", "Pinecone", "Qdrant", "Weaviate", "pgvector",
  "Snowflake", "BigQuery", "Kafka", "Apache Kafka", "RabbitMQ", "SQS",
]);
add("AI / ML", [
  "PyTorch", "TensorFlow", "Keras", "Scikit-learn", "XGBoost", "LightGBM", "OpenCV", "Hugging Face", "Transformers",
  "LangChain", "LangGraph", "LlamaIndex", "RAG", "LLM", "LLMs", "LLM APIs", "NLP", "Computer Vision", "Deep Learning",
  "Machine Learning", "Pandas", "NumPy", "Matplotlib", "Seaborn", "SciPy", "Prompt Engineering", "Fine-Tuning",
  "Transfer Learning", "OpenAI API", "Gemini API", "Groq", "Whisper", "YOLO", "CNN", "RNN", "LSTM", "BERT", "GPT",
  "Random Forest", "Decision Tree", "Logistic Regression", "Linear Regression", "Grad-CAM", "EfficientNet",
  "Feature Engineering", "Embeddings", "Vector Search", "Agents", "MLflow", "Ollama",
]);
add("Tools", [
  "Git", "GitHub", "GitLab", "Docker", "Kubernetes", "AWS", "GCP", "Azure", "Linux", "Postman", "Jira", "Figma",
  "Vercel", "Netlify", "Render", "Heroku", "Jupyter", "Google Colab", "VS Code", "CI/CD", "GitHub Actions", "Jenkins",
  "Terraform", "Nginx", "Tableau", "Power BI", "Excel", "Arduino", "Raspberry Pi", "FPGA", "Vivado", "Cursor",
  "Cloudflare", "Vite", "Webpack", "npm", "Notion", "Slack",
]);

// Short or loose spellings -> canonical name.
const ALIASES: Record<string, string> = {
  node: "Node.js", nodejs: "Node.js", "node js": "Node.js",
  postgres: "PostgreSQL", postgresql: "PostgreSQL", psql: "PostgreSQL",
  js: "JavaScript", javascript: "JavaScript", es6: "JavaScript",
  ts: "TypeScript",
  reactjs: "React", "react.js": "React", "react js": "React",
  nextjs: "Next.js", next: "Next.js", "next js": "Next.js",
  express: "Express.js", expressjs: "Express.js",
  nestjs: "NestJS", nest: "NestJS",
  vue: "Vue.js", vuejs: "Vue.js",
  mongo: "MongoDB", mongodb: "MongoDB",
  sklearn: "Scikit-learn", "scikit learn": "Scikit-learn", "scikit-learn": "Scikit-learn",
  "hugging face": "Hugging Face", huggingface: "Hugging Face",
  golang: "Go",
  k8s: "Kubernetes",
  "google cloud": "GCP", "google cloud platform": "GCP",
  "amazon web services": "AWS",
  "rest api": "REST APIs", "rest apis": "REST APIs", "restful apis": "REST APIs", "restful api": "REST APIs", rest: "REST APIs",
  "llm api": "LLM APIs",
  vhdl: "VHDL", vhd: "VHDL",
  "github actions": "GitHub Actions",
  "vs code": "VS Code", vscode: "VS Code",
  "ml": "Machine Learning", "dl": "Deep Learning",
  "fine tuning": "Fine-Tuning", "fine-tuning": "Fine-Tuning",
  "prisma orm": "Prisma",
  "apache kafka": "Kafka",
  "power bi": "Power BI",
  "c/c++": "C++",
};

// Slash terms that are one skill, not two.
const KEEP_SLASH = ["ci/cd", "a/b testing", "tcp/ip", "ui/ux", "i/o", "pl/sql", "websocket/stomp"];

export function canonicalSkill(raw: string): string {
  const key = raw.toLowerCase().trim();
  const alias = ALIASES[key];
  if (alias) return alias;
  return KNOWN[key]?.[0] ?? raw.trim();
}

const GROUP_HINTS: [RegExp, SkillGroup][] = [
  [/\b(ml|ai|llm|llms|model|models|learning|neural|nlp|vision|rag|prompt|embedding|transformer|genai|gpt|agent|agents|fine-?tuning|classification|regression)\b/i, "AI / ML"],
  [/\b(sql|db|database|databases|mongo|redis|postgres|vector|queue|queues)\b/i, "Databases"],
  [/\b(api|apis|framework|backend|frontend|microservices?)\b/i, "Frameworks"],
];

export function skillGroup(skill: string): SkillGroup {
  const known = KNOWN[skill.toLowerCase()] ?? KNOWN[canonicalSkill(skill).toLowerCase()];
  if (known) return known[1];
  for (const [pattern, group] of GROUP_HINTS) if (pattern.test(skill)) return group;
  return "Other";
}

export function groupSkills(skills: string[]): { group: SkillGroup; skills: string[] }[] {
  return SKILL_GROUPS.map((group) => ({ group, skills: skills.filter((s) => skillGroup(s) === group) })).filter(
    (g) => g.skills.length > 0,
  );
}

function splitList(line: string): string[] {
  let text = line
    .replace(/^[\u2022\u25CF\u25AA\u25E6\u00B7*\-\u2013]\s*/, "")
    .replace(/\[[^\]]*\]/g, " ")
    // Dates from a right-hand column ("MongoDB 2025", "Sep 2026") are not part of a skill.
    .replace(/\b((jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?(19|20)\d{2}\b(\s*[\u2013-]\s*((19|20)\d{2}|present))?/gi, " ");
  // "Languages: Python, SQL" -> "Python, SQL". Only a short prefix counts as a category.
  const colon = text.indexOf(":");
  if (colon > 0 && colon <= 40) text = text.slice(colon + 1);
  for (const term of KEEP_SLASH) text = text.replace(new RegExp(term.replace(/[/]/g, "\\/"), "gi"), (m) => m.replace("/", "\u2215"));
  return text
    .split(/[,;|/()\u2022]+|\s+\u2013\s+|\s+-\s+/)
    .map((part) => part.replace(/\u2215/g, "/").replace(/^(and|&)\s+/i, "").replace(/[.:]+$/, "").trim())
    .filter(Boolean);
}

function isKeyword(term: string): boolean {
  const count = term.split(/\s+/).filter((w) => w !== "&").length;
  if (count === 0 || count > 3 || term.length > 40) return false;
  if (/^(etc|and more|others?|basics?|github|linkedin|leetcode|demo|live|website|link)$/i.test(term)) return false;
  // Sentences have verbs and lowercase filler; keywords are mostly capitalised or known.
  if (/\b(using|with|for|built|developed|worked|including)\b/i.test(term)) return false;
  return /[A-Za-z]/.test(term);
}

// English words that are also tech names: only counted when listed as skills, not when they show up in a bullet.
const AMBIGUOUS = new Set([
  "go", "rust", "swift", "spring", "render", "agents", "shell", "excel", "notion", "slack", "assembly", "bun", "dart",
  "rails", "electron", "embeddings", "transformers", "llm", "llms", "gpt", "cursor", "streamlit", "zod", "deno", "groq",
]);

// Known keywords written anywhere in the text (bullets, project lines).
function knownKeywordsIn(text: string): string[] {
  const found: string[] = [];
  for (const [key, [name]] of Object.entries(KNOWN)) {
    if (key.length < 2 || AMBIGUOUS.has(key)) continue; // "C" and "R" only count when listed as skills
    const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`(?<![a-z0-9.+#-])${escaped}(?![a-z0-9+#-])`, "i").test(text)) found.push(name);
  }
  return found;
}

// skillLines: the Skills section. techLines: project stack lines ("Python, FastAPI, FAISS").
// mentionText: experience and project bullets, scanned for well-known keywords.
export function extractSkills(skillLines: string[], techLines: string[], mentionText: string, cvText: string): string[] {
  const listed = [...skillLines, ...techLines].flatMap(splitList).filter(isKeyword);
  const candidates = [...listed, ...knownKeywordsIn(mentionText)];

  const seen = new Set<string>();
  const skills: string[] = [];
  for (const raw of candidates) {
    // Only keep a keyword whose written form is in the CV.
    if (!appearsIn(raw, cvText)) continue;
    const name = canonicalSkill(raw);
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    skills.push(name);
  }
  return skills;
}
