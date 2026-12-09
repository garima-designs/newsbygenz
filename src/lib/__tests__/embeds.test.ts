import { describe, expect, it } from "vitest";
import { isAllowedEmbedIframeSrc, parseEmbedInput } from "../embeds";

describe("Normalized social & media embed parser", () => {
  it("normalizes all 11 supported platforms safely", () => {
    const cases = [
      {
        input: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        provider: "youtube",
        id: "dQw4w9WgXcQ",
      },
      {
        input: "https://www.youtube.com/shorts/abcDEF12345",
        provider: "youtube",
        id: "abcDEF12345",
      },
      {
        input: "https://www.youtube.com/playlist?list=PL1234567890",
        provider: "youtube",
        id: "PL1234567890",
      },
      {
        input: "https://www.instagram.com/reel/C8xyz12345/?igsh=test",
        provider: "instagram",
        id: "C8xyz12345",
      },
      {
        input: "https://x.com/khabarbygenz/status/1899999999999999999",
        provider: "x",
        id: "1899999999999999999",
      },
      {
        input: "https://www.facebook.com/khabarbygenz/posts/1234567890",
        provider: "facebook",
        id: "posts-1234567890",
      },
      {
        input: "https://www.threads.net/@khabarbygenz/post/C9threadId01",
        provider: "threads",
        id: "C9threadId01",
      },
      {
        input: "https://www.tiktok.com/@creator/video/7321098765432109876",
        provider: "tiktok",
        id: "7321098765432109876",
      },
      {
        input: "https://www.linkedin.com/posts/khabar_news-activity-7200000000000000000-AbCd",
        provider: "linkedin",
        id: "urn:li:activity:7200000000000000000",
      },
      {
        input: "https://www.reddit.com/r/india/comments/1abcde2/youth_turnout/",
        provider: "reddit",
        id: "1abcde2",
      },
      {
        input: "https://open.spotify.com/episode/5xyz1234567890abcdef",
        provider: "spotify",
        id: "5xyz1234567890abcdef",
      },
      {
        input: "https://soundcloud.com/indie-cast/budget-breakdown",
        provider: "soundcloud",
        id: "indie-cast/budget-breakdown",
      },
      {
        input: "https://www.google.com/maps/place/India+Gate/@28.6129,77.2295,15z",
        provider: "google-maps",
        id: "28.6129,77.2295,15z",
      },
    ];

    for (const item of cases) {
      const parsed = parseEmbedInput(item.input);
      expect(parsed).not.toBeNull();
      expect(parsed?.provider).toBe(item.provider);
      expect(parsed?.id).toContain(item.id.slice(0, 8));
      if (parsed?.iframeSrc) {
        expect(isAllowedEmbedIframeSrc(parsed.iframeSrc)).toBe(true);
      }
    }
  });

  it("extracts whitelisted iframe src from raw embed snippet and rejects untrusted/script payloads", () => {
    const ytSnippet =
      '<iframe width="560" height="315" src="https://www.youtube.com/embed/dQw4w9WgXcQ" allowfullscreen></iframe><script>alert(1)</script>';
    const parsedYt = parseEmbedInput(ytSnippet);
    expect(parsedYt?.provider).toBe("youtube");
    expect(parsedYt?.iframeSrc).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");

    const evilIframe = '<iframe src="https://evil-tracker.example.com/steal"></iframe>';
    expect(parseEmbedInput(evilIframe)).toBeNull();
    expect(isAllowedEmbedIframeSrc("https://evil-tracker.example.com/steal")).toBe(false);
    expect(parseEmbedInput("javascript:alert(1)")).toBeNull();
  });
});
