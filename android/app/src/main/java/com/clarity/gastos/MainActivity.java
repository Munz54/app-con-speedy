package com.clarity.gastos;

import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.view.View;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        getWindow().setStatusBarColor(Color.parseColor("#111110"));
        getWindow().setNavigationBarColor(Color.parseColor("#161513"));

        // Garantiza que en Android 15/16+ la app nunca se corte debajo de la barra de estado o gestos
        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.setBackgroundColor(Color.parseColor("#111110"));
            ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
        }

        handleShareIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleShareIntent(intent);
    }

    private void handleShareIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_SEND.equals(action)) return;

        try {
            String mimeType = intent.getType() != null ? intent.getType() : "";
            String sharedText = intent.getStringExtra(Intent.EXTRA_TEXT);
            String sharedSubject = intent.getStringExtra(Intent.EXTRA_SUBJECT);
            Uri streamUri = intent.getParcelableExtra(Intent.EXTRA_STREAM);

            String fileName = "";
            String previewDataUrl = "";

            if (streamUri != null) {
                fileName = queryFileName(streamUri);
                if (mimeType.startsWith("image/")) {
                    previewDataUrl = readImagePreviewBase64(streamUri);
                }
            }

            JSONObject payload = new JSONObject();
            payload.put("mimeType", mimeType);
            payload.put("text", sharedText != null ? sharedText : "");
            payload.put("subject", sharedSubject != null ? sharedSubject : "");
            payload.put("fileName", fileName);
            payload.put("previewDataUrl", previewDataUrl);

            final String jsonStr = payload.toString();
            dispatchShareToWebView(jsonStr, 0);
        } catch (Exception ignored) {
            // Nunca crashear al abrir un comprobante compartido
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

    private String readImagePreviewBase64(Uri uri) {
        try (InputStream is = getContentResolver().openInputStream(uri)) {
            if (is == null) return "";
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = 2;
            Bitmap bmp = BitmapFactory.decodeStream(is, null, opts);
            if (bmp == null) return "";
            int maxDim = 720;
            int w = bmp.getWidth();
            int h = bmp.getHeight();
            if (w > maxDim || h > maxDim) {
                float ratio = Math.min((float) maxDim / w, (float) maxDim / h);
                bmp = Bitmap.createScaledBitmap(bmp, Math.round(w * ratio), Math.round(h * ratio), true);
            }
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.JPEG, 72, baos);
            String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
            return "data:image/jpeg;base64," + b64;
        } catch (Exception ignored) {
            return "";
        }
    }
}
