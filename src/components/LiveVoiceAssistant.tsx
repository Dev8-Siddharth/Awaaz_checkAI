import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Send,
  Volume2,
} from "lucide-react";
import { SUPPORTED_LANGUAGES, SupportedLanguage } from "../types/awaaz";

interface LiveVoiceAssistantProps {
  selectedLanguage: SupportedLanguage;
}

interface ConversationTurn {
  id: string;
  role: "user" | "assistant";
  text: string;
}

function downsampleTo16k(
  float32Data: Float32Array,
  inputSampleRate: number
): Float32Array {
  if (inputSampleRate === 16000) {
    return float32Data;
  }
  const ratio = inputSampleRate / 16000;
  const outputLength = Math.floor(float32Data.length / ratio);
  const result = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(float32Data.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += float32Data[j];
      count++;
    }
    result[i] = count > 0 ? sum / count : float32Data[start] ?? 0;
  }
  return result;
}

function float32ToPcm16Base64(float32Data: Float32Array): string {
  const int16 = new Int16Array(float32Data.length);
  for (let i = 0; i < float32Data.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32Data[i]));
    int16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(
    bytes.buffer,
    bytes.byteOffset,
    Math.floor(bytes.byteLength / 2)
  );
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768.0;
  }
  return float32;
}

const LIVE_STARTER_PROMPTS = [
  "Is this SBI KYC call genuine? They are asking for my OTP.",
  "Avru UPI PIN haki cashback barutte anthidare, yen madbeku?",
  "Someone says my electricity will be cut at 9 PM unless I install AnyDesk.",
];

