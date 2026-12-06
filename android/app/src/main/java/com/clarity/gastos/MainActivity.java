package com.clarity.gastos;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Rect;
import android.graphics.pdf.PdfRenderer;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private final ExecutorService ocrExecutor = Executors.newSingleThreadExecutor();
    private ActivityResultLauncher<Intent> voiceLauncher;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        getWindow().setStatusBarColor(Color.parseColor("#121824"));
        getWindow().setNavigationBarColor(Color.parseColor("#161D2B"));

        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.setBackgroundColor(Color.parseColor("#121824"));
            ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
        }

        voiceLauncher = registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                String spokenText = "";
                if (result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                    ArrayList<String> matches = result.getData()
                        .getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                    if (matches != null && !matches.isEmpty() && matches.get(0) != null) {
                        spokenText = matches.get(0);
                    }
                }
                dispatchVoiceResultToWeb(spokenText);
            }
        );

        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().addJavascriptInterface(new ClarityNativeBridge(), "ClarityNative");
        }

        handleShareIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShareIntent(intent);
    }

    public class ClarityNativeBridge {

        @JavascriptInterface
        public boolean isNotificationAccessEnabled() {
            String pkgName = getPackageName();
            String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
            if (flat == null || flat.isEmpty()) return false;
            ComponentName cn = new ComponentName(pkgName, ClarityNotificationService.class.getName());
            return flat.contains(cn.flattenToString()) || flat.contains(pkgName);
        }

        @JavascriptInterface
        public void openNotificationAccessSettings() {
            try {
                Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String consumeCapturedNotifications() {
            try {
                SharedPreferences prefs = getSharedPreferences(
                    ClarityNotificationService.PREFS_NAME,
                    Context.MODE_PRIVATE
                );
                String queue = prefs.getString(ClarityNotificationService.KEY_QUEUE, "[]");
                prefs.edit().putString(ClarityNotificationService.KEY_QUEUE, "[]").apply();
                return queue;
            } catch (Exception e) {
                return "[]";
            }
        }

        @JavascriptInterface
        public boolean startVoiceRecognition() {
            try {
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-AR");
                intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Decí tu gasto (ej: Gasté 5000 en café)");
                if (intent.resolveActivity(getPackageManager()) == null) {
                    return false;
                }
                runOnUiThread(() -> {
                    try {
                        voiceLauncher.launch(intent);
                    } catch (Exception ignored) {
                        dispatchVoiceResultToWeb("");
                    }
                });
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void processReceiptBase64(final String base64Data, final String mimeType, final String callbackId) {
            ocrExecutor.execute(() -> {
                try {
                    byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                    Bitmap bmp = null;
                    if (mimeType != null && mimeType.contains("pdf")) {
                        bmp = renderPdfBytesToBitmap(bytes);
                    } else {
                        bmp = decodeScaledBitmap(bytes, 1440);
                    }

                    if (bmp == null) {
                        resolveJsCallback(callbackId, "", "");
                        return;
                    }

                    final String preview = bitmapToPreviewDataUrl(bmp);
                    runMlKitOcr(bmp, (ocrText) -> resolveJsCallback(callbackId, ocrText, preview));
                } catch (Exception e) {
                    resolveJsCallback(callbackId, "", "");
                }
            });
        }
    }

    private void dispatchVoiceResultToWeb(final String text) {
        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                if (getBridge() == null || getBridge().getWebView() == null) return;
                JSONObject res = new JSONObject();
                res.put("text", text != null ? text : "");
                String js =
                    "window.dispatchEvent(new CustomEvent('clarity-voice-result', { detail: " +
                    res.toString() +
                    " }));";
                getBridge().getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {}
        });
    }

    private void resolveJsCallback(final String callbackId, final String text, final String previewDataUrl) {
        new Handler(Looper.getMainLooper()).post(() -> {
            try {
                if (getBridge() == null || getBridge().getWebView() == null) return;
                JSONObject res = new JSONObject();
                res.put("text", text != null ? text : "");
                res.put("previewDataUrl", previewDataUrl != null ? previewDataUrl : "");
                String js =
                    "window.__clarityOcrResolve__ && window.__clarityOcrResolve__(" +
                    JSONObject.quote(callbackId) +
                    ", " +
                    res.toString() +
                    ");";
                getBridge().getWebView().evaluateJavascript(js, null);
            } catch (Exception ignored) {}
        });
    }

    private void handleShareIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_SEND.equals(action)) return;

        final String mimeType = intent.getType() != null ? intent.getType() : "";
        final String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
        final String sharedSubject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        final Uri streamUri = intent.getParcelableExtra(Intent.EXTRA_STREAM);

        ocrExecutor.execute(() -> {
            try {
                String fileName = "";
                Bitmap bmp = null;

                if (streamUri != null) {
                    fileName = queryFileName(streamUri);
                    byte[] bytes = readUriBytes(streamUri);
                    if (bytes != null && bytes.length > 0) {
                        if (mimeType.contains("pdf") || fileName.toLowerCase().endsWith(".pdf")) {
                            bmp = renderPdfBytesToBitmap(bytes);
                        } else if (mimeType.startsWith("image/")) {
                            bmp = decodeScaledBitmap(bytes, 1440);
                        }
                    }
                }

                final String finalFileName = fileName;
                if (bmp != null) {
                    final String previewDataUrl = bitmapToPreviewDataUrl(bmp);
                    runMlKitOcr(bmp, (ocrText) -> {
                        emitSharePayload(mimeType, sharedText, sharedSubject, finalFileName, previewDataUrl, ocrText);
                    });
                } else {
                    emitSharePayload(mimeType, sharedText, sharedSubject, finalFileName, "", "");
                }
            } catch (Exception ignored) {
                emitSharePayload(mimeType, sharedText, sharedSubject, "", "", "");
            }
        });
    }

    private void emitSharePayload(
        String mimeType,
        String sharedText,
        String sharedSubject,
        String fileName,
        String previewDataUrl,
        String ocrText
    ) {
        try {
            String combinedText = ((sharedText != null ? sharedText : "") + "\n" + (ocrText != null ? ocrText : "")).trim();
            JSONObject payload = new JSONObject();
            payload.put("mimeType", mimeType);
            payload.put("text", combinedText);
            payload.put("subject", sharedSubject != null ? sharedSubject : "");
            payload.put("fileName", fileName != null ? fileName : "");
            payload.put("previewDataUrl", previewDataUrl != null ? previewDataUrl : "");
            dispatchShareToWebView(payload.toString(), 0);
        } catch (Exception ignored) {}
    }

    private interface OcrCallback {
        void onDone(String text);
    }

    private void runMlKitOcr(Bitmap bitmap, final OcrCallback cb) {
        try {
            InputImage image = InputImage.fromBitmap(bitmap, 0);
            TextRecognizer recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            recognizer
                .process(image)
                .addOnSuccessListener((visionText) -> cb.onDone(visionText != null ? formatVisionTextWithSuperscripts(visionText, bitmap) : ""))
                .addOnFailureListener((e) -> cb.onDone(""));
        } catch (Exception e) {
            cb.onDone("");
        }
    }

    /**
     * Detecta centavos en superíndice típicos de Mercado Pago / Ualá / Brubank (ej. "$ 500⁶⁷" o "$ 6⁷⁰" sin coma)
     * combinando geometría de ML Kit + análisis real de píxeles (baseline de tinta) en el Bitmap.
     */
    private String formatVisionTextWithSuperscripts(Text visionText, Bitmap bitmap) {
        try {
            StringBuilder out = new StringBuilder();
            for (Text.TextBlock block : visionText.getTextBlocks()) {
                for (Text.Line line : block.getLines()) {
                    String lineText = line.getText() != null ? line.getText() : "";
                    boolean lineHasCurrency = lineText.contains("$") || lineText.toUpperCase().contains("ARS");
                    List<Text.Element> elements = line.getElements();
                    for (int i = 0; i < elements.size(); i++) {
                        Text.Element el = elements.get(i);
                        String word = normalizeElementSuperscript(el, bitmap, lineHasCurrency);

                        if (i > 0) {
                            Text.Element prev = elements.get(i - 1);
                            String prevText = prev.getText();
                            Rect prevBox = prev.getBoundingBox();
                            Rect curBox = el.getBoundingBox();

                            boolean prevEndsWithDigit = prevText != null && prevText.matches(".*\\d$");
                            boolean curIsTwoDigits = word.matches("^\\d{2}$");

                            if (prevEndsWithDigit && curIsTwoDigits && prevBox != null && curBox != null && prevBox.height() > 0) {
                                boolean smaller = curBox.height() < prevBox.height() * 0.85f;
                                boolean raised = (prevBox.bottom - curBox.bottom) > prevBox.height() * 0.12f;
                                boolean inkRaised = isRightBoxRaisedByInk(bitmap, prevBox, curBox);
                                if (smaller || raised || inkRaised) {
                                    out.append(",").append(word);
                                    continue;
                                }
                            }
                            out.append(" ");
                        }
                        out.append(word);
                    }
                    out.append("\n");
                }
            }
            String built = out.toString().trim();
            return built.isEmpty() ? visionText.getText() : built;
        } catch (Exception e) {
            return visionText.getText();
        }
    }

    private String normalizeElementSuperscript(Text.Element el, Bitmap bitmap, boolean lineHasCurrency) {
        String raw = el.getText();
        if (raw == null || raw.contains(",") || raw.length() < 3) return raw != null ? raw : "";

        // Solo analizar tokens que terminan en al menos 3 dígitos (ej. "50067", "$50067", "670", "1.50067")
        boolean looksLikeAmountToken = raw.matches("^\\$?\\d{1,3}(?:\\.\\d{3})*\\d{2}$") || raw.matches("^\\$?\\d{3,7}$");
        if (!looksLikeAmountToken) return raw;

        try {
            // 1) Chequear símbolos de ML Kit si tienen cajas distintas
            List<Text.Symbol> syms = el.getSymbols();
            if (syms != null && syms.size() >= 3) {
                int n = syms.size();
                Text.Symbol sLast1 = syms.get(n - 2);
                Text.Symbol sLast2 = syms.get(n - 1);
                Text.Symbol sPrev = syms.get(n - 3);
                if (
                    Character.isDigit(sPrev.getText().charAt(0)) &&
                    Character.isDigit(sLast1.getText().charAt(0)) &&
                    Character.isDigit(sLast2.getText().charAt(0))
                ) {
                    Rect prevBox = sPrev.getBoundingBox();
                    Rect centBox = sLast1.getBoundingBox();
                    if (prevBox != null && centBox != null && prevBox.height() > 0) {
                        boolean smaller = centBox.height() < prevBox.height() * 0.80f;
                        boolean raised = (prevBox.bottom - centBox.bottom) > prevBox.height() * 0.14f;
                        if (smaller && raised) {
                            return raw.substring(0, raw.length() - 2) + "," + raw.substring(raw.length() - 2);
                        }
                    }
                }
            }

            // 2) Análisis directo de píxeles de tinta en el Bitmap (infalible cuando ML Kit unifica la altura de línea)
            Rect box = el.getBoundingBox();
            if (bitmap != null && box != null && (lineHasCurrency || raw.startsWith("$"))) {
                int splitX;
                if (syms != null && syms.size() >= 3 && syms.get(syms.size() - 2).getBoundingBox() != null) {
                    splitX = syms.get(syms.size() - 2).getBoundingBox().left;
                } else {
                    int totalChars = raw.length();
                    splitX = box.left + Math.round(box.width() * ((float) (totalChars - 2) / totalChars));
                }
                Rect leftRect = new Rect(box.left, box.top, Math.max(box.left + 2, splitX - 1), box.bottom);
                Rect rightRect = new Rect(Math.min(box.right - 2, splitX + 1), box.top, box.right, box.bottom);
                if (isRightBoxRaisedByInk(bitmap, leftRect, rightRect)) {
                    return raw.substring(0, raw.length() - 2) + "," + raw.substring(raw.length() - 2);
                }
            }
        } catch (Exception ignored) {}
        return raw;
    }

    /**
     * Compara la línea base real de píxeles oscuros (tinta) entre la parte entera (izquierda)
     * y los 2 últimos dígitos (derecha). En un superíndice como $ 500⁶⁷, la tinta de "67"
     * termina mucho más arriba que la tinta de "500".
     */
    private boolean isRightBoxRaisedByInk(Bitmap bmp, Rect leftRect, Rect rightRect) {
        if (bmp == null || leftRect == null || rightRect == null) return false;
        int[] leftSpan = findInkVerticalSpan(bmp, leftRect);
        int[] rightSpan = findInkVerticalSpan(bmp, rightRect);
        if (leftSpan == null || rightSpan == null) return false;
        int leftHeight = leftSpan[1] - leftSpan[0];
        if (leftHeight < 10) return false;
        // Los dígitos en superíndice terminan al menos un 18% más arriba que la base de los dígitos enteros
        return (leftSpan[1] - rightSpan[1]) >= (leftHeight * 0.18f);
    }

    private int[] findInkVerticalSpan(Bitmap bmp, Rect r) {
        int x0 = Math.max(0, r.left);
        int y0 = Math.max(0, r.top);
        int x1 = Math.min(bmp.getWidth() - 1, r.right);
        int y1 = Math.min(bmp.getHeight() - 1, r.bottom);
        if (x1 <= x0 || y1 <= y0) return null;

        int minY = Integer.MAX_VALUE;
        int maxY = -1;
        int stepX = Math.max(1, (x1 - x0) / 40);
        int stepY = Math.max(1, (y1 - y0) / 40);

        for (int y = y0; y <= y1; y += stepY) {
            for (int x = x0; x <= x1; x += stepX) {
                int pixel = bmp.getPixel(x, y);
                int lum = (Color.red(pixel) * 299 + Color.green(pixel) * 587 + Color.blue(pixel) * 114) / 1000;
                if (lum < 165) {
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }
        return maxY >= minY ? new int[] { minY, maxY } : null;
    }

    private byte[] readUriBytes(Uri uri) {
        try (InputStream is = getContentResolver().openInputStream(uri)) {
            if (is == null) return null;
            ByteArrayOutputStream buffer = new ByteArrayOutputStream();
            byte[] chunk = new byte[16384];
            int n;
            while ((n = is.read(chunk, 0, chunk.length)) != -1) {
                buffer.write(chunk, 0, n);
            }
            return buffer.toByteArray();
        } catch (Exception e) {
            return null;
        }
    }

    private Bitmap decodeScaledBitmap(byte[] bytes, int maxDim) {
        try {
            Bitmap bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (bmp == null) return null;
            int w = bmp.getWidth();
            int h = bmp.getHeight();
            if (w > maxDim || h > maxDim) {
                float ratio = Math.min((float) maxDim / w, (float) maxDim / h);
                return Bitmap.createScaledBitmap(bmp, Math.round(w * ratio), Math.round(h * ratio), true);
            }
            return bmp;
        } catch (Exception e) {
            return null;
        }
    }

    private Bitmap renderPdfBytesToBitmap(byte[] pdfBytes) {
        File temp = null;
        ParcelFileDescriptor pfd = null;
        PdfRenderer renderer = null;
        PdfRenderer.Page page = null;
        try {
            temp = File.createTempFile("clarity_receipt_", ".pdf", getCacheDir());
            try (FileOutputStream fos = new FileOutputStream(temp)) {
                fos.write(pdfBytes);
            }
            pfd = ParcelFileDescriptor.open(temp, ParcelFileDescriptor.MODE_READ_ONLY);
            renderer = new PdfRenderer(pfd);
            if (renderer.getPageCount() <= 0) return null;
            page = renderer.openPage(0);
            int width = Math.min(1440, page.getWidth() * 2);
            int height = Math.min(2048, page.getHeight() * 2);
            Bitmap bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(bmp);
            canvas.drawColor(Color.WHITE);
            page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
            return bmp;
        } catch (Exception e) {
            return null;
        } finally {
            try { if (page != null) page.close(); } catch (Exception ignored) {}
            try { if (renderer != null) renderer.close(); } catch (Exception ignored) {}
            try { if (pfd != null) pfd.close(); } catch (Exception ignored) {}
            if (temp != null) temp.delete();
        }
    }

    private String bitmapToPreviewDataUrl(Bitmap bmp) {
        try {
            int maxPreview = 720;
            Bitmap scaled = bmp;
            if (bmp.getWidth() > maxPreview || bmp.getHeight() > maxPreview) {
                float ratio = Math.min((float) maxPreview / bmp.getWidth(), (float) maxPreview / bmp.getHeight());
                scaled = Bitmap.createScaledBitmap(
                    bmp,
                    Math.round(bmp.getWidth() * ratio),
                    Math.round(bmp.getHeight() * ratio),
                    true
                );
            }
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            scaled.compress(Bitmap.CompressFormat.JPEG, 75, baos);
            String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
            return "data:image/jpeg;base64," + b64;
        } catch (Exception e) {
            return "";
        }
    }

    private void dispatchShareToWebView(final String jsonStr, final int attempt) {
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            try {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView webView = getBridge().getWebView();
                    String js =
                        "window.__CLARITY_PENDING_SHARE__ = " + jsonStr + ";" +
                        "window.dispatchEvent(new CustomEvent('clarity-shared-receipt', { detail: " + jsonStr + " }));";
                    webView.evaluateJavascript(js, null);
                } else if (attempt < 8) {
                    dispatchShareToWebView(jsonStr, attempt + 1);
                }
            } catch (Exception ignored) {
                if (attempt < 8) {
                    dispatchShareToWebView(jsonStr, attempt + 1);
                }
            }
        }, attempt == 0 ? 450 : 400);
    }

    private String queryFileName(Uri uri) {
        try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) {
                    String name = cursor.getString(idx);
                    if (name != null) return name;
                }
            }
        } catch (Exception ignored) {}
        String last = uri.getLastPathSegment();
        return last != null ? last : "comprobante";
    }
}
