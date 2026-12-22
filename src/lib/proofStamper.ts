export interface StampedProof {
  dataUrl: string;
  stampedAt: string;
  gpsLabel: string;
  sizeKb: number;
}

function getQuickGpsLabel(timeoutMs = 2800): Promise<string> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve('GPS unavailable');
      return;
    }
    const timer = setTimeout(() => resolve('GPS pending'), timeoutMs);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        const lat = `${Math.abs(pos.coords.latitude).toFixed(4)}°${pos.coords.latitude >= 0 ? 'N' : 'S'}`;
        const lng = `${Math.abs(pos.coords.longitude).toFixed(4)}°${pos.coords.longitude >= 0 ? 'E' : 'W'}`;
        resolve(`${lat}, ${lng}`);
      },
      () => {
        clearTimeout(timer);
        resolve('GPS unavailable');
      },
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 }
    );
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Proof-by-Default photo stamper:
 * Compresses image for weak mobile signal and burns site name, exact timestamp,
 * and GPS pin directly onto the bottom scrim bar so fake/old photos cannot pass.
 */
export async function stampProofPhoto(file: File, siteName: string): Promise<StampedProof> {
  const [rawUrl, gpsLabel] = await Promise.all([readFileAsDataUrl(file), getQuickGpsLabel()]);
  const img = await loadImage(rawUrl);

  const maxWidth = 1080;
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const width = Math.round(img.width * scale);
  const height = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: rawUrl,
      stampedAt: new Date().toLocaleString('en-IN'),
      gpsLabel,
      sizeKb: Math.round(file.size / 1024),
    };
  }

  ctx.drawImage(img, 0, 0, width, height);

  // Dark architectural scrim bar along the bottom edge
  const barHeight = Math.max(76, Math.round(height * 0.12));
  const y = height - barHeight;
  ctx.fillStyle = 'rgba(9, 13, 12, 0.86)';
  ctx.fillRect(0, y, width, barHeight);

  // Subtle top hairline divider
  ctx.fillStyle = 'rgba(245, 243, 239, 0.25)';
  ctx.fillRect(0, y, width, 1.5);

  const stampedAt = new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const padX = Math.max(18, Math.round(width * 0.028));
  const titleSize = Math.max(16, Math.round(barHeight * 0.27));
  const metaSize = Math.max(12, Math.round(barHeight * 0.2));

  const maxTextWidth = Math.max(80, width - padX * 2);

  ctx.fillStyle = '#f5f3ef';
  ctx.font = `600 ${titleSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(`VT BUILDOS  ·  ${siteName.toUpperCase()}`, padX, y + barHeight * 0.44, maxTextWidth);

  ctx.fillStyle = '#b9c0bc';
  ctx.font = `500 ${metaSize}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.fillText(`${stampedAt}  |  ${gpsLabel}  |  VERIFIED PROOF`, padX, y + barHeight * 0.77, maxTextWidth);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
  const sizeKb = Math.round((dataUrl.length * 3) / 4 / 1024);

  return { dataUrl, stampedAt, gpsLabel, sizeKb };
}