export default function LiveVoiceAssistant({
  selectedLanguage,
}: LiveVoiceAssistantProps) {
  const [status, setStatus] = useState<
    "idle" | "connecting" | "connected"
  >("idle");
  const [isMuted, setIsMuted] = useState(false);
  const [isModelSpeaking, setIsModelSpeaking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [followUpText, setFollowUpText] = useState("");
  const [micLevels, setMicLevels] = useState<number[]>([
    16, 22, 34, 20, 40, 28, 18, 36, 24, 20, 30, 18,
  ]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const isMutedRef = useRef<boolean>(false);
  const isLiveRef = useRef<boolean>(false);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns]);

  useEffect(() => {
    return () => {
      cleanupLiveSession();
    };
  }, []);

  const stopQueuedOutputAudio = () => {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
      } catch {
        // Already stopped
      }
    }
    activeSourcesRef.current.clear();
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    setIsModelSpeaking(false);
  };

  const cleanupLiveSession = () => {
    isLiveRef.current = false;

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    stopQueuedOutputAudio();

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (analyserRef.current) {
      analyserRef.current.disconnect();
      analyserRef.current = null;
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }

    if (inputAudioCtxRef.current) {
      inputAudioCtxRef.current.close().catch(() => undefined);
      inputAudioCtxRef.current = null;
    }

    if (outputAudioCtxRef.current) {
      outputAudioCtxRef.current.close().catch(() => undefined);
      outputAudioCtxRef.current = null;
    }

    if (wsRef.current) {
      if (
        wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING
      ) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }

    setStatus("idle");
    setIsMuted(false);
    setIsModelSpeaking(false);
  };

  const appendTurnDelta = (role: "user" | "assistant", deltaText: string) => {
    if (!deltaText) return;
    setTurns((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role) {
        const updated = [...prev];
        updated[updated.length - 1] = {
          ...last,
          text: `${last.text}${deltaText}`,
        };
        return updated;
      }
      return [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          role,
          text: deltaText,
        },
      ];
    });
  };

  const playPcm24kChunk = (base64Audio: string) => {
    const ctx = outputAudioCtxRef.current;
    if (!ctx) return;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => undefined);
    }

    const float32 = pcm16Base64ToFloat32(base64Audio);
    if (float32.length === 0) return;

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(source);
    setIsModelSpeaking(true);

    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setIsModelSpeaking(false);
      }
    };
  };

  const startLiveConversation = async () => {
    if (status !== "idle") return;
    setErrorMessage(null);
    setTurns([]);
    setStatus("connecting");

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus("idle");
      setErrorMessage(
        "Microphone access is not supported in this browser. Try using the Recorded Call tab instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

      if (!AudioCtx) {
        throw new Error("Web Audio API is not supported in this browser.");
      }

      const inputCtx = new AudioCtx({ sampleRate: 16000 });
      const outputCtx = new AudioCtx({ sampleRate: 24000 });
      await inputCtx.resume();
      await outputCtx.resume();

      inputAudioCtxRef.current = inputCtx;
      outputAudioCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/api/live?language=${encodeURIComponent(
        selectedLanguage
      )}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        // Wait for server { type: "ready" } to confirm Gemini Live session open
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type: string;
            data?: string;
            text?: string;
            error?: string;
          };

          if (msg.type === "ready") {
            isLiveRef.current = true;
            setStatus("connected");
          } else if (msg.type === "audio" && msg.data) {
            playPcm24kChunk(msg.data);
          } else if (msg.type === "input_transcript" && msg.text) {
            appendTurnDelta("user", msg.text);
          } else if (msg.type === "output_transcript" && msg.text) {
            appendTurnDelta("assistant", msg.text);
          } else if (msg.type === "interrupted") {
            stopQueuedOutputAudio();
          } else if (msg.type === "error" && msg.error) {
            setErrorMessage(msg.error);
            cleanupLiveSession();
          } else if (msg.type === "closed") {
            if (isLiveRef.current) {
              cleanupLiveSession();
            }
          }
        } catch {
          // Ignore unparseable messages
        }
      };

      ws.onerror = () => {
        setErrorMessage(
          "Could not maintain real-time voice connection. Please try again."
        );
        cleanupLiveSession();
      };

      ws.onclose = () => {
        if (isLiveRef.current) {
          cleanupLiveSession();
        }
      };

      // Wire 16kHz PCM microphone pipeline
      const source = inputCtx.createMediaStreamSource(stream);
      const analyser = inputCtx.createAnalyser();
      analyser.fftSize = 32;
      analyserRef.current = analyser;

      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;

      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;

      source.connect(analyser);
      source.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);

      const freqData = new Uint8Array(analyser.frequencyBinCount);
      const updateBars = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(freqData);
        const bars = Array.from({ length: 12 }, (_, idx) => {
          const raw = freqData[idx % freqData.length] ?? 0;
          return isMutedRef.current
            ? 14
            : Math.max(14, Math.min(100, Math.round((raw / 255) * 100)));
        });
        setMicLevels(bars);
        rafRef.current = window.requestAnimationFrame(updateBars);
      };
      updateBars();

      processor.onaudioprocess = (e) => {
        if (
          !isLiveRef.current ||
          isMutedRef.current ||
          !wsRef.current ||
          wsRef.current.readyState !== WebSocket.OPEN
        ) {
          return;
        }
        const channelData = e.inputBuffer.getChannelData(0);
        const resampled = downsampleTo16k(channelData, inputCtx.sampleRate);
        const base64Pcm = float32ToPcm16Base64(resampled);
        wsRef.current.send(JSON.stringify({ type: "audio", data: base64Pcm }));
      };
    } catch (err: unknown) {
      cleanupLiveSession();
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Microphone permission is required for live voice conversations."
      );
    }
  };

  const sendTextPromptToLive = (promptText: string) => {
    const trimmed = promptText.trim();
    if (
      !trimmed ||
      !wsRef.current ||
      wsRef.current.readyState !== WebSocket.OPEN
    ) {
      return;
    }
    setTurns((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "user",
        text: trimmed,
      },
    ]);
    wsRef.current.send(JSON.stringify({ type: "text", text: trimmed }));
    setFollowUpText("");
  };

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendTextPromptToLive(followUpText);
  };

  const selectedLangInfo = SUPPORTED_LANGUAGES.find(
    (l) => l.id === selectedLanguage
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
      {/* Left: Live Call Control Console */}
      <div className="lg:col-span-5 space-y-6">
        <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-zinc-900">
                Real-Time Voice Companion
              </h3>
              <p className="mt-1 text-sm text-zinc-600">
                Have a live two-way conversation in {selectedLanguage}. You can
                interrupt anytime.
              </p>
            </div>
            <span className="text-xs font-medium text-zinc-600 whitespace-nowrap shrink-0">
              {status === "connected"
                ? isModelSpeaking
                  ? "Speaking"
                  : isMuted
                  ? "Mic Muted"
                  : "Live Listening"
                : status === "connecting"
                ? "Connecting"
                : "Standby"}
            </span>
          </div>

          <div className="mt-6 flex flex-col items-center rounded-lg border border-zinc-200 bg-white p-6">
            {status === "idle" ? (
              <button
                type="button"
                onClick={startLiveConversation}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-700 text-white hover:bg-blue-800 transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
                aria-label="Start live voice conversation"
              >
                <PhoneCall className="h-8 w-8" />
              </button>
            ) : (
              <button
                type="button"
                onClick={cleanupLiveSession}
                className="flex h-20 w-20 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-700 transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-600"
                aria-label="End live voice conversation"
              >
                <PhoneOff className="h-8 w-8" />
              </button>
            )}

            <p className="mt-4 text-sm font-medium text-zinc-900 text-center">
              {status === "idle"
                ? "Tap to start live voice call with AwaazCheck"
                : status === "connecting"
                ? "Connecting real-time audio channel..."
                : isModelSpeaking
                ? "AwaazCheck is speaking — talk anytime to interrupt"
                : isMuted
                ? "Microphone muted — tap Unmute below to speak"
                : "Conversation live — speak naturally in your language"}
            </p>

            {/* Live Audio Levels */}
            <div
              className="mt-4 flex h-8 items-center justify-center gap-1.5"
              aria-hidden="true"
            >
              {micLevels.map((level, idx) => (
                <div
                  key={idx}
                  className={`w-1.5 rounded-full transition-all duration-100 ${
                    status === "connected" && !isMuted
                      ? isModelSpeaking
                        ? "bg-emerald-600"
                        : "bg-blue-700"
                      : "bg-zinc-200"
                  }`}
                  style={{
                    height:
                      status === "connected"
                        ? `${Math.max(18, level)}%`
                        : "24%",
                  }}
                />
              ))}
            </div>

            {status === "connected" && (
              <div className="mt-5 flex w-full items-center justify-center gap-3 border-t border-zinc-100 pt-4">
                <button
                  type="button"
                  onClick={() => setIsMuted((prev) => !prev)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isMuted
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  {isMuted ? (
                    <>
                      <MicOff className="h-3.5 w-3.5" />
                      <span>Unmute Mic</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-3.5 w-3.5" />
                      <span>Mute Mic</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={cleanupLiveSession}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-800 hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span>End Call</span>
                </button>
              </div>
            )}
          </div>

          {/* Starter Prompts usable inside an active live conversation */}
          <div className="mt-5">
            <div className="text-xs font-medium text-zinc-500">
              {status === "connected"
                ? "Tap to send a quick test question into the live call"
                : `Example question in ${selectedLanguage}`}
            </div>
            {status === "connected" ? (
              <div className="mt-2 space-y-2">
                {LIVE_STARTER_PROMPTS.map((prompt, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => sendTextPromptToLive(prompt)}
                    className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-left text-xs text-zinc-700 hover:border-blue-700 hover:text-zinc-900 transition-colors cursor-pointer"
                  >
                    “{prompt}”
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-2 rounded-lg border border-zinc-200 bg-white px-3.5 py-2.5 text-xs text-zinc-700 leading-relaxed">
                “{selectedLangInfo?.sampleQuestion}”
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Right: Live Conversation Transcript & Text Follow-Up */}
      <div className="lg:col-span-7">
        {errorMessage && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            <div className="font-semibold">Live voice notice</div>
            <p className="mt-1 text-red-800">{errorMessage}</p>
          </div>
        )}

        <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-6 sm:p-8">
          <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <Volume2 className="h-4 w-4 text-blue-700" />
              <span>Live Conversation Transcript</span>
            </div>
            <span className="text-xs text-zinc-500">
              {selectedLanguage} · Real-time voice
            </span>
          </div>

          <div className="mt-5 min-h-[280px] max-h-[420px] overflow-y-auto space-y-4 pr-1">
            {turns.length === 0 ? (
              <div className="py-10">
                <p className="text-base font-semibold text-zinc-900">
                  {status === "connected"
                    ? "Go ahead—speak your question now"
                    : "Start a live call to speak back and forth"}
                </p>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed max-w-lg">
                  {status === "connected"
                    ? `AwaazCheck is listening in real time. Tell it what the caller is demanding or put your suspicious call on speakerphone.`
                    : `Tap the blue phone button on the left to start an interactive voice conversation in ${selectedLanguage}. You can describe a call, ask follow-up questions, and interrupt naturally just like talking to a trusted family member.`}
                </p>
              </div>
            ) : (
              turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`rounded-lg border p-4 ${
                    turn.role === "assistant"
                      ? "border-blue-200 bg-white text-zinc-900"
                      : "border-zinc-200 bg-zinc-100/80 text-zinc-800"
                  }`}
                >
                  <div className="text-xs font-medium text-zinc-500">
                    {turn.role === "assistant" ? "AwaazCheck" : "You"}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed">{turn.text}</p>
                </div>
              ))
            )}
            <div ref={transcriptEndRef} />
          </div>

          {/* Optional text message input while live call is active */}
          {status === "connected" && (
            <form
              onSubmit={handleFollowUpSubmit}
              className="mt-5 flex items-center gap-2 border-t border-zinc-200 pt-4"
            >
              <input
                type="text"
                value={followUpText}
                onChange={(e) => setFollowUpText(e.target.value)}
                placeholder={`Type a quick follow-up or paste caller text in ${selectedLanguage}...`}
                className="flex-1 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!followUpText.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Send</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
