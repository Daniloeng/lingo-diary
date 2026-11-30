import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, getDictionary, isLocale, LOCALES } from "@/lib/i18n/dictionaries";
import { isLevel, isTheme, LEVELS, parseLocale, parseTheme } from "@/lib/prefs";

describe("dictionaries", () => {
  it("has the same keys in Portuguese and English", () => {
    const pt = getDictionary("pt");
    const en = getDictionary("en");
    expect(Object.keys(en).sort()).toEqual(Object.keys(pt).sort());
  });

  it("has no empty text", () => {
    for (const locale of LOCALES) {
      for (const [key, value] of Object.entries(getDictionary(locale))) {
        if (typeof value === "string") expect(value, `${locale}.${key}`).not.toBe("");
      }
    }
  });

  it("greets by name and without one", () => {
    expect(getDictionary("pt").hello("Ana")).toBe("Olá, Ana");
    expect(getDictionary("pt").hello("")).toBe("Olá!");
    expect(getDictionary("en").hello("Ana")).toBe("Hi, Ana");
    expect(getDictionary("en").hello("")).toBe("Hi!");
  });

  it("falls back to Portuguese for an unknown locale", () => {
    expect(getDictionary("xx" as never)).toBe(getDictionary(DEFAULT_LOCALE));
  });

  it("recognises locales", () => {
    expect(isLocale("pt")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("es")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("prefs", () => {
  it("parses the language cookie with a Portuguese default", () => {
    expect(parseLocale("en")).toBe("en");
    expect(parseLocale("pt")).toBe("pt");
    expect(parseLocale("fr")).toBe("pt");
    expect(parseLocale(undefined)).toBe("pt");
  });

  it("parses the theme cookie, null meaning the device setting", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("blue")).toBeNull();
    expect(parseTheme(undefined)).toBeNull();
    expect(isTheme("dark")).toBe(true);
    expect(isTheme(1)).toBe(false);
  });

  it("knows the six CEFR levels", () => {
    expect(LEVELS).toEqual(["A1", "A2", "B1", "B2", "C1", "C2"]);
    expect(isLevel("B2")).toBe(true);
    expect(isLevel("D1")).toBe(false);
    expect(isLevel(null)).toBe(false);
  });
});

describe("phase 2 texts", () => {
  it.each(["pt", "en"] as const)("formats counts and answers in %s", (locale) => {
    const t = getDictionary(locale);
    expect(t.words(1)).not.toBe(t.words(2));
    expect(t.minutes(3)).toBe("3 min");
    expect(t.wrongAnswer("Maria")).toContain("Maria");
    expect(t.score(1, 2)).toMatch(/1.*2/);
  });
});
