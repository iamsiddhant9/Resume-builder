<div align="center">
  <h1>🚀 ResumeOS</h1>
  <p><strong>AI-Powered Cybernetic Resume Optimization</strong></p>
</div>

<br />

ResumeOS is a high-performance Hackathon starter kit. It takes a user's existing resume bullets and a target job description, then uses **Groq's blazing-fast Llama 3 API** to instantly rewrite the resume bullets, extract critical keyword vectors, and calculate a match score.

The architecture features a completely decoupled Node/Express backend and an ultra-futuristic, glassmorphism-styled React front end.

> **Hackathon Ready:** Everything works out-of-the-box. We have included an offline heuristic fallback, so even if your API key fails or you lose internet, the demo will **never** crash.

## ✨ Features
- **Instant AI Rewrite:** Reconstructs experience bullets to directly address the Job Description requirements.
- **Match Scoring Engine:** Analyzes keyword density and calculates a `0-100` fit score.
- **Keyword Vectorization:** Extracts the most critical technologies embedded in the JD.
- **Cyberpunk UI:** Dark mode, neon gradients, glass panels, and seamless micro-animations.

---

## 💻 Tech Stack
- **Frontend:** React (Vite), Vanilla CSS (Custom Neumorphism/Glassmorphism design)
- **Backend:** Node.js, Express, node-fetch
- **AI Brain:** `llama3-8b-8192` powered by the [Groq API](https://groq.com/)

---

## ⚡ Quick Start

This repository is configured as a monorepo. You can start the **entire stack** with a single command!

### 1. Install Dependencies
```bash
# This will install root, frontend, and backend dependencies automatically.
npm install
```

### 2. Configure Environment (Optional but Recommended)
Copy the example environment variables and add your Groq API Key to enable the true AI capabilities:

```bash
cp .env.example .env
```

Open `.env` and configure:
```env
GROQ_API_KEY="gsk_your_real_api_key_here"
```
*(If you do not configure an API key, the app will automatically use a local mock mode for rapid demoing.)*

### 3. Spin Up the System
```bash
npm start
```
* **Frontend:** Loads locally at [http://localhost:5173](http://localhost:5173)
* **Backend:** Mounts the API at `http://localhost:5001/optimize`

---

## 🛠️ Project Structure
```text
/resume-os
├── /frontend          # React UI components and futuristic styling (App.jsx, App.css)
├── /backend           # Express server and AI orchestrator (server.js)
├── .env.example       # Example Environment configuration
└── package.json       # Monorepo controller for parallel startup
```

## 🤝 Contribution & License
Feel free to fork this project, change the UI styles, swap in OpenAI instead of Groq, or drop it directly into your hackathon pitch. No attribution required!