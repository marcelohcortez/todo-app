package se.marcelohcortez.keeptrack.widget;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Toast;

import java.io.IOException;
import java.util.function.UnaryOperator;

/**
 * Runs a widget tap (check, delete, switch tab, show done, refresh) and closes once the widget has reloaded.
 * It has no window: the widget is the only thing the user sees. Tapping edit hands off to QuickEditActivity.
 */
public final class WidgetActionActivity extends Activity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Intent intent = getIntent();
        String action = intent.getAction();
        int widgetId = intent.getIntExtra(WidgetIntents.EXTRA_WIDGET_ID, -1);
        String itemId = intent.getStringExtra(WidgetIntents.EXTRA_ITEM_ID);
        String value = intent.getStringExtra(WidgetIntents.EXTRA_VALUE);
        boolean completed = intent.getBooleanExtra(WidgetIntents.EXTRA_COMPLETED, false);

        if (action == null) {
            finish();
            return;
        }

        if (WidgetIntents.ACTION_EDIT_TASK.equals(action) || WidgetIntents.ACTION_EDIT_NOTE.equals(action)) {
            openEditor(intent, action, widgetId, itemId);
            finish();
            return;
        }

        // Everything else reloads the widget, and possibly the server, before this activity closes. Finishing
        // earlier could let Android stop the process while the request is still in flight.
        new Thread(() -> {
            String error = null;
            try {
                if (WidgetIntents.ACTION_SET_MODE.equals(action)) {
                    updateConfig(widgetId, config -> config.withMode(value));
                } else if (WidgetIntents.ACTION_TOGGLE_SHOW_DONE.equals(action)) {
                    updateConfig(widgetId, config -> config.withShowDone(!config.showDone));
                } else {
                    WidgetStore store = new WidgetStore(this);
                    WidgetApi api = new WidgetApi(store.apiBase(), store.token());
                    if (WidgetIntents.ACTION_TOGGLE_TASK.equals(action)) {
                        api.setTaskCompleted(itemId, completed);
                    } else if (WidgetIntents.ACTION_DELETE_TASK.equals(action)) {
                        api.deleteTask(itemId);
                    } else if (WidgetIntents.ACTION_DELETE_NOTE.equals(action)) {
                        api.deleteNote(itemId);
                    }
                    // ACTION_REFRESH needs no change: the reload below is the whole job.
                }
            } catch (IOException e) {
                error = e.getMessage();
            }

            if (WidgetIntents.ACTION_SET_MODE.equals(action) || WidgetIntents.ACTION_TOGGLE_SHOW_DONE.equals(action)) {
                WidgetSync.refreshNow(this, widgetId);
            } else {
                WidgetSync.refreshAllNow(this);
            }

            String message = error;
            runOnUiThread(() -> {
                if (message != null) {
                    Toast.makeText(this, message, Toast.LENGTH_SHORT).show();
                }
                finish();
            });
        }).start();
    }

    private void openEditor(Intent from, String action, int widgetId, String itemId) {
        boolean task = WidgetIntents.ACTION_EDIT_TASK.equals(action);
        Intent editor = new Intent(this, QuickEditActivity.class)
                .putExtra(WidgetIntents.EXTRA_WIDGET_ID, widgetId)
                .putExtra(WidgetIntents.EXTRA_KIND, task ? WidgetIntents.KIND_TASK : WidgetIntents.KIND_NOTE)
                .putExtra(WidgetIntents.EXTRA_ITEM_ID, itemId)
                .putExtra(WidgetIntents.EXTRA_ITEM_TEXT, from.getStringExtra(WidgetIntents.EXTRA_ITEM_TEXT))
                .putExtra(WidgetIntents.EXTRA_ITEM_PRIORITY, from.getStringExtra(WidgetIntents.EXTRA_ITEM_PRIORITY));
        startActivity(editor);
    }

    /** Saves one widget's settings. The caller reloads that widget afterwards. */
    private void updateConfig(int widgetId, UnaryOperator<WidgetStore.Config> change) {
        if (widgetId < 0) return;
        WidgetStore store = new WidgetStore(this);
        store.saveConfig(widgetId, change.apply(store.config(widgetId)));
    }
}
