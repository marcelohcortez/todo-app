package se.marcelohcortez.keeptrack.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import se.marcelohcortez.keeptrack.MainActivity;
import se.marcelohcortez.keeptrack.R;

/** Draws one widget from its settings and its cached items. Mirrors new-layout/src/components/WidgetView.tsx. */
final class WidgetRenderer {

    private WidgetRenderer() {}

    static void render(Context app, AppWidgetManager manager, int widgetId, WidgetSize size,
                       WidgetStore.Config config, JSONObject state) {
        RemoteViews views = new RemoteViews(app.getPackageName(), size.layout);
        String status = state.optString("status", "ok");
        int total = state.optInt("total");
        JSONArray items = state.optJSONArray("items");
        int shown = items == null ? 0 : items.length();
        boolean notes = config.isNotes();

        // Top bar: board chip (opens the board picker), Tasks/Notes switch, and the add button.
        views.setTextViewText(R.id.widget_board_text,
                notes ? app.getString(R.string.widget_notes) : config.boardName);
        views.setOnClickPendingIntent(R.id.widget_board, WidgetIntents.activity(app, widgetId, WidgetIntents.SLOT_BOARD,
                new Intent(app, PickerActivity.class).putExtra(WidgetIntents.EXTRA_WIDGET_ID, widgetId)));

        setTab(app, views, R.id.widget_tab_tasks, !notes);
        setTab(app, views, R.id.widget_tab_notes, notes);
        views.setOnClickPendingIntent(R.id.widget_tab_tasks, WidgetIntents.activity(app, widgetId,
                WidgetIntents.SLOT_TAB_TASKS,
                WidgetIntents.action(app, WidgetIntents.ACTION_SET_MODE, widgetId)
                        .putExtra(WidgetIntents.EXTRA_VALUE, WidgetStore.MODE_TASKS)));
        views.setOnClickPendingIntent(R.id.widget_tab_notes, WidgetIntents.activity(app, widgetId,
                WidgetIntents.SLOT_TAB_NOTES,
                WidgetIntents.action(app, WidgetIntents.ACTION_SET_MODE, widgetId)
                        .putExtra(WidgetIntents.EXTRA_VALUE, WidgetStore.MODE_NOTES)));

        views.setOnClickPendingIntent(R.id.widget_add, newItemIntent(app, widgetId, config, WidgetIntents.SLOT_ADD));

        // The list. Each widget has its own data URI, so Android keeps one factory per widget.
        Intent service = new Intent(app, WidgetItemsService.class)
                .putExtra(WidgetIntents.EXTRA_WIDGET_ID, widgetId)
                .setData(android.net.Uri.parse("keeptrack-widget://items/" + widgetId));
        views.setRemoteAdapter(R.id.widget_list, service);
        views.setPendingIntentTemplate(R.id.widget_list, WidgetIntents.mutableTemplate(app, widgetId,
                WidgetIntents.SLOT_LIST_TEMPLATE, new Intent(app, WidgetActionActivity.class)));

        boolean hasItems = shown > 0;
        views.setViewVisibility(R.id.widget_list, hasItems ? View.VISIBLE : View.GONE);
        views.setViewVisibility(R.id.widget_empty, hasItems ? View.GONE : View.VISIBLE);
        views.setTextViewText(R.id.widget_empty, emptyText(app, status, notes, config));
        views.setOnClickPendingIntent(R.id.widget_empty, WidgetIntents.activity(app, widgetId, WidgetIntents.SLOT_EMPTY,
                WidgetIntents.action(app, WidgetIntents.ACTION_REFRESH, widgetId)));

        // Bottom bar. The 4×2 widget only shows the count.
        views.setTextViewText(R.id.widget_count, countText(app, status, notes, size, total, shown));

        if (!size.compact()) {
            views.setTextViewText(R.id.widget_new,
                    app.getString(notes ? R.string.widget_add_note_button : R.string.widget_add_task_button));
            views.setOnClickPendingIntent(R.id.widget_new, newItemIntent(app, widgetId, config, WidgetIntents.SLOT_NEW));

            if (notes) {
                views.setViewVisibility(R.id.widget_show_done, View.GONE);
            } else {
                views.setViewVisibility(R.id.widget_show_done, View.VISIBLE);
                views.setTextViewText(R.id.widget_show_done,
                        app.getString(config.showDone ? R.string.widget_hide_done : R.string.widget_show_done));
                views.setTextColor(R.id.widget_show_done, color(app,
                        config.showDone ? R.color.widget_accent_text : R.color.widget_text_muted));
                views.setOnClickPendingIntent(R.id.widget_show_done, WidgetIntents.activity(app, widgetId,
                        WidgetIntents.SLOT_SHOW_DONE,
                        WidgetIntents.action(app, WidgetIntents.ACTION_TOGGLE_SHOW_DONE, widgetId)));
            }
        }

        if (size.expandable()) {
            views.setOnClickPendingIntent(R.id.widget_expand, WidgetIntents.activity(app, widgetId,
                    WidgetIntents.SLOT_EXPAND, new Intent(app, MainActivity.class)));
        }

        manager.updateAppWidget(widgetId, views);
    }

    private static void setTab(Context app, RemoteViews views, int viewId, boolean selected) {
        views.setTextColor(viewId, color(app, selected ? R.color.widget_text : R.color.widget_text_muted));
        views.setInt(viewId, "setBackgroundResource", selected ? R.drawable.widget_tab_on : 0);
    }

    /** Opens the add sheet for whatever the widget is showing: a new task on its board, or a new note. */
    private static PendingIntent newItemIntent(Context app, int widgetId, WidgetStore.Config config, int slot) {
        Intent intent = new Intent(app, QuickEditActivity.class)
                .putExtra(WidgetIntents.EXTRA_WIDGET_ID, widgetId)
                .putExtra(WidgetIntents.EXTRA_KIND, config.isNotes() ? WidgetIntents.KIND_NOTE : WidgetIntents.KIND_TASK)
                .putExtra(WidgetIntents.EXTRA_BOARD_ID, config.boardId);
        return WidgetIntents.activity(app, widgetId, slot, intent);
    }

    private static String emptyText(Context app, String status, boolean notes, WidgetStore.Config config) {
        switch (status) {
            case "notSignedIn":
            case "signedOut":
                return app.getString(R.string.widget_signed_out);
            case "offline":
                return app.getString(R.string.widget_offline);
            default:
                if (notes) return app.getString(R.string.widget_empty_notes);
                return app.getString(R.string.widget_empty_tasks, config.boardName);
        }
    }

    private static String countText(Context app, String status, boolean notes, WidgetSize size, int total, int shown) {
        if ("notSignedIn".equals(status) || "signedOut".equals(status)) {
            return app.getString(R.string.widget_signed_out_short);
        }
        String count = notes
                ? app.getResources().getQuantityString(R.plurals.widget_notes_count, total, total)
                : app.getResources().getQuantityString(R.plurals.widget_tasks_count, total, total);
        if (size.compact() && total > shown) {
            count += " · " + app.getString(R.string.widget_more, total - shown);
        }
        if ("offline".equals(status)) {
            count += " · " + app.getString(R.string.widget_offline_short);
        }
        return count;
    }

    private static int color(Context app, int colorRes) {
        return ContextCompat.getColor(app, colorRes);
    }
}
