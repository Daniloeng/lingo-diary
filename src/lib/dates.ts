/** A short day name, like "seg., 30 de nov." or "Mon, Nov 30". Works on the server and in the browser. */
export function formatDay(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "pt" ? "pt-BR" : "en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}
