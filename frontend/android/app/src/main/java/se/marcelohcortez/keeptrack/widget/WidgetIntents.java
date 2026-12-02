package se.marcelohcortez.keeptrack.widget;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;

/** Action names, extras and PendingIntent helpers shared by the widgets and the activities they open. */
public final class WidgetIntents {

    private static final String PACKAGE = "se.marcelohcortez.keeptrack.widget";

    // Actions handled by WidgetActionActivity.
    public static final String ACTION_SET_MODE = PACKAGE + ".SET_MODE";
    public static final String ACTION_TOGGLE_SHOW_DONE = PACKAGE + ".TOGGLE_SHOW_DONE";
    public static final String ACTION_TOGGLE_TASK = PACKAGE + ".TOGGLE_TASK";
    public static final String ACTION_DELETE_TASK = PACKAGE + ".DELETE_TASK";
    public static final String ACTION_DELETE_NOTE = PACKAGE + ".DELETE_NOTE";
    public static final String ACTION_EDIT_TASK = PACKAGE + ".EDIT_TASK";
    public static final String ACTION_EDIT_NOTE = PACKAGE + ".EDIT_NOTE";
    public static final String ACTION_REFRESH = PACKAGE + ".REFRESH";

    public static final String EXTRA_WIDGET_ID = PACKAGE + ".WIDGET_ID";
    public static final String EXTRA_VALUE = PACKAGE + ".VALUE";
    public static final String EXTRA_COMPLETED = PACKAGE + ".COMPLETED";
    public static final String EXTRA_ITEM_ID = PACKAGE + ".ITEM_ID";
    public static final String EXTRA_ITEM_TEXT = PACKAGE + ".ITEM_TEXT";
    public static final String EXTRA_ITEM_PRIORITY = PACKAGE + ".ITEM_PRIORITY";

    // Read by QuickEditActivity.
    public static final String EXTRA_KIND = PACKAGE + ".KIND";
    public static final String KIND_TASK = "task";
    public static final String KIND_NOTE = "note";
    public static final String EXTRA_BOARD_ID = PACKAGE + ".BOARD_ID";

    // Slots give each PendingIntent of one widget its own request code.
    static final int SLOT_BOARD = 1;
    static final int SLOT_TAB_TASKS = 2;
    static final int SLOT_TAB_NOTES = 3;
    static final int SLOT_ADD = 4;
    static final int SLOT_LIST_TEMPLATE = 5;
    static final int SLOT_SHOW_DONE = 6;
    static final int SLOT_NEW = 7;
    static final int SLOT_EXPAND = 8;
    static final int SLOT_EMPTY = 9;

    private WidgetIntents() {}

    static int requestCode(int widgetId, int slot) {
        return widgetId * 16 + slot;
    }

    /** A PendingIntent that opens an activity when tapped. */
    static PendingIntent activity(Context context, int widgetId, int slot, Intent intent) {
        return PendingIntent.getActivity(
                context,
                requestCode(widgetId, slot),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /**
     * The template for a list's rows. Each row fills in its own action, so this one must be mutable, which
     * Android 12 and later require for fill-in intents.
     */
    static PendingIntent mutableTemplate(Context context, int widgetId, int slot, Intent intent) {
        return PendingIntent.getActivity(
                context,
                requestCode(widgetId, slot),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_MUTABLE);
    }

    /** An action that WidgetActionActivity performs when tapped. */
    static Intent action(Context context, String action, int widgetId) {
        return new Intent(context, WidgetActionActivity.class)
                .setAction(action)
                .putExtra(EXTRA_WIDGET_ID, widgetId);
    }
}
