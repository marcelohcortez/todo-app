package se.marcelohcortez.keeptrack.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;

import java.io.IOException;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import se.marcelohcortez.keeptrack.R;

/**
 * Loads each widget's items from the API, keeps them in the widget's cache, and redraws the widget. All network
 * work runs on one background thread, so the home screen never waits for it.
 *
 * The cache holds a JSON object: {status, mode, total, items: [...]}. status is "ok", "offline" (the last items
 * are kept), "signedOut" or "notSignedIn".
 */
public final class WidgetSync {

    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    private WidgetSync() {}

    /** Reloads every KeepTrack widget on the home screen, in the background. */
    public static void refreshAll(Context context) {
        refresh(context, allWidgetIds(context));
    }

    /** Reloads every KeepTrack widget on the calling thread. Use it from a background thread that must finish first. */
    public static void refreshAllNow(Context context) {
        refreshNow(context, allWidgetIds(context));
    }

    /** Reloads the given widgets in the background. */
    public static void refresh(Context context, int... widgetIds) {
        Context app = context.getApplicationContext();
        int[] ids = widgetIds.clone();
        EXECUTOR.execute(() -> refreshNow(app, ids));
    }

    /** Reloads the given widgets on the calling thread, which blocks on the network. Not for the main thread. */
    public static void refreshNow(Context context, int... widgetIds) {
        Context app = context.getApplicationContext();
        for (int id : widgetIds) {
            refreshWidget(app, id);
        }
    }

    private static int[] allWidgetIds(Context context) {
        Context app = context.getApplicationContext();
        AppWidgetManager manager = AppWidgetManager.getInstance(app);
        List<Integer> ids = new ArrayList<>();
        for (WidgetSize size : WidgetSize.values()) {
            for (int id : manager.getAppWidgetIds(new ComponentName(app, size.provider))) {
                ids.add(id);
            }
        }
        int[] array = new int[ids.size()];
        for (int i = 0; i < array.length; i++) array[i] = ids.get(i);
        return array;
    }

    private static void refreshWidget(Context app, int widgetId) {
        AppWidgetManager manager = AppWidgetManager.getInstance(app);
        AppWidgetProviderInfo info = manager.getAppWidgetInfo(widgetId);
        if (info == null || info.provider == null) return;
        WidgetSize size = WidgetSize.forProvider(info.provider.getClassName());
        if (size == null) return;

        WidgetStore store = new WidgetStore(app);
        WidgetStore.Config config = store.config(widgetId);
        JSONObject state = load(store, widgetId, config);
        store.saveCache(widgetId, state.toString());

        WidgetRenderer.render(app, manager, widgetId, size, config, state);
        manager.notifyAppWidgetViewDataChanged(widgetId, R.id.widget_list);
    }

    /** Fetches what the widget shows. Never throws: a failure becomes a status the widget can show. */
    private static JSONObject load(WidgetStore store, int widgetId, WidgetStore.Config config) {
        String token = store.token();
        if (token == null) {
            return state("notSignedIn", config, new JSONArray(), 0);
        }
        WidgetApi api = new WidgetApi(store.apiBase(), token);
        try {
            if (config.isNotes()) {
                JSONObject page = api.listNotes();
                return state("ok", config, mapNotes(page.optJSONArray("notes")), page.optInt("total"));
            }
            JSONObject page = api.listTasks(config.boardId, config.showDone);
            return state("ok", config, mapTasks(page.optJSONArray("tasks")), page.optInt("total"));
        } catch (WidgetApi.Unauthorized e) {
            return state("signedOut", config, new JSONArray(), 0);
        } catch (IOException | JSONException e) {
            // Keep what was shown last, so an offline phone still has something to look at.
            JSONArray previous = new JSONArray();
            int total = 0;
            String cached = store.cache(widgetId);
            if (cached != null) {
                try {
                    JSONObject old = new JSONObject(cached);
                    previous = old.optJSONArray("items") == null ? previous : old.getJSONArray("items");
                    total = old.optInt("total");
                } catch (JSONException ignored) {
                    // A broken cache is replaced by the empty state.
                }
            }
            return state("offline", config, previous, total);
        }
    }

    private static JSONObject state(String status, WidgetStore.Config config, JSONArray items, int total) {
        JSONObject state = new JSONObject();
        try {
            state.put("status", status);
            state.put("mode", config.mode);
            state.put("total", total);
            state.put("items", items);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
        return state;
    }

    private static JSONArray mapTasks(JSONArray tasks) throws JSONException {
        JSONArray items = new JSONArray();
        if (tasks == null) return items;
        for (int i = 0; i < tasks.length(); i++) {
            JSONObject task = tasks.getJSONObject(i);
            items.put(new JSONObject()
                    .put("id", task.getString("id"))
                    .put("title", task.getString("title"))
                    .put("done", task.optBoolean("completed"))
                    .put("priority", task.optString("priority", "normal"))
                    .put("meta", shortDate(task.optString("createdAt"))));
        }
        return items;
    }

    private static JSONArray mapNotes(JSONArray notes) throws JSONException {
        JSONArray items = new JSONArray();
        if (notes == null) return items;
        for (int i = 0; i < notes.length(); i++) {
            JSONObject note = notes.getJSONObject(i);
            items.put(new JSONObject()
                    .put("id", note.getString("id"))
                    .put("title", note.optString("body"))
                    .put("done", false)
                    .put("priority", "normal")
                    .put("meta", shortDate(note.optString("createdAt"))));
        }
        return items;
    }

    /** "2 Dec 19:30" in the phone's language. The API sends UTC times such as 2026-12-02T18:30:00.000Z. */
    private static String shortDate(String iso) {
        if (iso == null || iso.length() < 19) return "";
        try {
            SimpleDateFormat parse = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);
            parse.setTimeZone(TimeZone.getTimeZone("UTC"));
            Date date = parse.parse(iso.substring(0, 19));
            return new SimpleDateFormat("d MMM HH:mm", Locale.getDefault()).format(date);
        } catch (ParseException e) {
            return "";
        }
    }
}
