export interface Lang {
  code: string;
  name: string;
  rtl?: boolean;
}

export const LANGS: Lang[] = [
  { code: "en", name: "English" },
  { code: "hi", name: "Hindi" },
  { code: "fr", name: "French" },
  { code: "es", name: "Spanish" },
  { code: "ja", name: "Japanese" },
  { code: "ar", name: "Arabic", rtl: true },
  { code: "ru", name: "Russian" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "ko", name: "Korean" },
  { code: "pt", name: "Portuguese" },
  { code: "zh-CN", name: "Chinese" },
  { code: "tr", name: "Turkish" },
  { code: "nl", name: "Dutch" },
  { code: "pl", name: "Polish" },
  { code: "sv", name: "Swedish" },
  { code: "el", name: "Greek" },
  { code: "he", name: "Hebrew", rtl: true },
  { code: "th", name: "Thai" },
  { code: "vi", name: "Vietnamese" },
  { code: "id", name: "Indonesian" },
  { code: "bn", name: "Bengali" },
  { code: "ta", name: "Tamil" },
  { code: "te", name: "Telugu" },
  { code: "ur", name: "Urdu", rtl: true },
  { code: "fa", name: "Persian", rtl: true },
  { code: "uk", name: "Ukrainian" },
  { code: "cs", name: "Czech" },
  { code: "ro", name: "Romanian" },
  { code: "hu", name: "Hungarian" },
  { code: "fi", name: "Finnish" },
  { code: "no", name: "Norwegian" },
  { code: "da", name: "Danish" },
  { code: "sw", name: "Swahili" },
  { code: "tl", name: "Filipino" },
  { code: "ms", name: "Malay" },
  { code: "mr", name: "Marathi" },
  { code: "gu", name: "Gujarati" },
  { code: "pa", name: "Punjabi" },
  { code: "la", name: "Latin" },
  { code: "ga", name: "Irish" },
  { code: "cy", name: "Welsh" },
  { code: "ca", name: "Catalan" },
  { code: "hr", name: "Croatian" },
  { code: "bg", name: "Bulgarian" },
  { code: "sr", name: "Serbian" },
  { code: "is", name: "Icelandic" },
  { code: "af", name: "Afrikaans" },
];

const PRESETS: Record<string, string[]> = {
  "i love you": [
    "I love you", "मैं तुमसे प्यार करता हूँ", "Je t'aime", "Te quiero", "愛してる", "أحبك", "Я тебя люблю", "Ich liebe dich",
    "Ti amo", "사랑해요", "Eu te amo", "我爱你", "Seni seviyorum", "Ik hou van je", "Kocham cię", "Jag älskar dig",
    "Σ' αγαπώ", "אני אוהב אותך", "ฉันรักเธอ", "Anh yêu em", "Aku cinta kamu", "আমি তোমাকে ভালোবাসি", "நான் உன்னை காதலிக்கிறேன்",
    "నేను నిన్ను ప్రేమిస్తున్నాను", "مجھے تم سے محبت ہے", "دوستت دارم", "Я тебе кохаю", "Miluji tě", "Te iubesc", "Szeretlek",
    "Rakastan sinua", "Jeg elsker deg", "Jeg elsker dig", "Nakupenda", "Mahal kita", "Saya cintakan awak", "मी तुझ्यावर प्रेम करतो",
    "હું તને પ્રેમ કરું છું", "ਮੈਂ ਤੈਨੂੰ ਪਿਆਰ ਕਰਦਾ ਹਾਂ", "Te amo", "Tá grá agam duit", "Dwi'n dy garu di", "T'estimo", "Volim te",
    "Обичам те", "Волим те", "Ég elska þig", "Ek is lief vir jou",
  ],
  "thank you": [
    "Thank you", "धन्यवाद", "Merci", "Gracias", "ありがとう", "شكرا لك", "Спасибо", "Danke", "Grazie", "감사합니다", "Obrigado", "谢谢",
    "Teşekkür ederim", "Dank je", "Dziękuję", "Tack", "Ευχαριστώ", "תודה", "ขอบคุณ", "Cảm ơn", "Terima kasih", "ধন্যবাদ", "நன்றி",
    "ధన్యవాదాలు", "شکریہ", "ممنون", "Дякую", "Děkuji", "Mulțumesc", "Köszönöm", "Kiitos", "Takk", "Tak", "Asante", "Salamat",
    "Terima kasih", "धन्यवाद", "આભાર", "ਧੰਨਵਾਦ", "Gratias tibi ago", "Go raibh maith agat", "Diolch", "Gràcies", "Hvala", "Благодаря",
    "Хвала", "Takk", "Dankie",
  ],
  hello: [
    "Hello", "नमस्ते", "Bonjour", "Hola", "こんにちは", "مرحبا", "Привет", "Hallo", "Ciao", "안녕하세요", "Olá", "你好", "Merhaba", "Hallo",
    "Cześć", "Hej", "Γειά σου", "שלום", "สวัสดี", "Xin chào", "Halo", "নমস্কার", "வணக்கம்", "నమస్కారం", "السلام علیکم", "سلام", "Привіт",
    "Ahoj", "Salut", "Szia", "Hei", "Hei", "Hej", "Habari", "Kumusta", "Helo", "नमस्कार", "નમસ્તે", "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "Salve", "Dia duit",
    "Helo", "Hola", "Bok", "Здравей", "Здраво", "Halló", "Hallo",
  ],
};

const cache = new Map<string, string[]>();

const normalize = (t: string) => t.trim().toLowerCase().replace(/[.!?,;:'"]+/g, "").replace(/\s+/g, " ");

async function fetchJson(url: string, ms: number) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctl.signal });
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function translateOne(text: string, code: string): Promise<string | null> {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${code}&dt=t&q=${encodeURIComponent(text)}`;
    const data = await fetchJson(url, 7000);
    const out = (data[0] as [string][]).map((s) => s[0]).join("");
    if (out) return out;
  } catch {
    /* fall through to secondary provider */
  }
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|${code}`;
    const data = await fetchJson(url, 7000);
    const out = String(data?.responseData?.translatedText ?? "");
    if (data?.responseStatus === 200 && out && !/MYMEMORY WARNING/i.test(out)) return out;
  } catch {
    /* give up on this language */
  }
  return null;
}

export interface TranslateHandle {
  cancel: () => void;
}

export function translateAll(
  text: string,
  onUpdate: (texts: string[], done: number, total: number) => void,
): TranslateHandle {
  let cancelled = false;
  const clean = text.trim() || "I love you";
  const key = normalize(clean);
  const hit = cache.get(key) ?? PRESETS[key];
  if (hit) {
    queueMicrotask(() => !cancelled && onUpdate(hit.slice(), LANGS.length, LANGS.length));
    return { cancel: () => (cancelled = true) };
  }

  const out = LANGS.map(() => clean);
  let done = 1;
  let next = 1;
  onUpdate(out.slice(), done, LANGS.length);

  const worker = async () => {
    while (!cancelled && next < LANGS.length) {
      const i = next++;
      const res = await translateOne(clean, LANGS[i].code);
      if (cancelled) return;
      if (res) out[i] = res;
      done++;
      onUpdate(out.slice(), done, LANGS.length);
    }
  };

  Promise.all(Array.from({ length: 6 }, worker)).then(() => {
    if (!cancelled) cache.set(key, out.slice());
  });

  return { cancel: () => (cancelled = true) };
}
