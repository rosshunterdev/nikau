"""Keyword matching for the catalogue search (SCRUM-169).

Pure functions, no database. Every search word has to be found:
- in the name, anywhere, like the search before SCRUM-169 ("ball" finds "Netball")
- or at the start of a word in the description, provider or tags ("swim" finds
  "swimming", "art" doesn't find "party"). Words of 3 letters or fewer have to be
  the whole word there, so "men" doesn't find "mental".
Capitals, macrons and apostrophes are ignored, and plurals find singulars both ways.
"""

import re
import unicodedata

# Words that say nothing about which activity: joining words, and "activity" itself
SKIP = {
    "a", "an", "and", "at", "for", "in", "of", "on", "or", "the", "to", "with",
    "my", "activity", "activities",
}  # fmt: skip

SHORT = 3  # words this long or shorter must be a whole word in the details

# Words that end like this add "es" for a plural: "bus" to "buses", "lunch" to "lunches".
# Others only add "s", so "notes" gives "note" and never "not".
ADDS_ES = ("s", "x", "z", "ch", "sh", "o")


def plain(text: str) -> str:
    """Lower case, without macrons, accents or apostrophes: "Māra" becomes "mara"."""
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    letters = "".join(c for c in decomposed if not unicodedata.combining(c))
    return letters.replace("'", "").replace("’", "")


def split_words(text: str) -> list[str]:
    return re.findall(r"\w+", plain(text))


def search_words(q: str) -> list[str]:
    """The words to look for, in plain form, without the words in SKIP."""
    return [word for word in split_words(q) if word not in SKIP]


def forms(word: str) -> set[str]:
    """The word and its likely singulars: "families" also gives "family"."""
    found = {word}
    if len(word) >= 5 and word.endswith("ies"):
        found.add(word[:-3] + "y")
    if len(word) >= 5 and word.endswith("es") and word[:-2].endswith(ADDS_ES):
        found.add(word[:-2])
    if len(word) >= 4 and word.endswith("s") and not word.endswith("ss"):
        found.add(word[:-1])
    return found


def all_forms(words: list[str]) -> set[str]:
    return {form for word in words for form in forms(word)}


def in_name(word: str, name_forms: set[str]) -> bool:
    return any(form in name for form in forms(word) for name in name_forms)


def in_details(word: str, detail_forms: set[str]) -> bool:
    for form in forms(word):
        for detail in detail_forms:
            if detail == form or (len(form) > SHORT and detail.startswith(form)):
                return True
    return False


def matches(words: list[str], name: str, details: str) -> bool:
    """True when every search word is in the name or the details (description,
    provider and tags). No words matches anything."""
    name_forms = all_forms(split_words(name))
    detail_forms = all_forms(split_words(details))
    return all(in_name(w, name_forms) or in_details(w, detail_forms) for w in words)
