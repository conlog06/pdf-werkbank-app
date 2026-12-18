package de.loggx.pdfwerkbank;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** Startbildschirm-Widget „Heute“: nächste Vorlesung, heutiger Lernstoff, nächste Prüfung.
 *  Die Web-Oberfläche schreibt die Daten über Capacitor Preferences (SharedPreferences „CapacitorStorage“, Schlüssel „wb.widget“). */
public class TodayWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, views(ctx));
    }

    static RemoteViews views(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_today);
        String next = "Keine Vorlesung mehr heute", learn = "Lernplan in der App anlegen", exam = "";
        try {
            SharedPreferences sp = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
            String raw = sp.getString("wb.widget", null);
            if (raw != null) {
                JSONObject o = new JSONObject(raw);
                next = o.optString("next", next);
                JSONArray l = o.optJSONArray("learn");
                if (l != null && l.length() > 0) {
                    StringBuilder b = new StringBuilder();
                    for (int i = 0; i < Math.min(l.length(), 3); i++) { if (i > 0) b.append('\n'); b.append("• ").append(l.optString(i)); }
                    if (l.length() > 3) b.append("\n+ ").append(l.length() - 3).append(" weitere");
                    learn = b.toString();
                } else learn = o.optString("learnEmpty", "Heute nichts im Lernplan");
                exam = o.optString("exam", "");
            }
        } catch (Exception e) { /* alte oder fehlende Daten: Standardtexte */ }
        v.setTextViewText(R.id.w_next, next);
        v.setTextViewText(R.id.w_learn, learn);
        v.setTextViewText(R.id.w_exam, exam);
        Intent open = new Intent(ctx, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.w_root, pi);
        return v;
    }

    /** nach Änderungen in der App alle Widgets neu zeichnen */
    public static void updateAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, TodayWidget.class));
        for (int id : ids) mgr.updateAppWidget(id, views(ctx));
    }
}
