"""Record wordfreq 3.1.1's answers into test/fixtures.json.

Downloads two Project Gutenberg texts into scripts/corpus/ on first run (cached).
Run: python -I scripts/build_fixtures.py
"""
import json
import random
import re
import urllib.request
from pathlib import Path

from wordfreq import cB_to_freq, iter_wordlist, top_n_list, word_frequency, zipf_frequency
from wordfreq import get_frequency_list
from wordfreq.tokens import lossy_tokenize, tokenize

ROOT = Path(__file__).resolve().parent.parent
CORPUS = ROOT / "scripts" / "corpus"
LISTS = ("small", "large")
BOOKS = {
    "pg1342.txt": "https://www.gutenberg.org/cache/epub/1342/pg1342.txt",  # Pride and Prejudice
    "pg1661.txt": "https://www.gutenberg.org/cache/epub/1661/pg1661.txt",  # Adventures of Sherlock Holmes
}

# ---------------------------------------------------------------- inputs

SPEC_TABLE = ["THE", "won't", "I'm", "y'all", "O'Hare", "o'clock", "ice-cream", "rock 'n' roll",
              "U.S.A.", "café", "😀", "1,234", "10th", "covid-19", "&"]

# Single stress items (looked up and tokenized individually in the "edge" set).
STRESS_ITEMS = [
    # URLs, emails, handles, hashtags
    "https://example.com/path?q=1", "http://www.wikipedia.org", "www.google.com", "example.com",
    "foo@example.com", "info@", "@s", "l@s", "@user", "@the", "#hashtag", "#1", "#TBT",
    # emoji
    "😀", "👍", "👍🏽", "👨‍👩‍👧", "👩🏿‍💻", "🇺🇸", "🇬🇧", "🏳️‍🌈", "❤️", "❤", "☺", "✨✨", "😀😀😀", "😀word",
    # numbers
    "1,000", "1,000,000", "3.14", "0.5", ".5", "1.", "1066", "1922", "2022", "2045", "2100",
    "10th", "1st", "2nd", "3rd", "21st", "100%", "50%", "$100", "$5.99", "€20", "£5", "¥1000",
    "10:30", "3:45pm", "12:00", "9am", "24/7", "1/2", "½", "²", "³", "¹⁰", "007", "1e5",
    # quotes and apostrophes
    "don’t", "don't", "don‘t", "donʼt", "don‛t", "“hello”", "‘quoted’", "\"word\"", "'word'",
    "y'all", "y’all", "o'clock", "o’clock", "rock 'n' roll", "rock ’n’ roll", "O'Hare", "O’Hare",
    "l'amour", "d'accord", "qu'il", "l’amour", "can't", "can’t", "it's", "its'", "'tis", "’tis",
    "rock'n'roll", "'n'", "''", "'''", "’", "‘", "“", "”",
    # hyphens, dashes
    "ice-cream", "well-known", "state-of-the-art", "e-mail", "re-enter", "x-ray",
    "—", "–", "word—word", "word–word", "word--word", "-", "--", "‐", "‑", "−",
    # abbreviations
    "U.S.A.", "U.S.", "e.g.", "i.e.", "etc.", "Mr.", "Dr.", "a.m.", "p.m.",
    # accents, ligatures, special letters
    "café", "café", "naïve", "résumé", "Ångström", "über", "façade", "jalapeño", "Zoë",
    "ﬁsh", "ﬂower", "æsthetic", "Œuvre", "ß", "STRASSE", "Straße", "ſ", "ſtate", "µ", "μ", "µm", "Ω", "Ω",
    "ΣΊΣΥΦΟΣ", "Σίσυφος", "ΟΔΟΣ", "ὀδυσσεύς", "İstanbul", "ISTANBUL", "ıstanbul", "Iı", "İi",
    # Unicode digits
    "٢٠٢٢", "२०२२", "１２３", "１２３４", "٣.١٤", "12٣", "௧௨௩", "໑໒", "𝟏𝟐𝟑", "⑫",
    # scripts
    "日本語です", "日本語", "東京", "中文", "汉字", "ひらがな", "カタカナ", "ﾊﾝｶｸ", "ภาษาไทย", "สวัสดีครับ",
    "한국어", "안녕하세요", "Привет", "ПРИВЕТ", "мир", "עברית", "العربية", "हिन्दी", "ελληνικά",
    # invisible / whitespace
    "soft­hyphen", "­", "zero​width", "zero‌non", "zero‍join", "﻿bom", "word⁠joiner",
    "tab\tseparated", "new\nline", "cr\r\nlf", " nbsp ", "　", "a b",
    # misc punctuation
    "&", "&amp;", "...", "…", "!!!", "?!", "(parens)", "[brackets]", "{braces}", "<tag>", "a/b", "a\\b",
    "C++", "C#", "F#", ".NET", "Node.js", "_underscore_", "snake_case", "camelCase", "ALLCAPS", "x", "I", "a",
]

