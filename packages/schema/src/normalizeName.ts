function normalizeText(value: string): string {
    return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

const skillAliases: Record<string, string> = {
  // Programming languages
  "c": "c",
  "c++": "cpp",
  cpp: "cpp",
  "c#": "csharp",
  csharp: "csharp",
  java: "java",
  js: "javascript",
  javascript: "javascript",
  ts: "typescript",
  typescript: "typescript",
  py: "python",
  python: "python",
  rb: "ruby",
  ruby: "ruby",
  golang: "go",
  go: "go",
  rust: "rust",
  php: "php",
  swift: "swift",
  kotlin: "kotlin",
  kt: "kotlin",
  dart: "dart",
  scala: "scala",
  perl: "perl",
  lua: "lua",
  r: "r",
  sql: "sql",
  bash: "bash",
  shell: "shell",
  powershell: "powershell",
  objectivec: "objective-c",
  "objective-c": "objective-c",

  // Frontend frameworks and libraries
  react: "react",
  "react.js": "react",
  reactjs: "react",
  next: "nextjs",
  "next.js": "nextjs",
  nextjs: "nextjs",
  angular: "angular",
  angularjs: "angularjs",
  vue: "vue",
  "vue.js": "vue",
  vuejs: "vue",
  nuxt: "nuxt",
  "nuxt.js": "nuxt",
  nuxtjs: "nuxt",
  svelte: "svelte",
  sveltekit: "sveltekit",
  jquery: "jquery",
  "ember.js": "ember",
  ember: "ember",
  backbone: "backbone",
  "backbone.js": "backbone",
  gatsby: "gatsby",
  "gatsby.js": "gatsby",
  remix: "remix",
  astro: "astro",
  "solid.js": "solidjs",
  solidjs: "solidjs",
  preact: "preact",
  htmx: "htmx",

  // CSS and UI
  css: "css",
  css3: "css",
  scss: "sass",
  sass: "sass",
  less: "less",
  html: "html",
  html5: "html",
  tailwind: "tailwindcss",
  tailwindcss: "tailwindcss",
  bootstrap: "bootstrap",
  "material ui": "mui",
  mui: "mui",
  "chakra ui": "chakra-ui",
  "chakra-ui": "chakra-ui",
  "ant design": "ant-design",
  "ant-design": "ant-design",
  "shadcn/ui": "shadcn-ui",
  "shadcn ui": "shadcn-ui",
  "styled-components": "styled-components",
  "styled components": "styled-components",
  "emotion.js": "emotion",
  emotion: "emotion",

  // Node.js and backend frameworks
  node: "nodejs",
  "node.js": "nodejs",
  nodejs: "nodejs",
  express: "express",
  "express.js": "express",
  expressjs: "express",
  nest: "nestjs",
  "nest.js": "nestjs",
  nestjs: "nestjs",
  fastify: "fastify",
  koa: "koa",
  hapi: "hapi",
  "hapi.js": "hapi",
  bun: "bun",
  deno: "deno",
  hono: "hono",
  adonis: "adonisjs",
  adonisjs: "adonisjs",

  // Python frameworks
  django: "django",
  flask: "flask",
  fastapi: "fastapi",
  "fast api": "fastapi",
  "django rest framework": "django-rest-framework",
  drf: "django-rest-framework",
  starlette: "starlette",
  tornado: "tornado",
  pyramid: "pyramid",
  streamlit: "streamlit",
  gradio: "gradio",

  // Java and .NET frameworks
  spring: "spring",
  "spring boot": "spring-boot",
  springboot: "spring-boot",
  hibernate: "hibernate",
  quarkus: "quarkus",
  micronaut: "micronaut",
  dotnet: ".net",
  ".net": ".net",
  "asp.net": "aspnet",
  aspnet: "aspnet",
  "asp.net core": "aspnet-core",
  "aspnet core": "aspnet-core",
  entityframework: "entity-framework",
  "entity framework": "entity-framework",

  // Databases and query technologies
  postgres: "postgresql",
  postgresql: "postgresql",
  "postgre sql": "postgresql",
  mysql: "mysql",
  mariadb: "mariadb",
  sqlite: "sqlite",
  "microsoft sql server": "sql-server",
  "sql server": "sql-server",
  mssql: "sql-server",
  mongodb: "mongodb",
  mongo: "mongodb",
  redis: "redis",
  elasticsearch: "elasticsearch",
  "elastic search": "elasticsearch",
  opensearch: "opensearch",
  dynamodb: "dynamodb",
  cassandra: "cassandra",
  couchdb: "couchdb",
  neo4j: "neo4j",
  firebase: "firebase",
  firestore: "firestore",
  supabase: "supabase",
  cockroachdb: "cockroachdb",
  clickhouse: "clickhouse",
  snowflake: "snowflake",
  bigquery: "bigquery",
  "big query": "bigquery",
  redshift: "redshift",

  // ORMs and database tools
  prisma: "prisma",
  "prisma orm": "prisma",
  sequelize: "sequelize",
  typeorm: "typeorm",
  "typeorm.io": "typeorm",
  "drizzle orm": "drizzle-orm",
  "drizzle-orm": "drizzle-orm",
  knex: "knex",
  objection: "objectionjs",
  objectionjs: "objectionjs",
  mongoose: "mongoose",
  sqlalchemy: "sqlalchemy",
  "sql alchemy": "sqlalchemy",
  "entity framework core": "entity-framework-core",
  efcore: "entity-framework-core",
  ef: "entity-framework",

  // API and communication
  rest: "rest-api",
  "rest api": "rest-api",
  "restful api": "rest-api",
  graphql: "graphql",
  "graph ql": "graphql",
  grpc: "grpc",
  trpc: "trpc",
  "t.rpc": "trpc",
  websocket: "websocket",
  websockets: "websocket",
  "web sockets": "websocket",
  swagger: "swagger",
  openapi: "openapi",
  "open api": "openapi",
  postman: "postman",
  insomnia: "insomnia",

  // Testing
  jest: "jest",
  vitest: "vitest",
  mocha: "mocha",
  chai: "chai",
  jasmine: "jasmine",
  playwright: "playwright",
  "playwright.js": "playwright",
  cypress: "cypress",
  selenium: "selenium",
  webdriver: "selenium",
  "webdriver.io": "webdriverio",
  webdriverio: "webdriverio",
  puppeteer: "puppeteer",
  testinglibrary: "testing-library",
  "testing library": "testing-library",
  "react testing library": "react-testing-library",
  rtl: "react-testing-library",
  pytest: "pytest",
  unittest: "unittest",
  junit: "junit",
  nunit: "nunit",
  xunit: "xunit",
  supertest: "supertest",

  // Build tools and package managers
  webpack: "webpack",
  vite: "vite",
  esbuild: "esbuild",
  rollup: "rollup",
  parcel: "parcel",
  turbopack: "turbopack",
  turbo: "turborepo",
  turborepo: "turborepo",
  npm: "npm",
  npx: "npm",
  yarn: "yarn",
  pnpm: "pnpm",
  bunjs: "bun",
  pip: "pip",
  poetry: "poetry",
  uv: "uv",
  maven: "maven",
  mvn: "maven",
  gradle: "gradle",

  // DevOps and infrastructure
  docker: "docker",
  k8s: "kubernetes",
  kube: "kubernetes",
  kubernetes: "kubernetes",
  helm: "helm",
  terraform: "terraform",
  tf: "terraform",
  ansible: "ansible",
  jenkins: "jenkins",
  githubactions: "github-actions",
  "github actions": "github-actions",
  "github-actions": "github-actions",
  gitlabci: "gitlab-ci",
  "gitlab ci": "gitlab-ci",
  "gitlab-ci": "gitlab-ci",
  circleci: "circleci",
  "circle ci": "circleci",
  prometheus: "prometheus",
  grafana: "grafana",
  datadog: "datadog",
  splunk: "splunk",
  nginx: "nginx",
  apache: "apache",
  linux: "linux",
  ubuntu: "ubuntu",
  debian: "debian",
  centos: "centos",
  redhat: "redhat",
  rhel: "redhat",

  // Cloud platforms
  aws: "aws",
  "amazon web services": "aws",
  azure: "azure",
  "microsoft azure": "azure",
  gcp: "gcp",
  "google cloud": "gcp",
  "google cloud platform": "gcp",
  vercel: "vercel",
  netlify: "netlify",
  heroku: "heroku",
  cloudflare: "cloudflare",
  digitalocean: "digitalocean",
  "digital ocean": "digitalocean",
  flyio: "fly.io",
  "fly.io": "fly.io",
  render: "render",
  railway: "railway",

  // Version control and collaboration
  git: "git",
  github: "github",
  "git hub": "github",
  gitlab: "gitlab",
  bitbucket: "bitbucket",
  svn: "subversion",
  subversion: "subversion",
  mercurial: "mercurial",

  // Data science and machine learning
  numpy: "numpy",
  pandas: "pandas",
  matplotlib: "matplotlib",
  seaborn: "seaborn",
  scipy: "scipy",
  "scikit-learn": "scikit-learn",
  sklearn: "scikit-learn",
  tensorflow: "tensorflow",
  tfjs: "tensorflow.js",
  "tensorflow.js": "tensorflow.js",
  pytorch: "pytorch",
  "py torch": "pytorch",
  torch: "pytorch",
  keras: "keras",
  jax: "jax",
  opencv: "opencv",
  "open cv": "opencv",
  huggingface: "hugging-face",
  "hugging face": "hugging-face",
  "hugging-face": "hugging-face",
  langchain: "langchain",
  llamaindex: "llamaindex",
  "llama index": "llamaindex",
  openai: "openai",
  "openai api": "openai",
  "generative ai": "generative-ai",
  genai: "generative-ai",
  llm: "large-language-models",
  llms: "large-language-models",
  "large language models": "large-language-models",

  // Mobile development
  android: "android",
  ios: "ios",
  flutter: "flutter",
  "react native": "react-native",
  reactnative: "react-native",
  "expo": "expo",
  "swiftui": "swiftui",
  "jetpack compose": "jetpack-compose",
  jetpackcompose: "jetpack-compose",
  ionic: "ionic",
  capacitor: "capacitor",
  xamarin: "xamarin",
  maui: ".net-maui",
  ".net maui": ".net-maui",

  // Tools and development environments
  vscode: "visual-studio-code",
  "vs code": "visual-studio-code",
  "visual studio code": "visual-studio-code",
  visualstudio: "visual-studio",
  "visual studio": "visual-studio",
  intellij: "intellij-idea",
  "intellij idea": "intellij-idea",
  pycharm: "pycharm",
  webstorm: "webstorm",
  eclipse: "eclipse",
  vim: "vim",
  neovim: "neovim",
  nvim: "neovim",
  emacs: "emacs",
  jira: "jira",
  confluence: "confluence",
  figma: "figma",
  storybook: "storybook",
  chromedevtools: "chrome-devtools",
  "chrome devtools": "chrome-devtools",

  // Architecture and concepts
  oop: "object-oriented-programming",
  "object oriented programming": "object-oriented-programming",
  solid: "solid-principles",
  "solid principles": "solid-principles",
  dsa: "data-structures-and-algorithms",
  "data structures and algorithms": "data-structures-and-algorithms",
  microservices: "microservices",
  "micro services": "microservices",
  serverless: "serverless",
  "event driven architecture": "event-driven-architecture",
  "event-driven architecture": "event-driven-architecture",
  ci: "continuous-integration",
  cd: "continuous-delivery",
  cicd: "ci-cd",
  "ci/cd": "ci-cd",
  "continuous integration": "continuous-integration",
  "continuous delivery": "continuous-delivery",
  "continuous deployment": "continuous-deployment",
};

/**
 * Normalizes a skill name by trimming, lowercasing, collapsing whitespace,
 * and mapping known aliases to a canonical slug.
 */
export function normalizeSkillName(name: string): string {
  const normalized = normalizeText(name);

  return skillAliases[normalized] ?? normalized;
}

const jobTitleAliases: Record<string, string> = {
  sde: "Software Development Engineer",
  "software dev engineer": "Software Development Engineer",
  "software dev": "Software Developer",
  "software developer": "Software Developer",
  "software development engineer": "Software Development Engineer",
  "software development eng": "Software Development Engineer",

  se: "Software Engineer",
  swe: "Software Engineer",
  "sw engineer": "Software Engineer",
  "s/w engineer": "Software Engineer",
  "s/w developer": "Software Developer",
  "software eng": "Software Engineer",
  "software engineer": "Software Engineer",

  fsd: "Full Stack Developer",
  "fs dev": "Full Stack Developer",
  "fs developer": "Full Stack Developer",
  "fs engineer": "Full Stack Engineer",
  "full stack dev": "Full Stack Developer",
  "full stack developer": "Full Stack Developer",
  "full stack eng": "Full Stack Engineer",
  "full stack engineer": "Full Stack Engineer",
  "fullstack dev": "Full Stack Developer",
  "fullstack developer": "Full Stack Developer",
  "fullstack engineer": "Full Stack Engineer",
  "fullstack software engineer": "Full Stack Software Engineer",
  "full stack software engineer": "Full Stack Software Engineer",

  fe: "Frontend Engineer",
  "fe dev": "Frontend Developer",
  "fe developer": "Frontend Developer",
  "fe eng": "Frontend Engineer",
  "fe engineer": "Frontend Engineer",
  "front end dev": "Frontend Developer",
  "front end developer": "Frontend Developer",
  "front end eng": "Frontend Engineer",
  "front end engineer": "Frontend Engineer",
  "frontend dev": "Frontend Developer",
  "frontend developer": "Frontend Developer",
  "frontend eng": "Frontend Engineer",
  "frontend engineer": "Frontend Engineer",

  be: "Backend Engineer",
  "be dev": "Backend Developer",
  "be developer": "Backend Developer",
  "be eng": "Backend Engineer",
  "be engineer": "Backend Engineer",
  "back end dev": "Backend Developer",
  "back end developer": "Backend Developer",
  "back end eng": "Backend Engineer",
  "back end engineer": "Backend Engineer",
  "backend dev": "Backend Developer",
  "backend developer": "Backend Developer",
  "backend eng": "Backend Engineer",
  "backend engineer": "Backend Engineer",

  mle: "Machine Learning Engineer",
  "ml eng": "Machine Learning Engineer",
  "ml engineer": "Machine Learning Engineer",
  "machine learning eng": "Machine Learning Engineer",
  "machine learning engineer": "Machine Learning Engineer",
  "dl engineer": "Deep Learning Engineer",
  "deep learning engineer": "Deep Learning Engineer",
  "ai eng": "AI Engineer",
  "ai engineer": "AI Engineer",
  "ai/ml engineer": "AI/ML Engineer",
  "genai engineer": "Generative AI Engineer",
  "gen ai engineer": "Generative AI Engineer",
  "generative ai engineer": "Generative AI Engineer",
  "llm engineer": "LLM Engineer",
  "nlp engineer": "NLP Engineer",

  de: "Data Engineer",
  "data eng": "Data Engineer",
  "data engineer": "Data Engineer",
  ds: "Data Scientist",
  "data scientist": "Data Scientist",
  da: "Data Analyst",
  "data analyst": "Data Analyst",
  ba: "Business Analyst",
  "business analyst": "Business Analyst",

  "devops eng": "DevOps Engineer",
  "devops engineer": "DevOps Engineer",
  devops: "DevOps Engineer",
  sre: "Site Reliability Engineer",
  "site reliability engineer": "Site Reliability Engineer",
  "cloud eng": "Cloud Engineer",
  "cloud engineer": "Cloud Engineer",
  "platform eng": "Platform Engineer",
  "platform engineer": "Platform Engineer",
  "infra engineer": "Infrastructure Engineer",
  "infrastructure engineer": "Infrastructure Engineer",
  sysadmin: "Systems Administrator",
  "sys admin": "Systems Administrator",
  "systems administrator": "Systems Administrator",
  "system administrator": "Systems Administrator",
  dba: "Database Administrator",
  "database administrator": "Database Administrator",

  qa: "Quality Assurance Engineer",
  "qa eng": "Quality Assurance Engineer",
  "qa engineer": "Quality Assurance Engineer",
  "qa analyst": "Quality Assurance Analyst",
  "quality assurance engineer": "Quality Assurance Engineer",
  "test engineer": "Test Engineer",
  sdet: "Software Development Engineer in Test",
  "software development engineer in test": "Software Development Engineer in Test",

  seceng: "Security Engineer",
  "sec eng": "Security Engineer",
  "security engineer": "Security Engineer",
  "appsec engineer": "Application Security Engineer",
  "infosec engineer": "Information Security Engineer",
  "cybersecurity engineer": "Cybersecurity Engineer",

  "mobile dev": "Mobile Developer",
  "mobile developer": "Mobile Developer",
  "mobile engineer": "Mobile Engineer",
  "android dev": "Android Developer",
  "android developer": "Android Developer",
  "ios dev": "iOS Developer",
  "ios developer": "iOS Developer",
  "react native dev": "React Native Developer",
  "react native developer": "React Native Developer",
  "flutter dev": "Flutter Developer",
  "flutter developer": "Flutter Developer",

  "ui/ux": "UI/UX Designer",
  "ux/ui": "UI/UX Designer",
  "ui ux designer": "UI/UX Designer",
  "ui/ux designer": "UI/UX Designer",
  "ux designer": "UX Designer",
  "ui designer": "UI Designer",
  "product designer": "Product Designer",

  pm: "Product Manager",
  "product manager": "Product Manager",
  apm: "Associate Product Manager",
  "associate product manager": "Associate Product Manager",
  tpm: "Technical Program Manager",
  "technical program manager": "Technical Program Manager",
  po: "Product Owner",
  "product owner": "Product Owner",
  em: "Engineering Manager",
  "eng manager": "Engineering Manager",
  "engineering manager": "Engineering Manager",
  tl: "Tech Lead",
  "tech lead": "Tech Lead",
  "technical lead": "Tech Lead",
  sa: "Solutions Architect",
  "solution architect": "Solutions Architect",
  "solutions architect": "Solutions Architect",
  "vp eng": "VP of Engineering",
  "vp of engineering": "VP of Engineering",
  cto: "Chief Technology Officer",
  "chief technology officer": "Chief Technology Officer",
  ceo: "Chief Executive Officer",
  cfo: "Chief Financial Officer",

  "web dev": "Web Developer",
  "web developer": "Web Developer",
  "ui dev": "UI Developer",
  "ui developer": "UI Developer",
  "api developer": "API Developer",
  "embedded engineer": "Embedded Engineer",
  "firmware engineer": "Firmware Engineer",
  "systems engineer": "Systems Engineer",
  "network engineer": "Network Engineer",
  "support engineer": "Support Engineer",
  "technical support engineer": "Technical Support Engineer",
  "research engineer": "Research Engineer",
  "research scientist": "Research Scientist",
  "applied scientist": "Applied Scientist",
};

const seniorityPrefixAliases: Record<string, string> = {
  sr: "Senior",
  senior: "Senior",
  jr: "Junior",
  junior: "Junior",
  lead: "Lead",
  principal: "Principal",
  staff: "Staff",
  associate: "Associate",
  assoc: "Associate",
  entry: "Entry Level",
  "entry level": "Entry Level",
  mid: "Mid Level",
  "mid level": "Mid Level",
  intern: "Intern",
  trainee: "Trainee",
  chief: "Chief",
  head: "Head",
  founding: "Founding",
  graduate: "Graduate",
  grad: "Graduate",
};

const levelSuffixAliases: Record<string, string> = {
  "1": "I",
  "2": "II",
  "3": "III",
  "4": "IV",
  "5": "V",
  i: "I",
  ii: "II",
  iii: "III",
  iv: "IV",
  v: "V",
  l1: "I",
  l2: "II",
  l3: "III",
  l4: "IV",
  l5: "V",
  intern: "Intern",
  internship: "Intern",
  trainee: "Trainee",
  lead: "Lead",
};

const preservedTokenCasing: Record<string, string> = {
  ai: "AI",
  ml: "ML",
  "ai/ml": "AI/ML",
  "ui/ux": "UI/UX",
  "ux/ui": "UI/UX",
  ui: "UI",
  ux: "UX",
  qa: "QA",
  sre: "SRE",
  dba: "DBA",
  api: "API",
  sdk: "SDK",
  sql: "SQL",
  aws: "AWS",
  gcp: "GCP",
  nlp: "NLP",
  llm: "LLM",
  rag: "RAG",
  mcp: "MCP",
  ios: "iOS",
  php: "PHP",
  erp: "ERP",
  crm: "CRM",
  bi: "BI",
  devops: "DevOps",
  devsecops: "DevSecOps",
  mlops: "MLOps",
  genai: "GenAI",
  vp: "VP",
  cto: "CTO",
  ceo: "CEO",
  cfo: "CFO",
  coo: "COO",
  i: "I",
  ii: "II",
  iii: "III",
  iv: "IV",
  v: "V",
  of: "of",
  and: "and",
  in: "in",
  for: "for",
  to: "to",
};

function sanitizeTitleForLookup(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[|•·,]+/g, " ")
    .replace(/\./g, "")
    .replace(/[-–—_]+/g, " ")
    .replace(/\s+/g, " ");
}

