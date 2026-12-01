import "dotenv/config";
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  Type,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getConfiguredApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim();
  if (!raw || raw === "MY_GEMINI_API_KEY") {
    return null;
  }
  return raw;
}

function getAiClient(): GoogleGenAI {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    throw new Error(
      "Key not set: GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in your environment or Settings > Secrets to run AI analysis."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function getLiveAiClient(): GoogleGenAI {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    throw new Error(
      "Key not set: GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in your environment or Settings > Secrets to start a live voice call."
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface AnalyzeVoiceBody {
  audioBase64?: string;
  audioMimeType?: string;
  suspiciousContext?: string;
  userQuestion?: string;
  preferredLanguage?: string;
}

interface SpeakBody {
  text?: string;
  language?: string;
}

interface LiveClientPayload {
  type?: "audio" | "text";
  data?: string;
  text?: string;
}

function sendWsJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.post("/api/analyze-voice", async (req, res) => {
    try {
      const {
        audioBase64,
        audioMimeType,
        suspiciousContext = "",
        userQuestion = "",
        preferredLanguage = "Hinglish",
      } = req.body as AnalyzeVoiceBody;

      if (!audioBase64 && !suspiciousContext.trim() && !userQuestion.trim()) {
        res.status(400).json({
          error:
            "Please record your voice, upload an audio note, or choose a call scenario to check.",
        });
        return;
      }

      const ai = getAiClient();
      let transcribedAudio = "";

      if (audioBase64 && audioMimeType) {
        const cleanBase64 = audioBase64.includes(",")
          ? audioBase64.split(",")[1]
          : audioBase64;

        const transcriptionResponse = await ai.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: audioMimeType,
                  data: cleanBase64,
                },
              },
              {
                text: "Transcribe this audio accurately. It may contain Indian English, Hindi, Hinglish, Kannada, Tamil, Telugu, Marathi, or Bengali speech, including a suspicious phone call, WhatsApp voice note, or a user asking a safety question. Preserve numbers, bank names, OTP/UPI terms, and original regional phrasing.",
              },
            ],
          },
        });

        transcribedAudio = (transcriptionResponse.text ?? "").trim();
      }

      const combinedInput = [
        transcribedAudio
          ? `Recorded/Uploaded Audio Transcript:\n"${transcribedAudio}"`
          : "",
        suspiciousContext.trim()
          ? `Suspicious Call / Voice Note Context:\n"${suspiciousContext.trim()}"`
          : "",
        userQuestion.trim()
          ? `User's Spoken Question:\n"${userQuestion.trim()}"`
          : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      const systemInstruction = `You are AwaazCheck, a calm, trustworthy voice-first AI scam & digital safety companion built for everyday people in India (elderly parents, kirana shopkeepers, rural & semi-urban users, and first-time smartphone users).

Your job:
1. Analyze the suspicious call recording, WhatsApp voice note, payment demand, and/or the user's spoken question.
2. Detect specific Indian scam clues:
   - OTP, ATM PIN, CVV, or UPI PIN requests (banks/UPI never ask for OTP or PIN to stop a block or receive money).
   - Artificial urgency and fear ("account will be blocked in 2 hours", "electricity disconnected tonight", "SIM card deactivated").
   - Fake authority impersonation (SBI/HDFC/RBI officer, TRAI, Mumbai Police, CBI, Customs "digital arrest", UPI customer care).
   - UPI Collect / QR "enter PIN to receive cashback/refund" tricks.
   - Screen-sharing or remote-control app instructions (AnyDesk, TeamViewer, QuickSupport).
3. Respond in the user's preferred language: "${preferredLanguage}".
   - If preferredLanguage is "Hinglish", write naturally in warm everyday Hinglish (Latin script mixed Hindi + simple English words like "OTP bilkul mat batana", "yeh fake call hai").
   - If "Hindi", write in clear everyday Devanagari Hindi.
   - If "Kannada", write in clear natural Kannada script (or easy spoken Kannada).
   - If "Tamil", write in clear natural Tamil script.
   - If "Telugu", write in clear natural Telugu script.
   - If "Marathi", write in clear natural Marathi Devanagari.
   - If "Bengali", write in clear natural Bengali script.
   - If "English", write in clear, plain Indian English free of technical jargon.
4. Keep "spokenAnswer" warm, calm, and ready to be read aloud by text-to-speech in 3 to 4 crisp sentences. Do not use markdown, asterisks, emojis, or bullet symbols inside "spokenAnswer".
5. Explain WHY it could be a scam—never just label it without giving the user clear reasoning they can understand and share with family.`;

      const analysisResponse = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Analyze this situation and respond in ${preferredLanguage}:\n\n${combinedInput}`,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              transcriptDetected: {
                type: Type.STRING,
                description:
                  "Cleaned summary of what was heard in the suspicious audio and user question.",
              },
              verdict: {
                type: Type.STRING,
                description:
                  "Must be exactly one of: SCAM_ALERT, HIGH_CAUTION, LIKELY_SAFE",
              },
              verdictLabel: {
                type: Type.STRING,
                description:
                  "Short status label in English e.g. 'Scam Alert — Do Not Share or Pay', 'High Caution — Verify Independently', or 'Appears Safe — Stay Alert'.",
              },
              verdictHeadline: {
                type: Type.STRING,
                description:
                  "Short 5 to 9 word verdict headline in the user's preferred language.",
              },
              spokenAnswer: {
                type: Type.STRING,
                description:
                  "Calm, reassuring 3 to 4 sentence spoken explanation in the preferred language with zero markdown or emojis, explaining whether it is a scam, why, and what to do right now.",
              },
              englishSummary: {
                type: Type.STRING,
                description:
                  "Concise 2-sentence plain English summary of the verdict and reasoning for family verification.",
              },
              scamClues: {
                type: Type.ARRAY,
                description:
                  "List of 1 to 4 specific scam clues or safety observations found.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    clueType: {
                      type: Type.STRING,
                      description:
                        "Short tactic name e.g. 'OTP Harvesting', 'Urgency Threat', 'Authority Impersonation', 'UPI PIN Trap'.",
                    },
                    evidenceQuote: {
                      type: Type.STRING,
                      description:
                        "Short phrase or behavior observed in the call or question.",
                    },
                    explanation: {
                      type: Type.STRING,
                      description:
                        "Plain-language explanation of why this clue indicates danger or safety in the preferred language.",
                    },
                  },
                  required: ["clueType", "evidenceQuote", "explanation"],
                },
              },
              safeNextSteps: {
                type: Type.ARRAY,
                description:
                  "Exactly 3 short, calm, actionable next steps in the preferred language.",
                items: {
                  type: Type.STRING,
                },
              },
              helplineAction: {
                type: Type.STRING,
                description:
                  "Concise note mentioning India's 1930 Cybercrime Helpline and cybercrime.gov.in or official bank number verification in the preferred language.",
              },
            },
            required: [
              "transcriptDetected",
              "verdict",
              "verdictLabel",
              "verdictHeadline",
              "spokenAnswer",
              "englishSummary",
              "scamClues",
              "safeNextSteps",
              "helplineAction",
            ],
          },
        },
      });

      const rawJson = (analysisResponse.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson);

      res.json({
        ...parsed,
        transcribedAudio,
        preferredLanguage,
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to analyze the voice input right now.";
      console.error("Error in /api/analyze-voice:", error);
      res.status(500).json({ error: message });
    }
  });

  app.post("/api/speak", async (req, res) => {
    try {
      const { text = "", language = "Hinglish" } = req.body as SpeakBody;

      if (!text.trim()) {
        res.status(400).json({ error: "Text is required for voice playback." });
        return;
      }

      const ai = getAiClient();
      const ttsResponse = await ai.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style: `Calm, warm, reassuring safety companion speaking clearly in ${language} at a steady, easy-to-follow pace for an older family member`,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: "Kore" },
            },
          },
        },
      });

      const base64Audio =
        ttsResponse.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({
          error: "Voice audio was not returned by the speech service.",
        });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
      });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to generate spoken audio response.";
      console.error("Error in /api/speak:", error);
      res.status(500).json({ error: message });
    }
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(getConfiguredApiKey()),
    });
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    const reqUrl = new URL(
      request.url ?? "/",
      `http://${request.headers.host || "localhost"}`
    );
    if (reqUrl.pathname === "/api/live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
  });

  wss.on("connection", async (clientWs, request) => {
    const reqUrl = new URL(
      request.url ?? "/",
      `http://${request.headers.host || "localhost"}`
    );
    const preferredLanguage =
      reqUrl.searchParams.get("language") || "Hinglish";

    let ai: GoogleGenAI;
    try {
      ai = getLiveAiClient();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Missing Gemini API configuration.";
      sendWsJson(clientWs, { type: "error", error: msg });
      clientWs.close();
      return;
    }

    const liveSystemInstruction = `You are AwaazCheck, a calm, reassuring real-time voice safety companion built for everyday people across India (elderly parents, kirana shopkeepers, rural users, and first-time smartphone users).

You are in a live, two-way voice conversation. The user may hold a suspicious phone call on speakerphone, describe a WhatsApp voice note, or ask you a question directly in ${preferredLanguage} or another Indian language.

Rules for every response:
1. Speak primarily in ${preferredLanguage} (if Hinglish, use natural conversational Latin-script Hindi mixed with simple English; if Kannada, Tamil, Hindi, Telugu, Marathi, or Bengali, speak clearly in that language; if English, use plain Indian English). If the user speaks a different Indian language mid-call, adapt naturally to help them.
2. Keep spoken responses calm, warm, and concise (2 to 4 short sentences at a time) so someone who is anxious or panicked can follow every word easily.
3. Immediately look for Indian scam clues: OTP/CVV/UPI PIN requests, urgency/account-block threats, fake bank/RBI/TRAI/Police/Cyber Crime "digital arrest" claims, electricity disconnection deadlines, UPI cashback/collect traps ("enter PIN to receive money"), or screen-sharing apps like AnyDesk.
4. Never just say "it is a scam"—always state clearly WHY it is suspicious (for example, banks never ask for an OTP on a call, and entering a UPI PIN always sends money out) and give the calmest immediate next step (hang up, never share OTP/PIN, verify via the official number on the back of their bank card, or dial 1930 if money or a code was shared).`;

    let sessionClosed = false;

    const sessionPromise = ai.live.connect({
      model: "gemini-3.8-live",
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: "Kore" },
          },
        },
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        systemInstruction: liveSystemInstruction,
      },
      callbacks: {
        onopen: () => {
          sendWsJson(clientWs, { type: "ready" });
        },
        onmessage: (message: LiveServerMessage) => {
          const content = message.serverContent;
          if (content?.inputTranscription?.text) {
            sendWsJson(clientWs, {
              type: "input_transcript",
              text: content.inputTranscription.text,
            });
          }
          if (content?.outputTranscription?.text) {
            sendWsJson(clientWs, {
              type: "output_transcript",
              text: content.outputTranscription.text,
            });
          }
          for (const part of content?.modelTurn?.parts ?? []) {
            if (part.inlineData?.data) {
              sendWsJson(clientWs, {
                type: "audio",
                data: part.inlineData.data,
              });
            }
          }
          if (content?.interrupted) {
            sendWsJson(clientWs, { type: "interrupted" });
          }
          if (content?.turnComplete) {
            sendWsJson(clientWs, { type: "turn_complete" });
          }
        },
        onerror: (err: unknown) => {
          const errObj = err as { message?: string; error?: { message?: string } };
          const msg =
            err instanceof Error
              ? err.message
              : errObj?.error?.message ||
                errObj?.message ||
                "Live voice connection encountered an error.";
          console.error("Gemini Live error:", msg);
          sendWsJson(clientWs, { type: "error", error: msg });
        },
        onclose: () => {
          sessionClosed = true;
          sendWsJson(clientWs, { type: "closed" });
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close();
          }
        },
      },
    });

    sessionPromise.catch((err: unknown) => {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to start real-time Gemini Live session.";
      console.error("Failed to connect Gemini Live session:", err);
      sendWsJson(clientWs, { type: "error", error: msg });
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.close();
      }
    });

    clientWs.on("message", (rawMessage) => {
      if (sessionClosed) return;
      try {
        const parsed = JSON.parse(rawMessage.toString()) as LiveClientPayload;
        sessionPromise
          .then((session) => {
            if (sessionClosed) return;
            if (parsed.type === "audio" && parsed.data) {
              session.sendRealtimeInput({
                audio: {
                  data: parsed.data,
                  mimeType: "audio/pcm;rate=16000",
                },
              });
            } else if (parsed.type === "text" && parsed.text?.trim()) {
              session.sendRealtimeInput({
                text: parsed.text.trim(),
              });
            }
          })
          .catch(() => undefined);
      } catch {
        // Ignore malformed client payloads
      }
    });

    clientWs.on("close", () => {
      sessionClosed = true;
      sessionPromise
        .then((session) => {
          session.close();
        })
        .catch(() => undefined);
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`AwaazCheck server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
