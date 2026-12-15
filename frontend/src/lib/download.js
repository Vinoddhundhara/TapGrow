import api from './api';

/** Fetch a file from an authenticated endpoint and save it with the server's filename. */
export async function downloadFile({ url, method = 'get', data, fallbackName = 'download' }) {
  const res = await api.request({ url, method, data, responseType: 'blob' });
  const cd = res.headers['content-disposition'] || '';
  const name = /filename="?([^";]+)"?/.exec(cd)?.[1] || fallbackName;
  saveBlob(res.data, name);
  return res;
}

export function saveBlob(blob, name) {
  const href = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/** Axios error → readable message (handles JSON errors returned as blobs). */
export async function errorMessage(err, fallback = 'Something went wrong') {
  const d = err?.response?.data;
  if (d instanceof Blob) {
    try { return JSON.parse(await d.text()).message || fallback; } catch { return fallback; }
  }
  return d?.message || err?.message || fallback;
}

/** Build FormData from an object; arrays/objects are JSON-encoded. */
export function toFormData(obj) {
  const fd = new FormData();
  Object.entries(obj).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    if (v instanceof Blob) fd.append(k, v);
    else if (typeof v === 'object') fd.append(k, JSON.stringify(v));
    else fd.append(k, String(v));
  });
  return fd;
}
