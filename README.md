# Free Lecture Recorder

A completely free web app to record university lectures, get live transcription, generate summaries, and create bilingual notes.

**No API keys. No accounts. No cost.**

## Features

- Live microphone recording with visualizer
- Real-time speech-to-text (browser Web Speech API)
- Editable transcript
- Automatic extractive summary (runs fully offline)
- Optional translation of the summary (free public LibreTranslate servers)
- Download audio + full text notes
- Local history of past lectures

## How to use

1. Download this folder.
2. Open `index.html` in **Chrome** or **Edge** (best support).
3. Allow microphone access when asked.
4. (Optional) Click ⚙️ and choose lecture language + translation language.
5. Tap the red button to start recording.
6. Speak / lecture – text appears live.
7. Tap again to stop.
8. Click **Generate Summary**.
9. View Summary or Bilingual tabs.
10. Download audio or text notes.

## Requirements

- Modern browser (Chrome / Edge recommended)
- Microphone
- Internet only needed for:
  - Initial page load
  - Optional translation (LibreTranslate)

Recording + transcription + summarization can work with limited connectivity after the page is loaded.

## Limitations (because it is free)

- Speech recognition quality depends on the browser and your accent/microphone.
- Best results in quiet environments and Chrome/Edge.
- Translation uses public free servers → sometimes slow or temporarily unavailable.
- Summarization is extractive (selects important sentences) – not as smart as ChatGPT, but fully offline and free.

## Files

- `index.html` – main page
- `styles.css` – design
- `app.js` – all logic
- `README.md` – this file

Just open `index.html`. No installation needed.
