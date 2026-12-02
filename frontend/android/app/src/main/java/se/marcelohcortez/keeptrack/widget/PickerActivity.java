package se.marcelohcortez.keeptrack.widget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.graphics.Typeface;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;

import se.marcelohcortez.keeptrack.R;

/**
 * Picks a widget's board, or switches it to notes. It opens when a widget is placed (the setup screen) and
 * when the board name at the top of a widget is tapped.
 */
public final class PickerActivity extends Activity {

    private int widgetId = AppWidgetManager.INVALID_APPWIDGET_ID;
    private LinearLayout boardList;
    private TextView status;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        widgetId = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID,
                getIntent().getIntExtra(WidgetIntents.EXTRA_WIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID));

        // Placing a widget keeps it even if the user backs out: it then uses the default board.
        Intent result = new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
        setResult(RESULT_OK, result);

        setContentView(buildLayout());
        setFinishOnTouchOutside(true);
        DialogSize.apply(this);
        loadBoards();
    }

    private View buildLayout() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundResource(R.drawable.widget_bg);
        int pad = dp(16);
        root.setPadding(pad, pad, pad, pad);

        root.addView(heading(R.string.widget_show));
        LinearLayout modes = new LinearLayout(this);
        modes.setOrientation(LinearLayout.HORIZONTAL);
        modes.addView(half(choice(R.string.widget_tasks_label, v -> choose(WidgetStore.MODE_TASKS, null, null))));
        modes.addView(half(choice(R.string.widget_notes, v -> choose(WidgetStore.MODE_NOTES, null, null))));
        root.addView(modes);

        root.addView(heading(R.string.widget_board_heading));
        status = new TextView(this);
        status.setTextSize(13);
        status.setTextColor(ContextCompat.getColor(this, R.color.widget_text_muted));
        status.setText(R.string.widget_loading);
        root.addView(status);

        boardList = new LinearLayout(this);
        boardList.setOrientation(LinearLayout.VERTICAL);
        root.addView(boardList);
        return root;
    }

    private void loadBoards() {
        new Thread(() -> {
            WidgetStore store = new WidgetStore(this);
            try {
                JSONArray boards = new WidgetApi(store.apiBase(), store.token()).listBoards();
                runOnUiThread(() -> showBoards(boards));
            } catch (IOException e) {
                runOnUiThread(() -> status.setText(e.getMessage()));
            }
        }).start();
    }

    private void showBoards(JSONArray boards) {
        status.setVisibility(View.GONE);
        boardList.removeAllViews();
        boardList.addView(choice(R.string.widget_all_boards, v -> choose(WidgetStore.MODE_TASKS, null, null)));
        for (int i = 0; i < boards.length(); i++) {
            JSONObject board = boards.optJSONObject(i);
            if (board == null) continue;
            String id = board.optString("id");
            String name = board.optString("name");
            boardList.addView(choice(name, v -> choose(WidgetStore.MODE_TASKS, id, name)));
        }
    }

    /** Saves the choice, reloads the widget and closes the picker. */
    private void choose(String mode, String boardId, String boardName) {
        new Thread(() -> {
            if (widgetId != AppWidgetManager.INVALID_APPWIDGET_ID) {
                WidgetStore store = new WidgetStore(this);
                WidgetStore.Config current = store.config(widgetId);
                WidgetStore.Config next = mode.equals(WidgetStore.MODE_NOTES)
                        ? current.withMode(WidgetStore.MODE_NOTES)
                        : current.withBoard(boardId, boardName == null ? WidgetStore.ALL_BOARDS : boardName);
                store.saveConfig(widgetId, next);
                WidgetSync.refreshNow(this, widgetId);
            }
            runOnUiThread(this::finish);
        }).start();
    }

    private TextView heading(int textRes) {
        TextView view = new TextView(this);
        view.setText(textRes);
        view.setTextSize(12);
        view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setTextColor(ContextCompat.getColor(this, R.color.widget_text_muted));
        view.setPadding(0, dp(12), 0, dp(6));
        return view;
    }

    private TextView choice(int textRes, View.OnClickListener onClick) {
        return choice(getString(textRes), onClick);
    }

    private TextView choice(String text, View.OnClickListener onClick) {
        TextView view = new TextView(this);
        view.setText(text);
        view.setTextSize(15);
        view.setTextColor(ContextCompat.getColor(this, R.color.widget_text));
        view.setGravity(Gravity.CENTER_VERTICAL);
        view.setMinHeight(dp(44));
        view.setPadding(dp(12), 0, dp(12), 0);
        view.setBackgroundResource(R.drawable.widget_tab_on);
        view.setOnClickListener(onClick);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        params.setMargins(0, dp(4), 0, 0);
        view.setLayoutParams(params);
        return view;
    }

    /** Makes a choice share a row evenly with its neighbours. */
    private TextView half(TextView view) {
        LinearLayout.LayoutParams params = (LinearLayout.LayoutParams) view.getLayoutParams();
        params.width = 0;
        params.weight = 1f;
        params.setMargins(0, dp(4), dp(4), 0);
        view.setLayoutParams(params);
        return view;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
