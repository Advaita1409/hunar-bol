"""Rules-based understanding of a spoken job request (works with no keys).

Handles Hinglish / Devanagari / English for: trade, area, time, budget. Returns the fields it is
not sure about as `missing`, so the assistant can ask one clarifying question at a time.
"""
import re

TRADES = {
    "electrician": ["electrician", "bijli", "बिजली", "wiring", "light", "fan", "switch", "इलेक्ट्रीशियन"],
    "plumber": ["plumber", "nal", "नल", "pipe", "tap", "leak", "tanki", "प्लंबर", "पाइप"],
    "carpenter": ["carpenter", "badhai", "बढ़ई", "furniture", "darwaza", "door", "kursi", "almari"],
    "painter": ["painter", "paint", "rang", "पेंट", "रंग", "putty", "safedi"],
    "mason": ["mason", "mistri", "मिस्त्री", "raj mistri", "plaster", "tile", "deewar", "construction", "chinai"],
    "mechanic": ["mechanic", "मैकेनिक", "bike", "gaadi", "car", "scooter", "puncture"],
    "technician": ["technician", "ac", "fridge", "washing machine", "ro", "repair", "टेक्नीशियन"],
    "cleaner": ["cleaner", "safai", "सफाई", "cleaning", "jhadu"],
    "driver": ["driver", "ड्राइवर", "chalak"],
}

TIME_WORDS = {
    "today": ["aaj", "आज", "today", "abhi", "अभी", "turant"],
    "tomorrow": ["kal", "कल", "tomorrow"],
    "day_after": ["parson", "परसों", "day after"],
}
PART_WORDS = {"morning": ["subah", "सुबह", "morning"], "afternoon": ["dopahar", "दोपहर", "afternoon"], "evening": ["shaam", "शाम", "evening"]}

NUM_WORDS = {
    "sau": 100, "सौ": 100, "hazaar": 1000, "hazar": 1000, "हज़ार": 1000, "हजार": 1000,
    "ek": 1, "do": 2, "teen": 3, "char": 4, "chaar": 4, "paanch": 5, "panch": 5, "chhe": 6, "saat": 7, "aath": 8, "nau": 9, "das": 10,
    "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10,
    "dedh": 1.5, "dhai": 2.5, "dhaai": 2.5,
}

AREA_RE = re.compile(r"([A-Za-zऀ-ॿ]+(?:\s[A-Za-zऀ-ॿ]+)?)\s+(?:mein|me|में|mai)\b", re.I)
AREA_EN_RE = re.compile(r"\b(?:in|at|near)\s+([A-Z][A-Za-z]+(?:\s[A-Z][A-Za-z]+)?)")
STOP_AREA = {"ghar", "घर", "kaam", "time", "subah", "shaam", "kal", "aaj", "jaldi"}


def _budget(text: str) -> int | None:
    t = text.lower().replace(",", "")
    m = re.search(r"(?:₹|rs\.?|rupaye|rupees|रुपये)?\s*(\d{2,6})\s*(?:₹|rs|rupaye|rupees|रुपये|tak|तक)?", t)
    if m:
        return int(m.group(1))
    words = re.findall(r"[a-zऀ-ॿ]+", t)
    total, cur = 0.0, 0.0
    for w in words:
        if w not in NUM_WORDS:
            continue
        v = NUM_WORDS[w]
        if v >= 100:
            cur = (cur or 1) * v
            total += cur
            cur = 0
        else:
            cur = v
    return int(total) if total >= 50 else None


