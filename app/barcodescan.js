// Jumyō Stark Prinzip Mobil – Live-Strichcode (1.226.1, wie PC 1.0.294 „wie bei Yazio“): Kamera läuft in
// einer eigenen Ebene über der App (übersteht das Neuzeichnen), jedes Bild wird nach einem
// EAN-/UPC-Code durchsucht – mit dem eingebauten BarcodeDetector des Browsers, wo es ihn gibt
// (Android/Chrome), sonst mit derselben Rechnung wie am PC (`domain/barcode.ts` über pcdomain.js).
// Offline, nichts verlässt das Gerät. Zwei gleiche Lesungen hintereinander zählen.
import * as D from "./pcdomain.js";

const MAX_WIDTH = 1600;
let layer = null;
let stream = null;
let timer = 0;
let detector = null;
let canvas = null;

async function nativeDetector() {
  if (detector !== null) return detector || null;
  detector = false;
  try {
    if ("BarcodeDetector" in window) {
      const formats = await window.BarcodeDetector.getSupportedFormats();
      const want = ["ean_13", "ean_8", "upc_a", "upc_e"].filter((f) => formats.includes(f));
      if (want.length) detector = new window.BarcodeDetector({ formats: want });
    }
  } catch {
    detector = false;
  }
  return detector || null;
}

/** Strichcode in einem Bild bzw. Videobild (normalisiert auf EAN-13, gültige Prüfziffer) oder null. */
export async function decodeImage(source, width, height) {
  const nd = await nativeDetector();
  if (nd) {
    try {
      const found = await nd.detect(source);
      for (const f of found) {
        const code = D.normalizeEan(String(f.rawValue ?? ""));
        if (D.isValidEan(code)) return code;
      }
    } catch {
      // Rechnung unten
    }
  }
  if (!width || !height) return null;
  const scale = Math.min(1, MAX_WIDTH / width);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  canvas ??= document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  const code = D.decodeBarcode(D.lumaOf(ctx.getImageData(0, 0, w, h).data, w, h), w, h);
  return code ? D.normalizeEan(code) : null;
}

/** Strichcode aus einer gewählten Bilddatei. */
export async function decodeFile(file) {
  const bitmap = await createImageBitmap(file);
  try {
    return await decodeImage(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close?.();
  }
}

export function closeBarcodeScanner() {
  clearInterval(timer);
  timer = 0;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  layer?.remove();
  layer = null;
}

/** Kamera öffnen; `onCode(code)` nach einer sicheren Lesung, `onError(text)` bei Problemen. */
export async function openBarcodeScanner(onCode, onError) {
  closeBarcodeScanner();
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
    });
  } catch (e) {
    const name = e?.name ?? "";
    onError(
      name === "NotAllowedError"
        ? "Der Zugriff auf die Kamera wurde nicht erlaubt (Browser-Einstellungen → Kamera)."
        : name === "NotFoundError"
          ? "Keine Kamera gefunden. Du kannst den Strichcode eintippen."
          : `Die Kamera lässt sich nicht starten: ${e?.message ?? e}`,
    );
    return;
  }
  layer = document.createElement("div");
  layer.className = "bc-layer";
  layer.setAttribute("role", "dialog");
  layer.setAttribute("aria-label", "Strichcode scannen");
  layer.innerHTML = `<div class="bc-view"><video class="bc-video" autoplay playsinline muted></video><div class="bc-frame" aria-hidden="true"></div></div>
    <p class="bc-hint">Strichcode waagerecht in den Rahmen halten – er wird automatisch erkannt.</p>
    <button type="button" class="btn block bc-close">Abbrechen</button>`;
  document.body.append(layer);
  const video = layer.querySelector("video");
  video.srcObject = stream;
  layer.querySelector(".bc-close").addEventListener("click", closeBarcodeScanner);
  let last = null;
  let busy = false;
  timer = setInterval(async () => {
    if (busy || !video || video.readyState < 2) return;
    busy = true;
    try {
      const code = await decodeImage(video, video.videoWidth, video.videoHeight);
      if (code && code === last) {
        closeBarcodeScanner();
        navigator.vibrate?.(60);
        onCode(code);
        return;
      }
      last = code;
    } finally {
      busy = false;
    }
  }, 250);
}
