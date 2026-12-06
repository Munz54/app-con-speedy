import type { ParsedMovement } from './parser';
import { parseReceiptText } from './parser';

export interface ReceiptScanResult {
  rawText: string;
  previewDataUrl: string;
  parsed: ParsedMovement | null;
}

interface NativeOcrResponse {
  text?: string;
  previewDataUrl?: string;
}

declare global {
  interface Window {
    ClarityNative?: {
      processReceiptBase64?: (base64Data: string, mimeType: string, callbackId: string) => void;
      isNotificationAccessEnabled?: () => boolean;
      openNotificationAccessSettings?: () => void;
      consumeCapturedNotifications?: () => string;
      startVoiceRecognition?: () => boolean;
    };
    __clarityOcrCallbacks__?: Record<string, (res: NativeOcrResponse) => void>;
    __clarityOcrResolve__?: (callbackId: string, res: NativeOcrResponse) => void;
  }
}

if (typeof window !== 'undefined' && !window.__clarityOcrResolve__) {
  window.__clarityOcrCallbacks__ = {};
  window.__clarityOcrResolve__ = (callbackId: string, res: NativeOcrResponse) => {
    const cb = window.__clarityOcrCallbacks__?.[callbackId];
    if (cb) {
      delete window.__clarityOcrCallbacks__![callbackId];
      cb(res || {});
    }
  };
}

function fileToBase64DataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

function callAndroidNativeOcr(base64NoPrefix: string, mimeType: string): Promise<NativeOcrResponse | null> {
  if (typeof window === 'undefined' || !window.ClarityNative?.processReceiptBase64) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const id = 'ocr_' + Date.now() + '_' + Math.random().toString(36).slice(2);
    const timeout = window.setTimeout(() => {
      if (window.__clarityOcrCallbacks__?.[id]) {
        delete window.__clarityOcrCallbacks__[id];
        resolve(null);
      }
    }, 12000);

    window.__clarityOcrCallbacks__ = window.__clarityOcrCallbacks__ || {};
    window.__clarityOcrCallbacks__[id] = (res) => {
      window.clearTimeout(timeout);
      resolve(res);
    };

    try {
      window.ClarityNative!.processReceiptBase64!(base64NoPrefix, mimeType, id);
    } catch {
      window.clearTimeout(timeout);
      delete window.__clarityOcrCallbacks__[id];
      resolve(null);
    }
  });
}

async function extractPdfInBrowser(
  file: File,
  onStatus?: (msg: string) => void
): Promise<{ text: string; previewDataUrl: string }> {
  onStatus?.('Abriendo PDF...');
  const pdfjsLib = await import('pdfjs-dist');
  const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) }).promise;
  let fullText = '';
  let previewDataUrl = '';

  const maxPages = Math.min(pdf.numPages, 2);
  for (let p = 1; p <= maxPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join('\n');
    fullText += '\n' + pageText;

    if (p === 1 && typeof document !== 'undefined') {
      try {
        const viewport = page.getViewport({ scale: 1.6 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          previewDataUrl = canvas.toDataURL('image/jpeg', 0.8);

          // Si el PDF era una imagen escaneada sin texto seleccionable, correr OCR sobre el canvas
          if (fullText.trim().length < 8) {
            onStatus?.('Leyendo imagen del PDF...');
            const ocrText = await runTesseractOcr(previewDataUrl, onStatus);
            fullText += '\n' + ocrText;
          }
        }
      } catch {
        // Ignorar fallo de vista previa en entornos sin canvas
      }
    }
  }

  return { text: fullText.trim(), previewDataUrl };
}

async function runTesseractOcr(
  imageSource: File | string,
  onStatus?: (msg: string) => void
): Promise<string> {
  onStatus?.('Reconociendo texto del comprobante...');
  const Tesseract = await import('tesseract.js');
  const result = await Tesseract.recognize(imageSource, 'spa+eng', {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onStatus?.(`Leyendo comprobante (${Math.round(m.progress * 100)}%)...`);
      }
    },
  });
  return result.data?.text || '';
}

export async function extractReceiptFromFile(
  file: File,
  onStatus?: (msg: string) => void
): Promise<ReceiptScanResult> {
  const mime = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
  onStatus?.('Procesando comprobante...');

  const dataUrl = await fileToBase64DataUrl(file);
  const commaIdx = dataUrl.indexOf(',');
  const base64Raw = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;

  // 1) Si estamos en la APK nativa de Android, usar Google ML Kit + PdfRenderer (instantáneo y offline)
  const nativeRes = await callAndroidNativeOcr(base64Raw, mime);
  if (nativeRes && (nativeRes.text || nativeRes.previewDataUrl)) {
    const combinedText = [nativeRes.text, file.name].filter(Boolean).join('\n');
    return {
      rawText: nativeRes.text || '',
      previewDataUrl: nativeRes.previewDataUrl || (mime.startsWith('image/') ? dataUrl : ''),
      parsed: parseReceiptText(combinedText),
    };
  }

  // 2) Navegador / iPhone PWA: PDF o Imagen
  if (mime === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    try {
      const pdfRes = await extractPdfInBrowser(file, onStatus);
      const combined = [pdfRes.text, file.name].filter(Boolean).join('\n');
      return {
        rawText: pdfRes.text,
        previewDataUrl: pdfRes.previewDataUrl,
        parsed: parseReceiptText(combined),
      };
    } catch {
      return {
        rawText: '',
        previewDataUrl: '',
        parsed: parseReceiptText(file.name),
      };
    }
  }

  // 3) Imagen en navegador / iPhone PWA con Tesseract OCR
  try {
    const ocrText = await runTesseractOcr(file, onStatus);
    const combined = [ocrText, file.name].filter(Boolean).join('\n');
    return {
      rawText: ocrText,
      previewDataUrl: dataUrl,
      parsed: parseReceiptText(combined),
    };
  } catch {
    return {
      rawText: '',
      previewDataUrl: dataUrl,
      parsed: parseReceiptText(file.name),
    };
  }
}