def understand_job(text: str) -> dict:
    low = text.lower()
    trade = next((k for k, words in TRADES.items() if any(re.search(rf"(?<![a-z]){re.escape(w)}(?![a-z])", low) for w in words)), None)
    when = next((k for k, words in TIME_WORDS.items() if any(w in low.split() or w in text for w in words)), None)
    part = next((k for k, words in PART_WORDS.items() if any(w in low for w in words)), None)
    area = None
    m = AREA_RE.search(text) or AREA_EN_RE.search(text)
    if m:
        cand = m.group(1).strip()
        last = cand.split()[-1]
        if last.lower() not in STOP_AREA:
            area = cand if cand.split()[0].lower() not in STOP_AREA else last
    budget = _budget(text)
    missing = [f for f, v in (("trade", trade), ("area", area), ("when", when)) if not v]
    return {
        "trade": trade,
        "area": area,
        "when": when,
        "part_of_day": part,
        "budget": budget,
        "title": f"{trade.title() if trade else 'Kaam'}{' in ' + area if area else ''}",
        "missing": missing,
    }


QUESTIONS = {
    "hi": {
        "trade": "किस काम के लिए कारीगर चाहिए? जैसे इलेक्ट्रीशियन, प्लंबर, मिस्त्री।",
        "area": "काम किस जगह है? मोहल्ला या इलाका बताइए।",
        "when": "कब चाहिए? आज, कल, या परसों?",
        "confirm": "ठीक है: {title}, {when}{budget}। डाल दूँ? हाँ या ना बोलिए।",
    },
    "hinglish": {
        "trade": "Kis kaam ke liye karigar chahiye? Jaise electrician, plumber, mistri.",
        "area": "Kaam kis jagah hai? Mohalla ya area bataiye.",
        "when": "Kab chahiye? Aaj, kal, ya kisi aur din?",
        "confirm": "Theek hai: {title}, {when}{budget}. Post kar doon? Haan ya na boliye.",
    },
    "en": {
        "trade": "What kind of worker do you need? For example electrician, plumber or mason.",
        "area": "Where is the job? Tell me the area.",
        "when": "When do you need them? Today, tomorrow or another day?",
        "confirm": "Okay: {title}, {when}{budget}. Shall I post it? Say yes or no.",
    },
}
WHEN_LABEL = {"hi": {"today": "आज", "tomorrow": "कल", "day_after": "परसों"}, "hinglish": {"today": "aaj", "tomorrow": "kal", "day_after": "parson"}, "en": {"today": "today", "tomorrow": "tomorrow", "day_after": "day after tomorrow"}}


TRADE_HI = {
    "electrician": "इलेक्ट्रीशियन", "plumber": "प्लंबर", "carpenter": "बढ़ई", "painter": "पेंटर", "mason": "राज मिस्त्री",
    "mechanic": "मैकेनिक", "technician": "टेक्नीशियन", "cleaner": "सफ़ाई कर्मी", "driver": "ड्राइवर",
}


_I18N_PATH = __import__("pathlib").Path(__file__).with_name("nlu_i18n.json")
I18N: dict = __import__("json").loads(_I18N_PATH.read_text()) if _I18N_PATH.exists() else {}
for _code, _d in I18N.items():
    QUESTIONS[_code] = {k: _d[k] for k in ("trade", "area", "when", "confirm")}
    WHEN_LABEL[_code] = {k: _d[k] for k in ("today", "tomorrow", "day_after")}


def spoken_title(parsed: dict, lang: str) -> str:
    trade, area = parsed.get("trade") or "", parsed.get("area") or ""
    if lang in I18N:
        d = I18N[lang]
        t = d.get(trade, trade)
        return d["in_area"].format(trade=t, area=area) if area else t
    if lang == "hi":
        return f"{area + ' में ' if area else ''}{TRADE_HI.get(trade, trade)}"
    if lang == "hinglish":
        return f"{area + ' mein ' if area else ''}{trade}"
    return f"{trade}{' in ' + area if area else ''}"


def next_question(parsed: dict, lang: str = "hi") -> str:
    q = QUESTIONS.get(lang, QUESTIONS["en"])
    if parsed["missing"]:
        return q[parsed["missing"][0]]
    budget = f", ₹{parsed['budget']}" if parsed.get("budget") else ""
    wl = WHEN_LABEL.get(lang, WHEN_LABEL["en"]).get(parsed["when"] or "", "")
    return q["confirm"].format(title=spoken_title(parsed, lang), when=wl, budget=budget)
