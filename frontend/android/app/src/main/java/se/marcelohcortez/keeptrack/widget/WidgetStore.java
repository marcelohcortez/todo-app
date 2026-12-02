package se.marcelohcortez.keeptrack.widget;

import android.content.Context;
import android.content.SharedPreferences;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * What the widgets keep on the phone: the sign-in token the web app hands over, and for each widget its board,
 * mode, "show done" choice and the last items it loaded. Stored in the app's private preferences.
 */
public final class WidgetStore {

    public static final String MODE_TASKS = "tasks";
    public static final String MODE_NOTES = "notes";
    public static final String ALL_BOARDS = "All boards";

    private static final String PREFS = "keeptrack_widgets";
    private static final String KEY_TOKEN = "session_token";
    private static final String KEY_API_BASE = "api_base";

    private final SharedPreferences prefs;

    public WidgetStore(Context context) {
        prefs = context.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    // ---- session ----

    public void setSession(String token, String apiBase) {
        SharedPreferences.Editor editor = prefs.edit();
        if (token == null || token.isEmpty()) {
            editor.remove(KEY_TOKEN);
        } else {
            editor.putString(KEY_TOKEN, token);
        }
        String base = apiBase == null ? "" : apiBase.replaceAll("/+$", "");
        editor.putString(KEY_API_BASE, base);
        editor.apply();
    }

    /** The sign-in token, or null when nobody is signed in on this phone. */
    public String token() {
        return prefs.getString(KEY_TOKEN, null);
    }

    public String apiBase() {
        return prefs.getString(KEY_API_BASE, "");
    }

    // ---- per-widget settings ----

    public Config config(int widgetId) {
        String p = prefix(widgetId);
        return new Config(
                prefs.getString(p + "mode", MODE_TASKS),
                prefs.getString(p + "boardId", null),
                prefs.getString(p + "boardName", ALL_BOARDS),
                prefs.getBoolean(p + "showDone", false));
    }

    public void saveConfig(int widgetId, Config config) {
        String p = prefix(widgetId);
        SharedPreferences.Editor editor = prefs.edit()
                .putString(p + "mode", config.mode)
                .putBoolean(p + "showDone", config.showDone)
                .putString(p + "boardName", config.boardName);
        if (config.boardId == null) {
            editor.remove(p + "boardId");
        } else {
            editor.putString(p + "boardId", config.boardId);
        }
        editor.apply();
    }

    /** The last items a widget loaded, as JSON. Null before its first load. */
    public String cache(int widgetId) {
        return prefs.getString(prefix(widgetId) + "cache", null);
    }

    public void saveCache(int widgetId, String json) {
        prefs.edit().putString(prefix(widgetId) + "cache", json).apply();
    }

    /** Forgets everything about a widget that was removed from the home screen. */
    public void remove(int widgetId) {
        String p = prefix(widgetId);
        List<String> keys = new ArrayList<>();
        for (Map.Entry<String, ?> entry : prefs.getAll().entrySet()) {
            if (entry.getKey().startsWith(p)) keys.add(entry.getKey());
        }
        SharedPreferences.Editor editor = prefs.edit();
        for (String key : keys) editor.remove(key);
        editor.apply();
    }

    private static String prefix(int widgetId) {
        return "w" + widgetId + "_";
    }

    /** One widget's choices. boardId is null for "All boards". */
    public static final class Config {
        public final String mode;
        public final String boardId;
        public final String boardName;
        public final boolean showDone;

        public Config(String mode, String boardId, String boardName, boolean showDone) {
            this.mode = mode;
            this.boardId = boardId;
            this.boardName = boardName;
            this.showDone = showDone;
        }

        public Config withMode(String newMode) {
            return new Config(newMode, boardId, boardName, showDone);
        }

        public Config withBoard(String newBoardId, String newBoardName) {
            return new Config(MODE_TASKS, newBoardId, newBoardName, showDone);
        }

        public Config withShowDone(boolean newShowDone) {
            return new Config(mode, boardId, boardName, newShowDone);
        }

        public boolean isNotes() {
            return MODE_NOTES.equals(mode);
        }
    }
}
