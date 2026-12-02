package se.marcelohcortez.keeptrack.widget;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.StrikethroughSpan;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import java.util.ArrayList;
import java.util.List;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import se.marcelohcortez.keeptrack.R;

/** Feeds the rows of a widget's list from its cache. It never makes a network call. */
public class WidgetItemsService extends RemoteViewsService {

    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        int widgetId = intent.getIntExtra(WidgetIntents.EXTRA_WIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        return new ItemsFactory(getApplicationContext(), widgetId);
    }

    private static final class ItemsFactory implements RemoteViewsFactory {
        private final Context context;
        private final int widgetId;
        private final List<JSONObject> items = new ArrayList<>();
        private boolean notes;

        ItemsFactory(Context context, int widgetId) {
            this.context = context;
            this.widgetId = widgetId;
        }

        @Override
        public void onCreate() {
            // Nothing to set up: the cache is read in onDataSetChanged.
        }

        @Override
        public void onDataSetChanged() {
            items.clear();
            String cached = new WidgetStore(context).cache(widgetId);
            if (cached == null) return;
            try {
                JSONObject state = new JSONObject(cached);
                notes = WidgetStore.MODE_NOTES.equals(state.optString("mode"));
                JSONArray array = state.optJSONArray("items");
                if (array == null) return;
                for (int i = 0; i < array.length(); i++) {
                    items.add(array.getJSONObject(i));
                }
            } catch (JSONException ignored) {
                // A broken cache shows as an empty list; the next refresh replaces it.
            }
        }

        @Override
        public void onDestroy() {
            items.clear();
        }

        @Override
        public int getCount() {
            return items.size();
        }

        @Override
        public RemoteViews getViewAt(int position) {
            JSONObject item = items.get(position);
            String id = item.optString("id");
            String title = item.optString("title");
            String meta = item.optString("meta");
            String priority = item.optString("priority", "normal");
            boolean done = item.optBoolean("done");
            RemoteViews row = new RemoteViews(context.getPackageName(),
                    notes ? R.layout.widget_item_note : R.layout.widget_item_task);

            // Tapping the text or the pencil opens the editor, which needs the current text and priority.
            Intent edit = fillIn(notes ? WidgetIntents.ACTION_EDIT_NOTE : WidgetIntents.ACTION_EDIT_TASK, id)
                    .putExtra(WidgetIntents.EXTRA_ITEM_TEXT, title)
                    .putExtra(WidgetIntents.EXTRA_ITEM_PRIORITY, priority);
            row.setOnClickFillInIntent(R.id.item_body, edit);
            row.setOnClickFillInIntent(R.id.item_edit, edit);

            if (notes) {
                row.setTextViewText(R.id.item_title, title);
                row.setTextViewText(R.id.item_meta, meta);
                row.setOnClickFillInIntent(R.id.item_delete, fillIn(WidgetIntents.ACTION_DELETE_NOTE, id));
                return row;
            }

            row.setImageViewResource(R.id.item_check,
                    done ? R.drawable.ic_widget_check_on : R.drawable.ic_widget_check_off);
            row.setOnClickFillInIntent(R.id.item_check, fillIn(WidgetIntents.ACTION_TOGGLE_TASK, id)
                    .putExtra(WidgetIntents.EXTRA_COMPLETED, !done));
            row.setOnClickFillInIntent(R.id.item_delete, fillIn(WidgetIntents.ACTION_DELETE_TASK, id));

            row.setTextViewText(R.id.item_title, done ? strikethrough(title) : title);
            row.setTextColor(R.id.item_title, context.getColor(
                    done ? R.color.widget_text_subtle : R.color.widget_text));
            String metaText = "high".equals(priority)
                    ? context.getString(R.string.widget_high_priority) + " · " + meta
                    : meta;
            row.setTextViewText(R.id.item_meta, metaText);
            return row;
        }

        @Override
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override
        public int getViewTypeCount() {
            return 2;
        }

        @Override
        public long getItemId(int position) {
            return items.get(position).optString("id").hashCode();
        }

        @Override
        public boolean hasStableIds() {
            return true;
        }

        private Intent fillIn(String action, String itemId) {
            return new Intent()
                    .setAction(action)
                    .putExtra(WidgetIntents.EXTRA_WIDGET_ID, widgetId)
                    .putExtra(WidgetIntents.EXTRA_ITEM_ID, itemId);
        }

        private static CharSequence strikethrough(String text) {
            SpannableString spannable = new SpannableString(text);
            spannable.setSpan(new StrikethroughSpan(), 0, text.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            return spannable;
        }
    }
}
