import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Mic,
  Pause,
  PhoneOff,
  Play,
  RotateCcw,
  ShieldAlert,
  Square,
  Upload,
  Volume2,
} from "lucide-react";
import LiveVoiceAssistant from "./LiveVoiceAssistant";
import {
  CALL_SCENARIOS,
  CallScenario,
  SUPPORTED_LANGUAGES,
  SupportedLanguage,
  VoiceAnalysisResult,
} from "../types/awaaz";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

interface VoiceCompanionStudioProps {
  selectedLanguage: SupportedLanguage;
  onSelectLanguage: (lang: SupportedLanguage) => void;
}

function fileToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read audio data."));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read audio file."));
    reader.readAsDataURL(blob);
  });
}

export default function VoiceCompanionStudio({
  selectedLanguage,
  onSelectLanguage,
}: VoiceCompanionStudioProps) {
  const [studioMode, setStudioMode] = useState<"live" | "check">("live");
  const [callerTranscript, setCallerTranscript] = useState<string>(
    CALL_SCENARIOS[0].callerAudioTranscript
  );
  const [userQuestion, setUserQuestion] = useState<string>(
    CALL_SCENARIOS[0].userSpokenQuestion
  );
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(
    CALL_SCENARIOS[0].id
  );

  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevels, setAudioLevels] = useState<number[]>([
    18, 28, 42, 24, 52, 36, 20, 46, 30, 22, 38, 26,
  ]);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [pendingAudio, setPendingAudio] = useState<{
    base64: string;
    mimeType: string;
    label: string;
  } | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGeneratingSpeech, setIsGeneratingSpeech] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] =
    useState<VoiceAnalysisResult | null>(null);
  const [showEnglishSummary, setShowEnglishSummary] = useState(false);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const analyserRafRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recordingSecondsRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      stopRecordingResources();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  const stopRecordingResources = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (analyserRafRef.current !== null) {
      window.cancelAnimationFrame(analyserRafRef.current);
      analyserRafRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => undefined);
      audioContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
      speechRecognitionRef.current = null;
    }
  };

  const playGeneratedSpeech = async (text: string, language: string) => {
    if (!text.trim()) return;
    setIsGeneratingSpeech(true);

    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current = null;
      setIsPlayingAudio(false);
    }
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }

    try {
      const response = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language }),
      });

      const data = await response.json();
      if (!response.ok || !data.audioBase64) {
        throw new Error(data.error || "Unable to generate voice playback.");
      }

      const byteCharacters = atob(data.audioBase64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const wavBlob = new Blob([byteArray], { type: data.mimeType || "audio/wav" });
      const url = URL.createObjectURL(wavBlob);
      setAudioUrl(url);

      const audio = new Audio(url);
      audioElementRef.current = audio;
      audio.onended = () => setIsPlayingAudio(false);
      audio.onpause = () => setIsPlayingAudio(false);
      audio.onplay = () => setIsPlayingAudio(true);

      try {
        await audio.play();
      } catch {
        // Browser autoplay policy may block unprompted playback; user can tap Play
        setIsPlayingAudio(false);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Voice playback unavailable.";
      setErrorMessage((prev) => prev || msg);
    } finally {
      setIsGeneratingSpeech(false);
    }
  };

  const runAnalysis = async (params: {
    audioBase64?: string;
    audioMimeType?: string;
    suspiciousContext?: string;
    question?: string;
    language?: SupportedLanguage;
  }) => {
    const targetLang = params.language ?? selectedLanguage;
    setErrorMessage(null);
    setIsAnalyzing(true);
    setShowEnglishSummary(false);

    try {
      const response = await fetch("/api/analyze-voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: params.audioBase64,
          audioMimeType: params.audioMimeType,
          suspiciousContext: params.suspiciousContext ?? callerTranscript,
          userQuestion: params.question ?? userQuestion,
          preferredLanguage: targetLang,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data.error || "Could not complete voice safety check."
        );
      }

      const result = data as VoiceAnalysisResult;
      setAnalysisResult(result);

      if (result.spokenAnswer) {
        void playGeneratedSpeech(result.spokenAnswer, targetLang);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Network error while checking call safety.";
      setErrorMessage(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const startLiveRecording = async () => {
    setErrorMessage(null);
    setPendingAudio(null);
    setUploadedFileName(null);
    setActiveScenarioId(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMessage(
        "Microphone recording is not supported in this browser. You can upload an audio clip or test a call scenario below."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const preferredMime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "";

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const recordedBlob = new Blob(audioChunksRef.current, { type: mimeType });
        stopRecordingResources();
        setIsRecording(false);

        if (recordedBlob.size < 500) {
          setErrorMessage(
            "Recording was too short. Please speak clearly for at least 2 seconds."
          );
          return;
        }

        try {
          const base64 = await fileToBase64(recordedBlob);
          const cleanMime = mimeType.split(";")[0];
          setPendingAudio({
            base64,
            mimeType: cleanMime,
            label: `Live voice recording (${recordingSecondsRef.current}s)`,
          });
          await runAnalysis({
            audioBase64: base64,
            audioMimeType: cleanMime,
            suspiciousContext: "",
            question: userQuestion,
          });
        } catch (err: unknown) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "Failed to process recorded audio."
          );
        }
      };

      // Live visualizer via Web Audio API
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioContextRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 32;
          source.connect(analyser);
          const dataArray = new Uint8Array(analyser.frequencyBinCount);

          const updateLevels = () => {
            analyser.getByteFrequencyData(dataArray);
            const bars = Array.from({ length: 12 }, (_, idx) => {
              const val = dataArray[idx % dataArray.length] ?? 0;
              return Math.max(14, Math.min(100, Math.round((val / 255) * 100)));
            });
            setAudioLevels(bars);
            analyserRafRef.current = window.requestAnimationFrame(updateLevels);
          };
          updateLevels();
        }
      } catch {
        // Ignore visualizer failure if AudioContext is unavailable
      }

      // Optional browser live captioning to show immediate transcript feedback
      const SpeechRec =
        window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const recognition = new SpeechRec();
          const langConfig = SUPPORTED_LANGUAGES.find(
            (l) => l.id === selectedLanguage
          );
          recognition.lang = langConfig?.speechLangCode ?? "en-IN";
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.onresult = (event) => {
            let transcriptText = "";
            for (let i = 0; i < event.results.length; i++) {
              transcriptText += event.results[i][0].transcript + " ";
            }
            if (transcriptText.trim()) {
              setUserQuestion(transcriptText.trim());
            }
          };
          recognition.onerror = () => undefined;
          recognition.start();
          speechRecognitionRef.current = recognition;
        } catch {
          // SpeechRecognition fallback is optional
        }
      }

      recordingSecondsRef.current = 0;
      setRecordingSeconds(0);
      setCallerTranscript("");
      setUserQuestion("");
      setIsRecording(true);
      recorder.start();

      timerRef.current = window.setInterval(() => {
        recordingSecondsRef.current += 1;
        setRecordingSeconds(recordingSecondsRef.current);
      }, 1000);
    } catch {
      stopRecordingResources();
      setIsRecording(false);
      setErrorMessage(
        "Microphone permission was denied. Please allow mic access or upload a recorded call clip instead."
      );
    }
  };

  const stopLiveRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    } else {
      stopRecordingResources();
      setIsRecording(false);
    }
  };

  const handleAudioUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setActiveScenarioId(null);

    if (file.size > 15 * 1024 * 1024) {
      setErrorMessage("Audio file is too large. Please keep clips under 15 MB.");
      return;
    }

    try {
      const base64 = await fileToBase64(file);
      const mimeType = file.type || "audio/mp3";
      setUploadedFileName(file.name);
      setPendingAudio({
        base64,
        mimeType,
        label: file.name,
      });

      await runAnalysis({
        audioBase64: base64,
        audioMimeType: mimeType,
        suspiciousContext: callerTranscript,
        question: userQuestion,
      });
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not read uploaded audio."
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSelectScenario = (scenario: CallScenario) => {
    setErrorMessage(null);
    setPendingAudio(null);
    setUploadedFileName(null);
    setActiveScenarioId(scenario.id);
    onSelectLanguage(scenario.language);
    setCallerTranscript(scenario.callerAudioTranscript);
    setUserQuestion(scenario.userSpokenQuestion);
    void runAnalysis({
      suspiciousContext: scenario.callerAudioTranscript,
      question: scenario.userSpokenQuestion,
      language: scenario.language,
    });
  };

  const togglePlayback = () => {
    if (!audioUrl) {
      if (analysisResult?.spokenAnswer) {
        void playGeneratedSpeech(
          analysisResult.spokenAnswer,
          analysisResult.preferredLanguage || selectedLanguage
        );
      }
      return;
    }

    if (!audioElementRef.current) {
      const audio = new Audio(audioUrl);
      audioElementRef.current = audio;
      audio.onended = () => setIsPlayingAudio(false);
      audio.onpause = () => setIsPlayingAudio(false);
      audio.onplay = () => setIsPlayingAudio(true);
    }

    if (isPlayingAudio) {
      audioElementRef.current.pause();
    } else {
      audioElementRef.current.play().catch(() => {
        setErrorMessage("Tap play again to hear the spoken guidance.");
      });
    }
  };

  const handleReset = () => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current = null;
    }
    setIsPlayingAudio(false);
    setAnalysisResult(null);
    setPendingAudio(null);
    setUploadedFileName(null);
    setErrorMessage(null);
  };

  const verdictStyles = (verdict: VoiceAnalysisResult["verdict"]) => {
    if (verdict === "SCAM_ALERT") {
      return {
        container: "border-red-200 bg-red-50/70 text-red-950",
        badgeText: "text-red-800",
        icon: <ShieldAlert className="h-5 w-5 text-red-700 shrink-0" />,
      };
    }
    if (verdict === "HIGH_CAUTION") {
      return {
        container: "border-amber-200 bg-amber-50/70 text-amber-950",
        badgeText: "text-amber-800",
        icon: <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0" />,
      };
    }
    return {
      container: "border-emerald-200 bg-emerald-50/70 text-emerald-950",
      badgeText: "text-emerald-800",
      icon: <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />,
    };
  };

  return (
    <section
      id="live-check"
      className="border-t border-zinc-200 bg-white py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-blue-700">
              Interactive Voice Companion
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 text-balance">
              Speak naturally or replay a suspicious call
            </h2>
            <p className="mt-2 text-base text-zinc-600">
              Choose your preferred language, then speak into your microphone,
              upload a WhatsApp voice note, or replay one of the common Indian
              scam calls below.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 self-start">
            <div
              role="tablist"
              aria-label="Voice companion mode"
              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-[#FAF9F6] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={studioMode === "live"}
                onClick={() => setStudioMode("live")}
                className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  studioMode === "live"
                    ? "bg-white text-zinc-900 shadow-xs border border-zinc-200"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Live Voice Conversation
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={studioMode === "check"}
                onClick={() => setStudioMode("check")}
                className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  studioMode === "check"
                    ? "bg-white text-zinc-900 shadow-xs border border-zinc-200"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                Check Recording or Scenario
              </button>
            </div>
            {studioMode === "check" && analysisResult && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New Check
              </button>
            )}
          </div>
        </div>

        {/* Language Segmented Selector */}
        <div className="mt-8">
          <div className="text-xs font-medium text-zinc-500 mb-2.5">
            Response language (spoken aloud &amp; text)
          </div>
          <div
            role="tablist"
            aria-label="Preferred spoken response language"
            className="flex flex-wrap gap-1.5 rounded-xl border border-zinc-200 bg-[#FAF9F6] p-1.5"
          >
            {SUPPORTED_LANGUAGES.map((lang) => {
              const active = selectedLanguage === lang.id;
              return (
                <button
                  key={lang.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => onSelectLanguage(lang.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                    active
                      ? "bg-white text-zinc-900 shadow-xs border border-zinc-200"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  <span>{lang.label}</span>
                  <span className="ml-1.5 text-zinc-400 font-normal">
                    {lang.nativeHint}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {studioMode === "live" ? (
          <div className="mt-8">
            <LiveVoiceAssistant selectedLanguage={selectedLanguage} />
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
            {/* Left: Voice & Scenario Input Deck */}
            <div className="lg:col-span-5 space-y-6">
              {/* Primary Voice Trigger Surface */}
              <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-zinc-900">
                    Ask with your voice
                  </h3>
                  <p className="mt-1 text-sm text-zinc-600">
                    Replay the call on speakerphone or ask what to do in your
                    language.
                  </p>
                </div>
                {isRecording && (
                  <span className="font-mono text-xs font-medium text-red-700 tabular-nums shrink-0">
                    Recording 0:{String(recordingSeconds).padStart(2, "0")}
                  </span>
                )}
              </div>

              <div className="mt-6 flex flex-col items-center rounded-lg border border-zinc-200 bg-white p-6">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={startLiveRecording}
                    disabled={isAnalyzing}
                    className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-700"
                    aria-label="Tap to speak or replay suspicious call"
                  >
                    <Mic className="h-8 w-8" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopLiveRecording}
                    className="flex h-20 w-20 items-center justify-center rounded-full bg-red-600 text-white hover:bg-red-700 transition-transform active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-red-600"
                    aria-label="Stop recording and check call"
                  >
                    <Square className="h-7 w-7 fill-current" />
                  </button>
                )}

                <p className="mt-4 text-sm font-medium text-zinc-900 text-center">
                  {isRecording
                    ? "Listening... Tap stop when done"
                    : "Tap microphone to speak or replay call"}
                </p>

                {/* Live Audio Bar Visualizer */}
                <div
                  className="mt-4 flex h-8 items-center justify-center gap-1.5"
                  aria-hidden="true"
                >
                  {audioLevels.map((level, idx) => (
                    <div
                      key={idx}
                      className={`w-1.5 rounded-full transition-all duration-100 ${
                        isRecording ? "bg-blue-700" : "bg-zinc-200"
                      }`}
                      style={{
                        height: isRecording ? `${Math.max(20, level)}%` : "24%",
                      }}
                    />
                  ))}
                </div>

                {/* Upload Audio Note Option */}
                <div className="mt-5 flex w-full items-center justify-between border-t border-zinc-100 pt-4">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioUpload}
                    className="hidden"
                    id="audio-upload-input"
                  />
                  <label
                    htmlFor="audio-upload-input"
                    className="inline-flex items-center gap-2 text-xs font-medium text-zinc-700 hover:text-blue-700 cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    <span>Upload WhatsApp voice note or call clip</span>
                  </label>
                  {uploadedFileName && (
                    <span className="max-w-[140px] truncate text-xs text-zinc-500">
                      {uploadedFileName}
                    </span>
                  )}
                </div>
              </div>

              {/* Editable Call / Question Text Fields for Immediate Inspection & Testing */}
              <div className="mt-5 space-y-3">
                <div>
                  <label
                    htmlFor="user-question-input"
                    className="block text-xs font-medium text-zinc-700"
                  >
                    Your question to AwaazCheck
                  </label>
                  <textarea
                    id="user-question-input"
                    rows={2}
                    value={userQuestion}
                    onChange={(e) => {
                      setUserQuestion(e.target.value);
                      setActiveScenarioId(null);
                    }}
                    placeholder="e.g. Avru OTP kelthidare, yen madbeku?"
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="caller-transcript-input"
                    className="block text-xs font-medium text-zinc-700"
                  >
                    What the caller or voice note said (optional if speaking)
                  </label>
                  <textarea
                    id="caller-transcript-input"
                    rows={3}
                    value={callerTranscript}
                    onChange={(e) => {
                      setCallerTranscript(e.target.value);
                      setActiveScenarioId(null);
                    }}
                    placeholder="Paste or replay what the caller is threatening or asking..."
                    className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-blue-700 focus:outline-none"
                  />
                </div>

                <button
                  type="button"
                  disabled={
                    isAnalyzing ||
                    isRecording ||
                    (!pendingAudio &&
                      !callerTranscript.trim() &&
                      !userQuestion.trim())
                  }
                  onClick={() =>
                    runAnalysis({
                      audioBase64: pendingAudio?.base64,
                      audioMimeType: pendingAudio?.mimeType,
                      suspiciousContext: callerTranscript,
                      question: userQuestion,
                    })
                  }
                  className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isAnalyzing
                    ? "Listening & Analyzing Clues..."
                    : `Check Safety in ${selectedLanguage}`}
                </button>
              </div>
            </div>

            {/* 1-Click Indian Scam Scenarios */}
            <div>
              <h3 className="text-xs font-medium text-zinc-500">
                Or test a common Indian call scenario
              </h3>
              <div className="mt-2.5 divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
                {CALL_SCENARIOS.map((scenario) => {
                  const isActive = activeScenarioId === scenario.id;
                  return (
                    <button
                      key={scenario.id}
                      type="button"
                      disabled={isAnalyzing || isRecording}
                      onClick={() => handleSelectScenario(scenario)}
                      className={`flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left transition-colors cursor-pointer first:rounded-t-xl last:rounded-b-xl ${
                        isActive ? "bg-blue-50/70" : "hover:bg-zinc-50"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-zinc-900 truncate">
                          {scenario.title}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-500 truncate">
                          {scenario.regionContext}
                        </div>
                      </div>
                      <span className="text-xs font-medium text-blue-700 whitespace-nowrap shrink-0">
                        Replay &amp; Check
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Calm Spoken Companion Response */}
          <div className="lg:col-span-7">
            {errorMessage && (
              <div
                role="alert"
                className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
              >
                <div className="font-semibold">Unable to complete check</div>
                <p className="mt-1 text-red-800">{errorMessage}</p>
              </div>
            )}

            {isAnalyzing ? (
              <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-8">
                <div className="flex items-center gap-3 text-zinc-900">
                  <Volume2 className="h-5 w-5 text-blue-700" />
                  <h3 className="text-base font-semibold">
                    Checking call clues and preparing your voice answer in{" "}
                    {selectedLanguage}...
                  </h3>
                </div>
                <p className="mt-2 text-sm text-zinc-600">
                  Scanning for OTP requests, urgency threats, authority
                  impersonation, and UPI collect tricks.
                </p>
                <div className="mt-6 space-y-3">
                  <div className="h-4 w-3/4 rounded bg-zinc-200/80 animate-pulse" />
                  <div className="h-4 w-full rounded bg-zinc-200/80 animate-pulse" />
                  <div className="h-4 w-5/6 rounded bg-zinc-200/80 animate-pulse" />
                </div>
              </div>
            ) : analysisResult ? (
              <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-6 sm:p-8 space-y-7">
                {/* Verdict Banner */}
                {(() => {
                  const style = verdictStyles(analysisResult.verdict);
                  return (
                    <div
                      className={`rounded-lg border p-4 sm:p-5 ${style.container}`}
                    >
                      <div className="flex items-start gap-3">
                        {style.icon}
                        <div>
                          <div
                            className={`text-xs font-semibold tracking-wide ${style.badgeText}`}
                          >
                            {analysisResult.verdictLabel}
                          </div>
                          <h3 className="mt-1 text-xl font-bold tracking-tight">
                            {analysisResult.verdictHeadline}
                          </h3>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Spoken Audio Guidance Player */}
                <div className="rounded-lg border border-zinc-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                      <Volume2 className="h-4 w-4 text-blue-700" />
                      <span>
                        Spoken guidance in {analysisResult.preferredLanguage}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={togglePlayback}
                      disabled={isGeneratingSpeech}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isGeneratingSpeech ? (
                        <span>Preparing Voice...</span>
                      ) : isPlayingAudio ? (
                        <>
                          <Pause className="h-3.5 w-3.5" />
                          <span>Pause Voice</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5" />
                          <span>Listen to Answer</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="mt-4 text-lg leading-relaxed font-medium text-zinc-900">
                    {analysisResult.spokenAnswer}
                  </p>

                  {analysisResult.englishSummary &&
                    analysisResult.preferredLanguage !== "English" && (
                      <div className="mt-4 border-t border-zinc-100 pt-3">
                        <button
                          type="button"
                          onClick={() =>
                            setShowEnglishSummary((prev) => !prev)
                          }
                          className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                        >
                          {showEnglishSummary
                            ? "Hide English summary"
                            : "Show English summary for family"}
                        </button>
                        {showEnglishSummary && (
                          <p className="mt-2 text-sm text-zinc-600">
                            {analysisResult.englishSummary}
                          </p>
                        )}
                      </div>
                    )}
                </div>

                {/* Detected Audio / Context Transcript */}
                {(analysisResult.transcribedAudio ||
                  analysisResult.transcriptDetected) && (
                  <div>
                    <h4 className="text-xs font-medium text-zinc-500">
                      What AwaazCheck heard
                    </h4>
                    <p className="mt-1.5 text-sm text-zinc-700 leading-relaxed">
                      {analysisResult.transcribedAudio ||
                        analysisResult.transcriptDetected}
                    </p>
                  </div>
                )}

                {/* Why This Could Be a Scam — Clue Rationale */}
                <div className="border-t border-zinc-200 pt-6">
                  <h4 className="text-sm font-semibold text-zinc-900">
                    Why AwaazCheck flagged this
                  </h4>
                  <div className="mt-4 divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-white">
                    {analysisResult.scamClues.map((clue, index) => (
                      <div key={index} className="p-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-zinc-900">
                            {clue.clueType}
                          </span>
                          <span className="text-xs text-zinc-500 font-mono">
                            “{clue.evidenceQuote}”
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">
                          {clue.explanation}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Calm Safe Next Steps */}
                <div className="border-t border-zinc-200 pt-6">
                  <h4 className="text-sm font-semibold text-zinc-900">
                    Safe next steps right now
                  </h4>
                  <ol className="mt-3 space-y-2.5">
                    {analysisResult.safeNextSteps.map((step, index) => (
                      <li
                        key={index}
                        className="flex items-start gap-3 text-sm text-zinc-800"
                      >
                        <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums mt-0.5">
                          0{index + 1}.
                        </span>
                        <span className="leading-relaxed">{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Civic Helpline Strip */}
                <div className="flex items-start gap-3 rounded-lg border border-zinc-200 bg-white p-4">
                  <PhoneOff className="h-4 w-4 text-zinc-700 mt-0.5 shrink-0" />
                  <p className="text-xs text-zinc-600 leading-relaxed">
                    {analysisResult.helplineAction}
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-200 bg-[#FAF9F6] p-8 sm:p-10">
                <p className="text-xs font-medium text-zinc-500">
                  Ready to listen
                </p>
                <h3 className="mt-2 text-2xl font-bold tracking-tight text-zinc-900">
                  One spoken question before you act
                </h3>
                <p className="mt-3 text-base text-zinc-600 leading-relaxed max-w-xl">
                  When a caller claims your bank account, pension, SIM card, or
                  electricity will be cut off in minutes, tap the microphone or
                  choose a scenario on the left. AwaazCheck will listen, check
                  for hidden scam tactics, and speak back calmly in{" "}
                  <span className="font-medium text-zinc-900">
                    {selectedLanguage}
                  </span>
                  .
                </p>

                <div className="mt-8 grid grid-cols-1 gap-4 border-t border-zinc-200 pt-6 sm:grid-cols-3">
                  <div>
                    <div className="text-xs font-medium text-zinc-500">
                      01. Listen
                    </div>
                    <p className="mt-1 text-sm text-zinc-700">
                      Captures recorded calls, forwarded WhatsApp voice notes,
                      and spoken questions.
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-zinc-500">
                      02. Explain Why
                    </div>
                    <p className="mt-1 text-sm text-zinc-700">
                      Points out OTP traps, fake authority threats, and UPI
                      collect tricks clearly.
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-zinc-500">
                      03. Speak Calmly
                    </div>
                    <p className="mt-1 text-sm text-zinc-700">
                      Replies out loud in regional languages with safe steps
                      before any money leaves.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        )}
      </div>
    </section>
  );
}
