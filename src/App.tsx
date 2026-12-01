import { useState } from "react";
import { ArrowDownRight } from "lucide-react";
import Header from "./components/Header";
import VoiceCompanionStudio from "./components/VoiceCompanionStudio";
import EditorialSections from "./components/EditorialSections";
import EditorialImage from "./components/EditorialImage";
import { SupportedLanguage } from "./types/awaaz";

export default function App() {
  const [selectedLanguage, setSelectedLanguage] =
    useState<SupportedLanguage>("Hinglish");

  const scrollToStudio = () => {
    const el = document.getElementById("live-check");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div id="top" className="min-h-screen bg-[#FAF9F6] text-zinc-900">
      <Header onStartCheck={scrollToStudio} />

      <main>
        {/* Hero Split */}
        <section className="py-12 lg:py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-between py-2">
                <div>
                  <p className="text-xs font-medium tracking-wide text-blue-700">
                    Voice-First Digital Safety for India
                  </p>
                  <h1 className="mt-4 text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl leading-[1.1] text-balance">
                    Ask one question before you trust a suspicious call.
                  </h1>
                  <p className="mt-5 text-lg text-zinc-600 leading-relaxed max-w-xl">
                    Fake bank officers, urgent electricity warnings, and UPI
                    cashback traps rely on fear and speed. Replay a call or
                    forwarded voice note to AwaazCheck, ask naturally in your
                    own language, and hear calm spoken guidance before sharing
                    an OTP or paying.
                  </p>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-6">
                  <button
                    type="button"
                    onClick={scrollToStudio}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-3 text-sm font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                  >
                    <span>Start Voice Check</span>
                    <ArrowDownRight className="h-4 w-4" />
                  </button>
                  <span className="text-xs text-zinc-500">
                    Hinglish · Hindi · Kannada · Tamil · Telugu · Marathi ·
                    Bengali
                  </span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[280px] overflow-hidden rounded-xl border border-zinc-200 bg-zinc-200">
                  <EditorialImage
                    src="/src/assets/images/hero_indian_family_voice_1796134826403.jpg"
                    alt="Indian father and daughter checking a phone call together on speakerphone at home"
                    fallbackTitle="Family Call Verification"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                    <p className="text-sm font-medium">
                      “Avru OTP kelthidare, yen madbeku?”
                    </p>
                    <p className="mt-1 text-xs text-zinc-200">
                      Spoken call verification in seconds — no menus, no forms.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 4-Column Grounded Context Strip */}
            <div className="mt-12 grid grid-cols-2 gap-6 border-t border-zinc-200 pt-8 lg:grid-cols-4">
              <div>
                <div className="text-xs font-medium text-zinc-500">
                  Built For
                </div>
                <div className="mt-1 text-sm font-semibold text-zinc-900">
                  Elders, Kirana Shops &amp; Families
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-zinc-500">
                  Primary Interface
                </div>
                <div className="mt-1 text-sm font-semibold text-zinc-900">
                  Voice In, Calm Voice Out
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-zinc-500">
                  Scam Signals Checked
                </div>
                <div className="mt-1 text-sm font-semibold text-zinc-900">
                  OTP, Urgency, Impersonation &amp; UPI
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-zinc-500">
                  India Cyber Helpline
                </div>
                <div className="mt-1 font-mono text-sm font-semibold text-zinc-900 tabular-nums">
                  1930 · cybercrime.gov.in
                </div>
              </div>
            </div>
          </div>
        </section>

        <VoiceCompanionStudio
          selectedLanguage={selectedLanguage}
          onSelectLanguage={setSelectedLanguage}
        />

        <EditorialSections />
      </main>

      <footer className="border-t border-zinc-200 bg-white py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-base font-bold tracking-tight text-zinc-900">
              AwaazCheck
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Voice-first AI safety companion for India. If you have already
              shared an OTP or lost money, call India&apos;s National Cybercrime
              Helpline at{" "}
              <span className="font-mono font-medium text-zinc-800 tabular-nums">
                1930
              </span>{" "}
              immediately.
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-6 text-xs font-medium text-zinc-600">
            <a href="#live-check" className="hover:text-zinc-900">
              Live Check
            </a>
            <a href="#how-it-works" className="hover:text-zinc-900">
              How It Works
            </a>
            <a href="#who-uses-it" className="hover:text-zinc-900">
              Who Uses It
            </a>
            <a href="#scam-signals" className="hover:text-zinc-900">
              Scam Signals
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
