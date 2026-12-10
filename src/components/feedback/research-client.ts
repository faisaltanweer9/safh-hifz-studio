const RESEARCH_PID_KEY = "safh_research_pid_v1";

export function getOrCreateParticipantId(): string {
  if (typeof window === "undefined") {
    return "p_ssr";
  }
  try {
    const existing = localStorage.getItem(RESEARCH_PID_KEY);
    if (existing && /^p_[a-z0-9]{6,32}$/i.test(existing)) {
      return existing;
    }
    const bytes = new Uint8Array(6);
    window.crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    const id = `p_${hex}`;
    localStorage.setItem(RESEARCH_PID_KEY, id);
    return id;
  } catch {
    return `p_${Date.now().toString(36)}`;
  }
}

export function createSubmissionIdempotencyKey(prefix: string): string {
  if (typeof window !== "undefined" && typeof window.crypto?.randomUUID === "function") {
    return `${prefix}_${window.crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