STRESS_SENTENCES = [
    "Visit https://example.com/path?query=1&b=2 for details.",
    "My site is www.example.org and my email is foo.bar@example.com.",
    "Send it to info@ or l@s or @s, whichever works.",
    "Follow @wordfreq and @the_real_user on social media.",
    "Trending now: #hashtag #ThrowbackThursday #1 #2022.",
    "Email me at John.Smith+tag@mail.example.co.uk today.",
    "The URL http://localhost:8080/index.html returned 404.",
    "I love it 😀😀😀 so much!",
    "Great job 👍🏽 everyone.",
    "Family: 👨‍👩‍👧‍👦 on vacation.",
    "The programmer 👩🏿‍💻 fixed the bug.",
    "Flags 🇺🇸 🇬🇧 🇯🇵 🇫🇷 waved.",
    "Pride 🏳️‍🌈 parade ❤️ today.",
    "She said ☺ and left ✨.",
    "Emoji glued😀to words😀here.",
    "There were 1,234 people and 5,678,901 ants.",
    "Pi is approximately 3.14159 and e is 2.71828.",
    "The battle was in 1066, the treaty in 1922.",
    "In 2022 we planned for 2045 and dreamed of 2100.",
    "Years 2019, 2039, 2040 and 1999 are all different.",
    "He finished 10th, she was 1st, they were 2nd and 3rd.",
    "Prices rose 15% and then fell 3.5%.",
    "It costs $100, €20, £5 or ¥1000.",
    "Meet me at 10:30 or 3:45pm, not 12:00.",
    "Open 24/7, 365 days a year.",
    "Half is 1/2 or ½, square is x² and cube is y³.",
    "Agent 007 reported version 1.2.3 of covid-19 data.",
    "Scientific notation like 1e5 or 6.02e23 is common.",
    "Phone: 555-123-4567 or +1 (555) 987-6543.",
    "The number 12345678901234567890 is very long.",
    "Zero 0, one 1, two 2, nine 9.",
    "Version 3.10.4 superseded 3.9.",
    "Coordinates 40.7128° N, 74.0060° W.",
    "She said, “Hello there,” and he replied, ‘Hi.’",
    "Don’t you think it’s time we left?",
    "Y'all should come, y’all really should.",
    "It's five o'clock somewhere, maybe six o’clock.",
    "Rock 'n' roll will never die, rock ’n’ roll forever.",
    "We flew through O'Hare and O’Hare again.",
    "L'amour toujours, d'accord, qu'il pleuve.",
    "The modifier letter donʼt and reversed don‛t look odd.",
    "Can't, won't, shouldn't, wouldn't, couldn't.",
    "I'm sure you're right, we're late, they've gone.",
    "'Tis the season, ’twas the night.",
    "The boys' toys and the girls’ dolls.",
    "He wrote \"quoted\" and 'single' words.",
    "Ice-cream is a well-known state-of-the-art treat.",
    "Re-enter your e-mail for the x-ray results.",
    "Wait—what? Yes–no. Maybe -- perhaps.",
    "The range is 10–20 or 10-20 or 10—20.",
    "Minus −5 and non‑breaking‐hyphen.",
    "The U.S.A. and the U.K. signed it, e.g. last year, i.e. 2021.",
    "Mr. Smith met Dr. Jones at 9 a.m. on Jan. 5th.",
    "Etc. etc. and so on, et al.",
    "The café served naïve résumé jalapeño crêpes.",
    "Ångström and über façade near Zoë's place.",
    "The ﬁsh swam past the ﬂower in the oﬃce.",
    "Æsthetic Œuvre of the encyclopædia.",
    "The ſtate of the Congreſs is ſtrong.",
    "The size is 5 µm, not 5 μm.",
    "Resistance in Ω or Ω units.",
    "ΣΊΣΥΦΟΣ and Σίσυφος and ΟΔΟΣ are Greek.",
    "Ὀδυσσεύς sailed home.",
    "İstanbul and ISTANBUL and ıstanbul differ in Turkish.",
    "Straße and STRASSE and ß are German.",
    "Arabic-Indic ٢٠٢٢ and Devanagari २०२२ and fullwidth １２３.",
    "Mixed digits 12٣ and math 𝟏𝟐𝟑 and circled ⑫.",
    "Tamil ௧௨௩ and Lao ໑໒ digits.",
    "Japanese: 日本語です。東京に行きました。",
    "Chinese: 我喜欢学习中文。",
    "Thai: ภาษาไทยง่ายมาก สวัสดีครับ",
    "Korean: 한국어를 공부합니다. 안녕하세요!",
    "Russian: Привет, мир! Как дела?",
    "Hebrew עברית and Arabic العربية mixed in.",
    "Hindi हिन्दी भाषा is spoken widely.",
    "Half-width ﾊﾝｶｸ katakana and ひらがな.",
    "Soft­hyphen and zero​width space.",
    "Zero‌width non-joiner and zero‍width joiner.",
    "﻿This sentence starts with a BOM.",
    "Word⁠joiner in the middle.",
    "Tabs\there\tand\tthere.",
    "Lines\nbroken\nhere.",
    "Windows\r\nline endings\r\nhere.",
    "Non breaking spaces here.",
    "Ideographic　space here.",
    "Line separator and paragraph separator.",
    "C++ and C# and F# and .NET and Node.js.",
    "snake_case and camelCase and ALLCAPS and _private_.",
    "Ellipsis… and three dots... and !!! and ?!",
    "Brackets (like this) [and this] {and this} <and this>.",
    "Slashes a/b and backslashes a\\b.",
    "AT&T and Q&A and R&D and &amp; entities.",
    "Ampersand & alone.",
    "THE QUICK BROWN FOX JUMPS OVER THE LAZY DOG.",
    "the quick brown fox jumps over the lazy dog",
    "The Quick Brown Fox Jumps Over The Lazy Dog.",
    "A",
    "I",
    "'",
    "...",
    "😀",
    "1,234",
    "Hello, world!",
    "What's up? Nothing much. You?",
    "He said: \"I'll be back.\"",
    "It was the best of times; it was the worst of times.",
    "Numbers like 1,000.50 and 1.000,50 vary by locale.",
    "Leading zeros 0001 and 00.5 and 007.",
    "Ordinals 21st 22nd 23rd 101st 1000th.",
    "Decades: the 1990s, the '90s, the ’80s.",
    "Temperature 98.6°F or 37°C.",
    "Scores 3-2 and 10-0 and 2:1.",
    "IPv4 192.168.0.1 and IPv6 ::1.",
    "File names: report_2022.pdf and data-v2.csv.",
    "Model numbers: iPhone14, A4, B-52, F-16, R2-D2, C-3PO.",
    "Chemical H2O and CO2 and C6H12O6.",
    "Covid-19 and COVID-19 and covid19 spread.",
    "Mp3 and mp4 and 4K and 1080p and 5G.",
    "The year 1000 and 2200 and 9999 and 0000.",
    "Hash #42 and issue #1234 and #rust.",
    "Handles @alice @bob_99 @Charlie.",
    "Weird @ alone and @@ double and a@b.",
    "Mixed: café😀naïve 1,234 don’t U.S.A. 10th.",
    "Repeated punctuation!!!??? and dashes---here.",
    "Quotes inside words: rock'n'roll and ma'am.",
    "French: c'est l'été, j'ai faim, qu'est-ce que c'est?",
    "Italian: dell'arte, l'uomo, un'altra.",
    "Irish: O'Brien, O'Connor, Ó Súilleabháin.",
    "Dutch: 's-Hertogenbosch and 't Hooft.",
    "Hawaiian: Hawaiʻi and Oʻahu.",
    "Spanish: ¿Dónde está? ¡Aquí!",
    "German: Größe, Mädchen, Übung.",
    "Polish: Łódź, Kraków, źdźbło.",
    "Czech: příliš žluťoučký kůň.",
    "Vietnamese: Tiếng Việt có dấu.",
    "Icelandic: Þórður and Ðoð.",
    "Turkish: Iğdır, şehir, çocuk, ılık.",
    "Greek final sigma: ΟΔΥΣΣΕΥΣ ΚΑΙ ΣΙΣΥΦΟΣ.",
    "Lithuanian: Įėjimas.",
    "Armenian: Հայերեն.",
    "Georgian: ქართული.",
    "Ethiopic: አማርኛ.",
    "Cherokee: ᏣᎳᎩ.",
    "Combining: é à ö ñ.",
    "Decomposed café vs composed café.",
    "Superscripts x¹⁰ and subscripts H₂O.",
    "Roman numerals Ⅻ and ⅳ.",
    "Fractions ¼ ½ ¾ ⅓.",
    "Math symbols ∑ ∫ √ ∞ ≠ ≤.",
    "Currency ₹ ₩ ₽ ₿ ¢.",
    "Arrows → ← ↑ ↓ and bullets • ·.",
    "Box drawing ─│┌┐ and blocks █▓.",
    "Dingbats ✓ ✗ ★ ☆ ♥.",
    "Musical ♪ ♫ and chess ♔ ♕.",
    "Playing cards 🂡 and mahjong 🀄.",
    "Keycap 1️⃣ and #️⃣.",
    "Variation selectors: ☺︎ vs ☺️.",
    "Skin tones 👋🏻 👋🏼 👋🏽 👋🏾 👋🏿.",
    "Kiss 👩‍❤️‍💋‍👨 and couple.",
    "Subdivision flag 🏴󠁧󠁢󠁳󠁣󠁴󠁿 Scotland.",
    "Regional indicator alone 🇦 and pair 🇦🇺.",
    "Emoji 1⃣ with keycap only.",
    "Text with 😀, punctuation; and 'quotes'.",
    "word",
    "Hello",
    "HELLO",
    "hello",
    "can't stop won't stop",
    "a b c d e f g",
    "x y z",
    "the the the the",
    "of and to in",
    "Supercalifragilisticexpialidocious is a word.",
    "Antidisestablishmentarianism is long.",
    "Pneumonoultramicroscopicsilicovolcanoconiosis too.",
    "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch station.",
    "A sentence with    multiple     spaces.",
    "   Leading and trailing spaces   ",
    "Trailing newline\n",
    "\tLeading tab",
    "Mixed\t\n\r whitespace\u000b\u000c here.",
    "Number then word: 5apples and 3oranges.",
    "Word then number: apples5 and oranges3.",
    "Decimal comma 3,14 and thousands 1.234.567.",
    "Negative -5 and positive +5 and ±5.",
    "Percent 99.9% and per mille 5‰.",
    "Time 23:59:59 and date 2022-12-31.",
    "ISO 2022-01-01T00:00:00Z timestamp.",
    "US date 12/31/2022 and EU date 31.12.2022.",
    "Range 1990-2000 and 1990–2000.",
    "Ratio 16:9 and 4:3.",
    "Version v1.0.0-beta+build.123.",
    "Hex 0xFF and binary 0b1010.",
    "Large 1,000,000,000,000 and small 0.000001.",
    "Unicode digits in words: abc٢٠def and x१२y.",
    "Fullwidth letters ＡＢＣ and ａｂｃ.",
    "Circled letters Ⓐ ⓑ and parenthesized ⒜.",
    "Mathematical bold 𝐀𝐁𝐂 and italic 𝑎𝑏𝑐.",
    "Small caps ᴀʙᴄ and modifier ᵃᵇᶜ.",
    "Dotless i ı and dotted İ in English text.",
    "Kelvin sign K and Angstrom sign Å.",
    "Long s ſ in ſuch words as poſſible.",
    "Micro µ versus Greek mu μ in µs.",
    "Ligature ﬀ ﬃ ﬄ ﬅ ﬆ in oﬀice.",
]

