# SpecPress Studio — Netlify Deployment Guide

This project is fully pre-configured for **Netlify** (`netlify.toml`, `.npmrc`, `.nvmrc`, `public/_redirects`, and `netlify/functions/`) using **Node.js 22** and **npm**.

> **Important Note About Netlify Drag & Drop (Manual File Upload):**
> - **Do NOT drag a `.zip` file** or the raw source folder directly into Netlify's Drag & Drop box (Netlify Drop does not run `npm run build` or deploy `netlify/functions/`).
> - For **100% automatic URL scraping, Gemini AI rewriting, live Google PageSpeed score checking, and password protection**, use **Option A (GitHub -> Netlify)** or **Option B (Netlify CLI)**.
> - If you run `npm run build` locally and drag ONLY the generated `dist/` folder to Netlify Drop, the Studio UI, Live Preview, Blogger HTML Generator, SEO Publish Kit, Colorful Disclaimer, and Paste-HTML copyright-safe importer all work cleanly in static mode!

---

## Option A: Deploy via GitHub -> Netlify (Recommended & Automatic)
1. Download the project from AI Studio and **unzip** it (or push directly to GitHub).
2. Push the project files to a **Private** GitHub repository (do not include `node_modules/` or `.env`).
3. Log in to [https://app.netlify.com](https://app.netlify.com) -> **Add new site -> Import an existing project -> GitHub**.
4. Select your repository. `netlify.toml` automatically configures:
   - Build command: `npm run build`
   - Publish directory: `dist`
   - Functions directory: `netlify/functions` (bundled with `esbuild`)
   - Node.js version: `22`
5. Go to **Site configuration -> Environment variables** and add:
   - `GEMINI_API_KEY` = Your Gemini API key from [https://aistudio.google.com/apikey](https://aistudio.google.com/apikey)
   - `PAGESPEED_API_KEY` = Your Google PageSpeed Insights API key (for the Live SEO & Performance Score Checker)
   - `APP_ACCESS_CODE` = (Optional) Your private studio password
6. Click **Deploys -> Trigger deploy -> Deploy site**.

---

## Option B: Direct Upload from Your Computer Without GitHub (Netlify CLI)
1. Unzip the project folder on your computer (Node.js 20.19+ or 22 installed).
2. Open a terminal inside the unzipped folder and run:
   ```bash
   npm install
   npx netlify-cli login
   npx netlify-cli init
   npx netlify-cli env:set GEMINI_API_KEY "YOUR_GEMINI_API_KEY"
   npx netlify-cli env:set PAGESPEED_API_KEY "YOUR_PAGESPEED_API_KEY"
   npx netlify-cli deploy --build --prod
   ```
3. Netlify builds `dist/`, packages `netlify/functions/`, and publishes your live `.netlify.app` URL immediately.

---

## বাংলায় সহজ নির্দেশিকা (নেটলিফাইয়ে ১ ক্লিকে আপলোডের নিয়ম)
- **সরাসরি সোর্স ফোল্ডার বা `.zip` ফাইল Drag & Drop করবেন না**: Netlify-এর Drag & Drop শুধু তৈরি করা `dist/` ফোল্ডার নেয়—র-কোড বিল্ড করে না এবং `netlify/functions/` চালায় না।
- **সবচেয়ে সহজ ও পূর্ণাঙ্গ উপায় (GitHub -> Netlify)**:
  1. প্রজেক্টটি আনজিপ করে আপনার একটি **Private GitHub Repository**-তে আপলোড করুন।
  2. Netlify-তে **Add new site -> Import an existing project -> GitHub** সিলেক্ট করুন। সব বিল্ড সেটিংস (`npm run build`, `dist`, `netlify/functions`, Node 22) `netlify.toml` থেকে অটোমেটিক নিয়ে নেবে।
  3. **Site configuration -> Environment variables**-এ গিয়ে `GEMINI_API_KEY`, `PAGESPEED_API_KEY` (এবং চাইলে `APP_ACCESS_CODE`) বসিয়ে **Deploy site** চাপুন।
- **GitHub ছাড়া পিসি থেকে সরাসরি আপলোড**: আনজিপ করা ফোল্ডারে টার্মিনাল খুলে Option B-এর কমান্ডগুলো (`npm install` ও `npx netlify-cli deploy --build --prod`) চালালেই সাইট ও সব API ফাংশন একসাথে লাইভ হয়ে যাবে।
