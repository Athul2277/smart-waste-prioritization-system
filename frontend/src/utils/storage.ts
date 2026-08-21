const TOKEN_KEY = 'smartwaste.token';
const MY_REPORTS_KEY = 'smartwaste.myReportIds';

export function saveToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

/** Citizen submissions are anonymous -- there is no server-side login to
 * scope "my reports" to. Instead we remember the ids of reports this
 * browser has submitted, and the backend's public /reports/track endpoint
 * resolves those ids to status info without exposing anyone else's data. */
export function addMyReportId(id: number) {
  const ids = getMyReportIds();
  if (!ids.includes(id)) {
    ids.unshift(id);
    localStorage.setItem(MY_REPORTS_KEY, JSON.stringify(ids.slice(0, 50)));
  }
}

export function getMyReportIds(): number[] {
  try {
    const raw = localStorage.getItem(MY_REPORTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'number') : [];
  } catch {
    return [];
  }
}