SPECIAL_EDGE = ["", " ", "   ", "\t", "\n", "'", "’", "​", "­", "-", "."]
MIN_WORDS = ["the", "cafe", "xyzzyplugh", "1,234", "", "THE"]
FREQ_MINS = [1e-6, 1e-8, 1.0, 5.0]
ZIPF_MINS = [1.5, 3, 9, -1]


def number_inputs() -> list[str]:
    rng = random.Random(17)
    out = []
    for n in range(1, 21):
        for _ in range(3):
            out.append(str(rng.randint(1, 9)) + "".join(str(rng.randint(0, 9)) for _ in range(n - 1)))
    for d in "0123456789":
        out.append(d)
    out += [str(y) for y in range(1000, 2201, 7)]
    out += ["2019", "2039", "2040", "2018", "2020", "2041", "0000", "9999", "0999"]
    for _ in range(40):
        out.append(f"{rng.randint(0, 9999)}.{rng.randint(0, 99999)}")
    for _ in range(40):
        out.append(f"{rng.randint(1, 999999999):,}")
    out += ["007", "0007", "00", "01", "0.5", ".5", "5.", "1,2", "1,,2", "1..2", "1.2.3", "3.14159",
            "10th", "1st", "2nd", "3rd", "100th", "1990s", "covid-19", "COVID-19", "mp3", "h2o", "4x4",
            "1e5", "1E5", "1e-5", "-5", "+5", "5%", "$5", "10:30", "1/2", "24/7", "1-800-555-1234",
            "1,000.50", "1.000,50", "1,000,000", "12,34,567", "١٢٣", "٢٠٢٢", "٣.١٤", "۱۲۳۴", "२०२२", "१२३",
            "１２３", "２０２２", "１,２３４", "12٣", "2٠22", "२0२2", "１2３", "௧௨௩", "໑໒", "𝟐𝟎𝟐𝟐", "꘡꘢", "߁߂",
            "1" * 400, "9" * 400, "1" * 50 + "." + "2" * 50, "1,000" * 30, "² ³", "²³", "⑫", "½"]
    out = list(dict.fromkeys(out))
    while len(out) < 500:
        k = rng.randint(2, 6)
        s = "".join(rng.choice("0123456789.,") for _ in range(k)).strip(".,")
        if s and s not in out:
            out.append(s)
    return out


