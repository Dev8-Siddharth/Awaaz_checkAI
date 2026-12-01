# AwaazCheck — Voice-First AI Safety Companion for India

AwaazCheck helps people across India verify suspicious phone calls, WhatsApp voice notes, and payment threats using natural voice in Hinglish, Hindi, Kannada, Tamil, Telugu, Marathi, Bengali, and English.

## Run with Docker (One Command)

No `.env` file or secret keys are required to start the application and open the main interface.

```bash
docker compose up --build
```

Then open **http://localhost:3000** in your browser.

To enable live Gemini AI voice conversations, audio transcription, and spoken TTS guidance, pass `GEMINI_API_KEY` (without needing a `.env` file):

```bash
GEMINI_API_KEY=your_key_here docker compose up --build
```

If `GEMINI_API_KEY` is not set, the app starts normally and displays a **"Key not set"** notice when an AI feature is triggered.

## Run Locally Without Docker

```bash
npm install
npm run dev
```

Open **http://localhost:3000**. See `.env.example` for optional environment variable placeholders.
