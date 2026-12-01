export type SupportedLanguage =
  | "Hinglish"
  | "Hindi"
  | "Kannada"
  | "Tamil"
  | "Telugu"
  | "Marathi"
  | "Bengali"
  | "English";

export interface LanguageOption {
  id: SupportedLanguage;
  label: string;
  nativeHint: string;
  sampleQuestion: string;
  speechLangCode: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  {
    id: "Hinglish",
    label: "Hinglish",
    nativeHint: "Hindi + English",
    sampleQuestion:
      "Bhaiya yeh SBI bank wale bol rahe hain account band hoga, OTP maang rahe hain, kya karu?",
    speechLangCode: "en-IN",
  },
  {
    id: "Hindi",
    label: "Hindi",
    nativeHint: "हिन्दी",
    sampleQuestion:
      "यह आदमी बोल रहा है आज रात बिजली कट जाएगी, लिंक पर पैसे भरने को कह रहा है।",
    speechLangCode: "hi-IN",
  },
  {
    id: "Kannada",
    label: "Kannada",
    nativeHint: "ಕನ್ನಡ",
    sampleQuestion: "Avru OTP kelthidare, account block agutte anthidare, yen madbeku?",
    speechLangCode: "kn-IN",
  },
  {
    id: "Tamil",
    label: "Tamil",
    nativeHint: "தமிழ்",
    sampleQuestion:
      "Bank manager nu solli OTP kekkuranga, illana card block aagum nu solranga, enna pannanum?",
    speechLangCode: "ta-IN",
  },
  {
    id: "Telugu",
    label: "Telugu",
    nativeHint: "తెలుగు",
    sampleQuestion:
      "UPI cashback vastundi ani PIN enter cheyamantunnaru, idi nijamena?",
    speechLangCode: "te-IN",
  },
  {
    id: "Marathi",
    label: "Marathi",
    nativeHint: "मराठी",
    sampleQuestion:
      "हे लोक केवायसी अपडेट साठी ओटीपी मागत आहेत, खाते बंद होईल म्हणत आहेत.",
    speechLangCode: "mr-IN",
  },
  {
    id: "Bengali",
    label: "Bengali",
    nativeHint: "বাংলা",
    sampleQuestion:
      "ফোনে বলছে আজ বিদ্যুৎ লাইন কেটে দেবে, এখনই পেমেন্ট করতে হবে। এটা কি আসল?",
    speechLangCode: "bn-IN",
  },
  {
    id: "English",
    label: "English",
    nativeHint: "Indian English",
    sampleQuestion:
      "Someone claiming to be Cyber Police says my Aadhaar is in a parcel scam and wants me to stay on video call.",
    speechLangCode: "en-IN",
  },
];

export interface ScamClue {
  clueType: string;
  evidenceQuote: string;
  explanation: string;
}

export interface VoiceAnalysisResult {
  transcriptDetected: string;
  transcribedAudio?: string;
  preferredLanguage: string;
  verdict: "SCAM_ALERT" | "HIGH_CAUTION" | "LIKELY_SAFE";
  verdictLabel: string;
  verdictHeadline: string;
  spokenAnswer: string;
  englishSummary: string;
  scamClues: ScamClue[];
  safeNextSteps: string[];
  helplineAction: string;
}

export interface CallScenario {
  id: string;
  title: string;
  regionContext: string;
  language: SupportedLanguage;
  callerAudioTranscript: string;
  userSpokenQuestion: string;
}

export const CALL_SCENARIOS: CallScenario[] = [
  {
    id: "bank-kyc-hinglish",
    title: "Fake Bank KYC & OTP Urgent Call",
    regionContext: "Bank Impersonation · Hinglish",
    language: "Hinglish",
    callerAudioTranscript:
      "Namaste, main State Bank head office se bol raha hoon. Aapka KYC expire ho gaya hai, 30 minute mein account aur pension freeze ho jayegi. Abhi verify karne ke liye phone pe jo 6-digit OTP aaya hai woh batayein.",
    userSpokenQuestion:
      "Is this bank call genuine? Woh bol rahe hain pension ruk jayegi aur OTP maang rahe hain.",
  },
  {
    id: "kannada-upi-cashback",
    title: "Kannada UPI Refund & PIN Request",
    regionContext: "Merchant QR Trap · Kannada",
    language: "Kannada",
    callerAudioTranscript:
      "Sir, nimma kirana shop QR code ge ₹4,500 government subsidy cashback bandide. Naanu UPI collect request kalsidini, accept maadi nimma 4-digit UPI PIN haaki, ತಕ್ಷಣ ಹಣ ಬರುತ್ತೆ.",
    userSpokenQuestion:
      "Avru OTP matthu UPI PIN kelthidare cashback barutte antha, yen madbeku?",
  },
  {
    id: "tamil-electricity-cut",
    title: "Electricity Disconnection Threat",
    regionContext: "Utility Deadline · Tamil",
    language: "Tamil",
    callerAudioTranscript:
      "TNEB billing department-la irundhu pesurom. Last month bill update aagala, innaiku night 9 manikku unga veettu current cut aagum. Immediate-aa AnyDesk app download panni ₹10 pay pannunga.",
    userSpokenQuestion:
      "Innaiku night current cut aagum nu solli app install panna solranga, idhu nijam ah?",
  },
  {
    id: "digital-arrest-english",
    title: "Fake Police / Digital Arrest Threat",
    regionContext: "TRAI & Police Impersonation · English",
    language: "English",
    callerAudioTranscript:
      "This is automated alert from Telecom Authority and Mumbai Crime Branch. A FedEx parcel with illegal items is linked to your Aadhaar. Do not disconnect or tell your family; transfer ₹50,000 to RBI verification account to avoid arrest.",
    userSpokenQuestion:
      "They say I am under digital arrest and cannot tell my son. Should I stay on the call?",
  },
];
