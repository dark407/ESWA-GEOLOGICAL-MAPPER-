/**
 * Reliable browser & Electron/WebView download helpers.
 * Appends anchor to document.body and defers URL.revokeObjectURL so async
 * Chromium/WebView downloads never fail due to detached anchors or early revocation.
 */

export function sanitizeDownloadFilename(filename: string, fallback = 'eswa-export'): string {
  const cleaned = (filename || fallback)
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .trim();
  return cleaned.length > 0 ? cleaned : fallback;
}

export function triggerSafeBlobDownload(blob: Blob, filename: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return false;
  let url = '';
  try {
    url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeDownloadFilename(filename);
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      try {
        if (a.parentNode) a.parentNode.removeChild(a);
      } catch {
        // ignore DOM cleanup errors
      }
    }, 500);
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore revoke errors
      }
    }, 30000);
    return true;
  } catch {
    if (url) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
    return false;
  }
}

export function triggerSafeTextDownload(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8'
): boolean {
  const blob = new Blob([content], { type: mimeType });
  return triggerSafeBlobDownload(blob, filename);
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/^data:([^;,]+)/i);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const isBase64 = /;base64/i.test(header);
    if (isBase64) {
      const byteStr = atob(body);
      const len = byteStr.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = byteStr.charCodeAt(i);
      }
      return new Blob([bytes], { type: mime });
    }
    return new Blob([decodeURIComponent(body)], { type: mime });
  } catch {
    return null;
  }
}

export function triggerSafeDataUrlDownload(dataUrl: string, filename: string): boolean {
  if (!dataUrl || typeof document === 'undefined') return false;
  if (dataUrl.startsWith('data:')) {
    const blob = dataUrlToBlob(dataUrl);
    if (blob) {
      return triggerSafeBlobDownload(blob, filename);
    }
  }
  try {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = sanitizeDownloadFilename(filename);
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      try {
        if (a.parentNode) a.parentNode.removeChild(a);
      } catch {
        // ignore
      }
    }, 500);
    return true;
  } catch {
    return false;
  }
}

export function triggerSafeCanvasPngDownload(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(triggerSafeBlobDownload(blob, filename));
              return;
            }
            try {
              const dataUrl = canvas.toDataURL('image/png');
              resolve(triggerSafeDataUrlDownload(dataUrl, filename));
            } catch {
              resolve(false);
            }
          },
          'image/png'
        );
        return;
      }
      const dataUrl = canvas.toDataURL('image/png');
      resolve(triggerSafeDataUrlDownload(dataUrl, filename));
    } catch {
      resolve(false);
    }
  });
}