def corpus_sentences() -> list[str]:
    CORPUS.mkdir(parents=True, exist_ok=True)
    rng = random.Random(17)
    picked = []
    for name, url in BOOKS.items():
        path = CORPUS / name
        if not path.exists():
            print("downloading", url)
            req = urllib.request.Request(url, headers={"User-Agent": "fixture-builder"})
            with urllib.request.urlopen(req, timeout=60) as r:
                path.write_bytes(r.read())
        text = path.read_text(encoding="utf-8-sig")
        start = re.search(r"\*\*\* ?START OF[^\n]*\n", text)
        end = re.search(r"\*\*\* ?END OF", text)
        assert start and end, f"Gutenberg markers missing in {name}"
        body = re.sub(r"\s+", " ", text[start.end():end.start()])
        sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", body)]
        sents = [s for s in dict.fromkeys(sents) if 4 <= len(s.split()) <= 40]
        picked += rng.sample(sents, 400)
    return picked


# ---------------------------------------------------------------- recording

lookups, tokens, raised = [], [], []


def lookup(set_, list_, text, freq_min=None, zipf_min=None):
    try:
        entry = {"set": set_, "list": list_, "text": text,
                 "freq": word_frequency(text, "en", list_, minimum=freq_min if freq_min is not None else 0.0),
                 "zipf": zipf_frequency(text, "en", list_, minimum=zipf_min if zipf_min is not None else 0.0)}
    except Exception as e:
        raised.append(("lookup", set_, list_, text, freq_min, zipf_min, repr(e)))
        return
    if freq_min is not None:
        entry["freqMin"] = float(freq_min)
    if zipf_min is not None:
        entry["zipfMin"] = float(zipf_min)
    lookups.append(entry)


