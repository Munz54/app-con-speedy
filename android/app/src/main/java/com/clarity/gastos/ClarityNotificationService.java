package com.clarity.gastos;

import android.app.Notification;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

public class ClarityNotificationService extends NotificationListenerService {

    public static final String PREFS_NAME = "clarity_auto_notifs";
    public static final String KEY_QUEUE = "pending_queue";

    private static final Map<String, String> SUPPORTED_PACKAGES = new HashMap<>();

    static {
        // Mercado Pago
        SUPPORTED_PACKAGES.put("com.mercadopago.wallet", "Auto · MP");
        // Cuenta DNI (Banco Provincia)
        SUPPORTED_PACKAGES.put("com.redlink.cuentadni", "Auto · Cuenta DNI");
        SUPPORTED_PACKAGES.put("ar.com.bancoprovincia.cuentadni", "Auto · Cuenta DNI");
        // BNA+ (Banco Nación)
        SUPPORTED_PACKAGES.put("ar.com.bna.bna", "Auto · BNA+");
        SUPPORTED_PACKAGES.put("com.bna.bnaplus", "Auto · BNA+");
        SUPPORTED_PACKAGES.put("ar.com.bna.bnaplus", "Auto · BNA+");
        // MODO
        SUPPORTED_PACKAGES.put("com.playdigital.modo", "Auto · MODO");
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null) return;
        String pkg = sbn.getPackageName();
        if (pkg == null || !SUPPORTED_PACKAGES.containsKey(pkg)) return;

        Notification notif = sbn.getNotification();
        if (notif == null || notif.extras == null) return;

        Bundle extras = notif.extras;
        CharSequence titleCs = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence textCs = extras.getCharSequence(Notification.EXTRA_TEXT);
        CharSequence bigTextCs = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);

        String title = titleCs != null ? titleCs.toString() : "";
        String body = bigTextCs != null ? bigTextCs.toString() : (textCs != null ? textCs.toString() : "");
        String combined = (title + " " + body).trim();
        if (combined.isEmpty()) return;

        try {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String existing = prefs.getString(KEY_QUEUE, "[]");
            JSONArray arr = new JSONArray(existing);

            JSONObject item = new JSONObject();
            item.put("pkg", pkg);
            item.put("source", SUPPORTED_PACKAGES.get(pkg));
            item.put("text", combined);
            item.put("ts", System.currentTimeMillis());

            arr.put(item);
            prefs.edit().putString(KEY_QUEUE, arr.toString()).apply();
        } catch (Exception ignored) {}
    }
}
