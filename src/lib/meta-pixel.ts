export function trackMetaLead(eventId?: string) {
  if (typeof window === "undefined") return;

  const fbq = (
    window as Window & {
      fbq?: (...args: unknown[]) => void;
    }
  ).fbq;

  if (!fbq) return;

  if (eventId) {
    fbq("track", "Lead", {}, { eventID: eventId });
    return;
  }

  fbq("track", "Lead");
}

export function readMetaCookies(): { fbp?: string; fbc?: string } {
  if (typeof document === "undefined") return {};

  const cookies = document.cookie.split(";").map((part) => part.trim());
  const map = Object.fromEntries(
    cookies
      .map((cookie) => cookie.split("="))
      .filter((pair) => pair.length === 2)
      .map(([key, value]) => [key, decodeURIComponent(value)]),
  );

  return {
    fbp: map._fbp,
    fbc: map._fbc,
  };
}
