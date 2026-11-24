export type RecordData = Record<string, any>;
let token = sessionStorage.getItem('bus-token') || '';
export function setToken(value: string) {
  token = value;
  if (value) {
    sessionStorage.setItem('bus-token', value);
  }
  else {
    sessionStorage.removeItem('bus-token');
  }
}

export async function api(path: string, method = 'GET', body?: unknown) {
  const response = await fetch('/api/v1/' + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (response.status === 204) {
    return null;
  }
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401 && path !== 'auth/login') {
      setToken('');
      window.dispatchEvent(new Event('session-expired'));
    }
    throw new Error(data.message || 'Request failed.');
  }
  return data;
}