function toTitleCase(value: string, capitalizeLeadingMinorWord = true): string {
  const words = value.trim().split(/\s+/);
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (preservedTokenCasing[lower]) {
        if (capitalizeLeadingMinorWord && index === 0 && ["of", "and", "in", "for", "to"].includes(lower)) {
          return lower.charAt(0).toUpperCase() + lower.slice(1);
        }
        return preservedTokenCasing[lower];
      }
      if (word.includes("/")) {
        return word
          .split("/")
          .map((part) => {
            const partLower = part.toLowerCase();
            return preservedTokenCasing[partLower]
              ?? (part.charAt(0).toUpperCase() + part.slice(1).toLowerCase());
          })
          .join("/");
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ");
}

function lookupJobTitleCore(cleaned: string): string | null {
  return jobTitleAliases[cleaned] ?? null;
}

export function normalizeJobTitle(title: string): string {
  const trimmed = title.trim().replace(/\s+/g, " ");
  if (!trimmed) return "";

  const cleaned = sanitizeTitleForLookup(trimmed);
  if (!cleaned) return "";

  const directMatch = lookupJobTitleCore(cleaned);
  if (directMatch) return directMatch;

  const tokens = cleaned.split(" ");
  const prefixes: string[] = [];
  const suffixes: string[] = [];

  if (tokens.length >= 3 && tokens[0] === "entry" && tokens[1] === "level") {
    prefixes.push("Entry Level");
    tokens.splice(0, 2);
  } else if (tokens.length >= 3 && tokens[0] === "mid" && tokens[1] === "level") {
    prefixes.push("Mid Level");
    tokens.splice(0, 2);
  }

  while (tokens.length > 1) {
    const first = tokens[0]!;
    const mappedPrefix = seniorityPrefixAliases[first];
    if (!mappedPrefix) break;
    prefixes.push(mappedPrefix);
    tokens.shift();

    const remainingMatch = lookupJobTitleCore(tokens.join(" "));
    if (remainingMatch) {
      return [...prefixes, remainingMatch].join(" ");
    }
  }

  while (tokens.length > 1) {
    const last = tokens[tokens.length - 1]!;
    const mappedSuffix = levelSuffixAliases[last];
    if (!mappedSuffix) break;
    suffixes.unshift(mappedSuffix);
    tokens.pop();

    const remainingMatch = lookupJobTitleCore(tokens.join(" "));
    if (remainingMatch) {
      return [...prefixes, remainingMatch, ...suffixes].join(" ");
    }
  }

  const coreCleaned = tokens.join(" ");
  const core = lookupJobTitleCore(coreCleaned) ?? toTitleCase(coreCleaned, prefixes.length === 0);
  return [...prefixes, core, ...suffixes].join(" ");
}