def tok(set_, text):
    try:
        tokens.append({"set": set_, "text": text, "tokenize": tokenize(text, "en"), "lossy": lossy_tokenize(text, "en")})
    except Exception as e:
        raised.append(("tokens", set_, text, repr(e)))


def main():
    # words
    for lst in LISTS:
        words = list(iter_wordlist("en", lst))
        k = len(words) / 5000
        chosen = dict.fromkeys(words[int(i * k)] for i in range(5000))
        for bucket in get_frequency_list("en", lst):
            if bucket:
                chosen[bucket[0]] = None
                chosen[bucket[-1]] = None
        for w in chosen:
            lookup("words", lst, w)

    # numbers
    for s in number_inputs():
        for lst in LISTS:
            lookup("numbers", lst, s)

    # edge
    edge = list(dict.fromkeys(SPEC_TABLE + STRESS_ITEMS + SPECIAL_EDGE))
    for s in edge:
        for lst in LISTS:
            lookup("edge", lst, s)
        tok("edge", s)
    for w in MIN_WORDS:
        for lst in LISTS:
            for m in FREQ_MINS:
                lookup("edge", lst, w, freq_min=m)
            for m in ZIPF_MINS:
                lookup("edge", lst, w, zipf_min=m)

    # sentences
    sentences = corpus_sentences() + STRESS_SENTENCES
    for s in sentences:
        for lst in LISTS:
            lookup("sentences", lst, s)
        tok("sentences", s)

    # top
    top = []
    for lst in LISTS:
        for n in [0, 1, 3, 10, 100, 1000, 2.5, -1]:
            for ascii_only in (False, True):
                try:
                    top.append({"list": lst, "n": n, "asciiOnly": ascii_only,
                                "result": top_n_list("en", n, lst, ascii_only)})
                except Exception as e:
                    raised.append(("top", lst, n, ascii_only, repr(e)))

    cb = [[i, cB_to_freq(-i)] for i in range(801)]

    out = ROOT / "test" / "fixtures.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump({"version": "wordfreq 3.1.1", "lookups": lookups, "tokens": tokens, "top": top, "cbFreq": cb},
                  f, ensure_ascii=False, allow_nan=False)

    from collections import Counter
    print("sentences:", len(sentences), f"(corpus {len(sentences) - len(STRESS_SENTENCES)}, stress {len(STRESS_SENTENCES)})")
    print("edge inputs:", len(edge), "stress items:", len(STRESS_ITEMS))
    print("lookups:", dict(Counter(f"{e['set']}/{e['list']}" for e in lookups)), "total", len(lookups))
    print("tokens:", dict(Counter(e["set"] for e in tokens)), "top:", len(top), "cbFreq:", len(cb))
    print("raised:", len(raised))
    for r in raised:
        print("  ", r)
    print("size:", out.stat().st_size, "bytes")


main()
