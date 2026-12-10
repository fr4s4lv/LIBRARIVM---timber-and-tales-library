import { describe, expect, it } from "vitest";
import { describeVoice, pickVoice, primaryLang, voicesForLang, voiceSex } from "@/lib/tts/voices";

const voice = (name: string, lang: string, voiceURI = name, localService = true) =>
  ({ name, lang, voiceURI, localService, default: false }) as SpeechSynthesisVoice;

const all = [
  voice("Alice", "it-IT", "com.apple.voice.compact.it-IT.Alice"),
  voice("Alice (Enhanced)", "it-IT", "com.apple.voice.enhanced.it-IT.Alice"),
  voice("Luca (Premium)", "it-IT", "com.apple.voice.premium.it-IT.Luca"),
  voice("Samantha", "en-US", "com.apple.voice.compact.en-US.Samantha"),
  voice("Zarvox", "en-US", "com.apple.speech.synthesis.voice.Zarvox"),
]
  .map(describeVoice)
  .sort((a, b) => b.score - a.score);

describe("voices", () => {
  it("recognises the quality of a voice", () => {
    expect(
      describeVoice(voice("Luca (Premium)", "it-IT", "com.apple.voice.premium.it-IT.Luca")).quality,
    ).toBe("premium");
    expect(
      describeVoice(voice("Alice (Enhanced)", "it-IT", "com.apple.voice.enhanced.it-IT.Alice"))
        .quality,
    ).toBe("enhanced");
    expect(
      describeVoice(voice("Alice", "it-IT", "com.apple.voice.compact.it-IT.Alice")).quality,
    ).toBe("standard");
  });
  it("removes the quality suffix from the name", () => {
    expect(describeVoice(voice("Luca (Premium)", "it-IT")).name).toBe("Luca");
  });
  it("prefers the most natural voice of the language", () => {
    expect(pickVoice(all, "it-IT")?.voice.name).toBe("Luca (Premium)");
    expect(pickVoice(all, "it")?.voice.name).toBe("Luca (Premium)");
  });
  it("keeps the voice the person chose, if it still exists", () => {
    expect(pickVoice(all, "it-IT", "com.apple.voice.compact.it-IT.Alice")?.voice.name).toBe(
      "Alice",
    );
    expect(pickVoice(all, "it-IT", "gone")?.voice.name).toBe("Luca (Premium)");
  });
  it("matches voices by primary language", () => {
    expect(primaryLang("it_IT")).toBe("it");
    expect(voicesForLang(all, "en-GB").map((v) => v.name)).toContain("Samantha");
  });
  it("tells female and male voices apart", () => {
    expect(voiceSex(voice("Alice", "it-IT"))).toBe("female");
    expect(voiceSex(voice("Luca (Premium)", "it-IT"))).toBe("male");
    expect(
      voiceSex(voice("Siri Voice", "it-IT", "com.apple.ttsbundle.siri_male_it-IT_compact")),
    ).toBe("male");
    expect(voiceSex(voice("Qualcuno", "it-IT"))).toBe("unknown");
  });
  it("prefers a voice of the wanted kind, falling back to any", () => {
    expect(pickVoice(all, "it-IT", undefined, "female")?.voice.name).toBe("Alice (Enhanced)");
    expect(pickVoice(all, "it-IT", undefined, "male")?.voice.name).toBe("Luca (Premium)");
    expect(pickVoice(all, "en-US", undefined, "male")?.voice.name).toBe("Samantha");
  });
});
