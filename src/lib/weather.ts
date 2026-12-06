// Open-Meteo is free and keyless (no account needed, generous rate limits
// for non-commercial use), which is why it's used here instead of a
// provider that would need an API key we don't have in this environment.
// Only called for weather_dependent outdoor events, and only up to its
// forecast horizon (~16 days) — further out, we show nothing rather than
// a stale or fabricated forecast.

export interface DayForecast {
  date: string; // YYYY-MM-DD
  maxC: number;
  minC: number;
  precipitationProbability: number;
}

export async function fetchDayForecast(lat: number, lng: number, isoDate: string): Promise<DayForecast | null> {
  const targetDate = isoDate.slice(0, 10);
  const daysAhead = Math.ceil((new Date(targetDate).getTime() - Date.now()) / (24 * 3600_000));
  if (daysAhead < 0 || daysAhead > 15) return null; // past, or beyond Open-Meteo's forecast horizon

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lng));
  url.searchParams.set("daily", "precipitation_probability_max,temperature_2m_max,temperature_2m_min");
  url.searchParams.set("timezone", "Asia/Kolkata");
  url.searchParams.set("forecast_days", String(Math.min(16, daysAhead + 1)));

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = await res.json();
    const idx = (data.daily?.time as string[] | undefined)?.indexOf(targetDate) ?? -1;
    if (idx < 0) return null;
    return {
      date: targetDate,
      maxC: data.daily.temperature_2m_max[idx],
      minC: data.daily.temperature_2m_min[idx],
      precipitationProbability: data.daily.precipitation_probability_max[idx],
    };
  } catch {
    return null; // best-effort — a weather lookup failure should never block rendering the event page
  }
}
