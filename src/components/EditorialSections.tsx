import { ShieldCheck } from "lucide-react";
import EditorialImage from "./EditorialImage";

const HOW_IT_WORKS_STEPS = [
  {
    number: "01.",
    title: "Replay the call or ask out loud",
    description:
      "When an unknown caller pressures you, put the call on speaker or forward the WhatsApp voice note and ask naturally: “Is this bank call genuine?”",
  },
  {
    number: "02.",
    title: "Instant speech & scam-clue detection",
    description:
      "AwaazCheck transcribes regional speech and detects manipulation signals—OTP harvesting, artificial deadlines, fake RBI/police authority, and UPI PIN tricks.",
  },
  {
    number: "03.",
    title: "Spoken rationale in your language",
    description:
      "Instead of technical English alerts, it speaks back calmly in Hinglish, Kannada, Tamil, Hindi, or your chosen language—explaining exactly why it is risky.",
  },
  {
    number: "04.",
    title: "Safe next steps before paying",
    description:
      "Gives three immediate protective actions—hang up, protect your PIN, or verify on your bank's official number or dial 1930—before savings are lost.",
  },
];

const SCAM_SIGNALS = [
  {
    index: "01",
    signal: "OTP, CVV, or UPI PIN Request",
    tactic: "“Share the 6-digit code to stop your pension or card block.”",
    truth: "No bank, RBI officer, or UPI app ever needs your OTP or PIN to protect or credit money.",
  },
  {
    index: "02",
    signal: "Manufactured Fear & Deadlines",
    tactic: "“Electricity will be cut at 9 PM tonight” or “SIM blocked in 2 hours.”",
    truth: "Urgent countdowns exist solely to make you panic and bypass checking with family.",
  },
  {
    index: "03",
    signal: "Fake Police / Digital Arrest",
    tactic: "“Mumbai Crime Branch here—stay on video call and transfer for verification.”",
    truth: "Indian law enforcement never conducts arrests over WhatsApp video or demands RBI verification transfers.",
  },
  {
    index: "04",
    signal: "UPI Collect & Cashback Traps",
    tactic: "“Accept this QR or collect request and enter your PIN to receive ₹4,500.”",
    truth: "Entering your UPI PIN always sends money out of your account—it is never required to receive funds.",
  },
  {
    index: "05",
    signal: "Screen-Sharing App Pressure",
    tactic: "“Install AnyDesk or QuickSupport so our agent can fix your KYC.”",
    truth: "Remote screen tools let scammers watch your SMS OTPs and drain banking apps directly.",
  },
];

