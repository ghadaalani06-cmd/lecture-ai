# LectureNotes
Record lectures, transcribe live (English/Arabic), summarize and translate with OpenAI.

## Deploy
1. Push this folder to a GitHub repo.
2. On vercel.com: Add New > Project > import the repo > Deploy.
3. Project Settings > Environment Variables: add `OPENAI_API_KEY` (from platform.openai.com), then redeploy.
   Optional: `OPENAI_MODEL` (defaults to gpt-4o-mini).

Use Chrome or Edge for live transcription (needs HTTPS, which Vercel provides).