export default function EditorialSections() {
  return (
    <>
      {/* How AwaazCheck Works */}
      <section
        id="how-it-works"
        className="border-t border-zinc-200 bg-[#FAF9F6] py-16 lg:py-24"
      >
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-blue-700">
              How It Works
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 text-balance">
              From panic to a trusted second opinion in seconds
            </h2>
            <p className="mt-3 text-base text-zinc-600 leading-relaxed">
              Scammers rely on speed, fear, and confusing financial jargon.
              AwaazCheck gives everyday people an immediate voice companion
              before they share a code or tap Pay.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
            {HOW_IT_WORKS_STEPS.map((step) => (
              <div
                key={step.number}
                className="border-t border-zinc-300 pt-5"
              >
                <div className="font-mono text-sm font-medium text-blue-700 tabular-nums">
                  {step.number}
                </div>
                <h3 className="mt-3 text-lg font-semibold text-zinc-900">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Who Uses It Across India (Asymmetric Bento with Generated Documentary Photography) */}
      <section
        id="who-uses-it"
        className="border-t border-zinc-200 bg-white py-16 lg:py-24"
      >
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-blue-700">
              Built for Everyday India
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 text-balance">
              Who faces voice scams, where, and how often
            </h2>
            <p className="mt-3 text-base text-zinc-600 leading-relaxed">
              Suspicious phone calls, fake payment requests, and forwarded
              WhatsApp voice messages arrive daily across homes and local
              markets. Just one rushed mistake can wipe out lifelong savings.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Large Primary Feature Card */}
            <article className="lg:col-span-7 overflow-hidden rounded-xl border border-zinc-200 bg-[#FAF9F6]">
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-200">
                <EditorialImage
                  src="/src/assets/images/senior_citizen_whatsapp_1796134826696.jpg"
                  alt="Indian grandmother listening to a voice message on her smartphone at home"
                  fallbackTitle="Elderly & Retirees Voice Protection"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                  <div className="text-xs text-zinc-200">
                    Elderly &amp; Retirees · Home Landline &amp; WhatsApp
                  </div>
                  <h3 className="mt-1.5 text-xl font-bold tracking-tight">
                    Calm guidance when pension or KYC threats strike at home
                  </h3>
                </div>
              </div>
              <div className="p-6">
                <p className="text-sm text-zinc-600 leading-relaxed">
                  Retirees and older parents frequently receive urgent calls
                  claiming their pension or bank account will freeze unless they
                  read out an OTP. Instead of navigating complex English bank
                  apps alone, they can simply speak to AwaazCheck in their own
                  mother tongue.
                </p>
              </div>
            </article>

            {/* Secondary Shopkeeper Feature + First-Time Users Typographic Card */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <article className="overflow-hidden rounded-xl border border-zinc-200 bg-[#FAF9F6]">
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-200">
                  <EditorialImage
                    src="/src/assets/images/shopkeeper_upi_counter_1796134826952.jpg"
                    alt="Indian kirana store merchant checking a smartphone call beside a UPI QR counter standee"
                    fallbackTitle="Kirana & Small Merchant UPI Safety"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
                    <div className="text-xs text-zinc-200">
                      Kirana &amp; Small Merchants · Busy Shop Counters
                    </div>
                    <h3 className="mt-1 text-lg font-bold tracking-tight">
                      Instant verification for fake UPI collect &amp; refund calls
                    </h3>
                  </div>
                </div>
                <div className="p-5">
                  <p className="text-sm text-zinc-600 leading-relaxed">
                    Shopkeepers handling dozens of daily UPI transactions have no
                    time to read long security articles when a caller pushes a
                    fake cashback or supplier payment link.
                  </p>
                </div>
              </article>

              <article className="flex-1 rounded-xl border border-zinc-200 bg-[#FAF9F6] p-6 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-medium text-zinc-500">
                    Rural &amp; First-Time Smartphone Users · Voice-Note Networks
                  </div>
                  <h3 className="mt-2 text-lg font-semibold text-zinc-900">
                    Why speaking comes first, not added on top
                  </h3>
                  <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                    Hundreds of millions of Indians communicate via WhatsApp
                    voice notes rather than typing English queries. When
                    panicking on a suspicious call, nobody wants menus or forms—they
                    want to ask one question and hear one trustworthy answer.
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-2 text-xs font-medium text-blue-700">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Built for zero-menu spoken clarity</span>
                </div>
              </article>
            </div>
          </div>
        </div>
      </section>

      {/* Common Scam Signals Table */}
      <section
        id="scam-signals"
        className="border-t border-zinc-200 bg-[#FAF9F6] py-16 lg:py-24"
      >
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-blue-700">
              Scam Signals Detected
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 text-balance">
              Five manipulation clues AwaazCheck listens for
            </h2>
            <p className="mt-3 text-base text-zinc-600 leading-relaxed">
              AwaazCheck never just says “scam” without proof—it points out the
              exact manipulation phrase so families learn to recognize traps.
            </p>
          </div>

          <div className="mt-10 overflow-hidden rounded-xl border border-zinc-200 bg-white">
            <div className="divide-y divide-zinc-200">
              {SCAM_SIGNALS.map((item) => (
                <div
                  key={item.index}
                  className="grid grid-cols-1 gap-4 p-6 md:grid-cols-12 md:items-baseline"
                >
                  <div className="md:col-span-4 flex items-baseline gap-3">
                    <span className="font-mono text-xs text-zinc-400 tabular-nums">
                      {item.index}
                    </span>
                    <span className="text-base font-semibold text-zinc-900">
                      {item.signal}
                    </span>
                  </div>
                  <div className="md:col-span-4 text-sm text-zinc-700 font-medium">
                    {item.tactic}
                  </div>
                  <div className="md:col-span-4 text-sm text-zinc-600 leading-relaxed">
                    {item.truth}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
