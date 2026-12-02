package se.marcelohcortez.keeptrack.widget;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Typeface;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.Window;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import androidx.core.content.ContextCompat;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Locale;

import se.marcelohcortez.keeptrack.R;

/**
 * The add and edit sheet for a widget: a task (title and priority) or a note. The mic uses the phone's speech
 * recognizer, the same engine the app's voice input uses, and fills the text as the user speaks.
 */
public final class QuickEditActivity extends Activity {

    private static final int REQUEST_MIC = 41;

    private int widgetId;
    private boolean task;
    private String itemId;
    private String boardId;
    private String priority = "normal";

    private EditText input;
    private TextView error;
    private TextView micStatus;
    private ImageView micButton;
    private TextView normalChoice;
    private TextView highChoice;
    private Button saveButton;
    private SpeechRecognizer recognizer;
    private String textBeforeSpeech = "";
    private boolean listening;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);

        Intent intent = getIntent();
        widgetId = intent.getIntExtra(WidgetIntents.EXTRA_WIDGET_ID, -1);
        task = !WidgetIntents.KIND_NOTE.equals(intent.getStringExtra(WidgetIntents.EXTRA_KIND));
        itemId = intent.getStringExtra(WidgetIntents.EXTRA_ITEM_ID);
        boardId = intent.getStringExtra(WidgetIntents.EXTRA_BOARD_ID);
        String text = intent.getStringExtra(WidgetIntents.EXTRA_ITEM_TEXT);
        String initialPriority = intent.getStringExtra(WidgetIntents.EXTRA_ITEM_PRIORITY);
        if (initialPriority != null) priority = initialPriority;

        setContentView(buildLayout(text == null ? "" : text));
        DialogSize.apply(this);
    }

    private View buildLayout(String initialText) {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundResource(R.drawable.widget_bg);
        int pad = dp(16);
        root.setPadding(pad, pad, pad, pad);

        TextView title = new TextView(this);
        title.setText(titleText());
        title.setTextSize(16);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        title.setTextColor(color(R.color.widget_text));
        root.addView(title);

        input = new EditText(this);
        input.setText(initialText);
        input.setSelection(initialText.length());
        input.setHint(task ? R.string.widget_task_hint : R.string.widget_note_hint);
        input.setTextSize(15);
        input.setTextColor(color(R.color.widget_text));
        input.setHintTextColor(color(R.color.widget_text_subtle));
        input.setBackgroundResource(R.drawable.widget_field);
        input.setPadding(dp(12), dp(10), dp(12), dp(10));
        input.setGravity(task ? Gravity.CENTER_VERTICAL : Gravity.TOP);
        if (task) {
            input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
            input.setMaxLines(4);
        } else {
            input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES | InputType.TYPE_TEXT_FLAG_MULTI_LINE);
            input.setMinLines(4);
            input.setMaxLines(8);
        }
        LinearLayout.LayoutParams inputParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        inputParams.setMargins(0, dp(10), 0, 0);
        root.addView(input, inputParams);

        // Voice row: the mic, and a line that says what it is doing.
        LinearLayout voice = new LinearLayout(this);
        voice.setOrientation(LinearLayout.HORIZONTAL);
        voice.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams voiceParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        voiceParams.setMargins(0, dp(6), 0, 0);
        root.addView(voice, voiceParams);

        micButton = new ImageView(this);
        micButton.setImageResource(R.drawable.ic_widget_mic);
        micButton.setColorFilter(color(R.color.widget_text_muted));
        micButton.setPadding(dp(10), dp(10), dp(10), dp(10));
        micButton.setBackgroundResource(R.drawable.widget_tab_on);
        micButton.setContentDescription(getString(R.string.widget_voice_start));
        micButton.setOnClickListener(v -> toggleListening());
        voice.addView(micButton, new LinearLayout.LayoutParams(dp(44), dp(44)));

        micStatus = new TextView(this);
        micStatus.setTextSize(12);
        micStatus.setTextColor(color(R.color.widget_text_muted));
        micStatus.setPadding(dp(10), 0, 0, 0);
        voice.addView(micStatus, new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            micButton.setVisibility(View.GONE);
            micStatus.setText(R.string.widget_voice_unavailable);
        }

        if (task) {
            LinearLayout priorities = new LinearLayout(this);
            priorities.setOrientation(LinearLayout.HORIZONTAL);
            LinearLayout.LayoutParams prioParams = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            prioParams.setMargins(0, dp(10), 0, 0);
            root.addView(priorities, prioParams);
            normalChoice = priorityChoice(R.string.widget_priority_normal, "normal");
            highChoice = priorityChoice(R.string.widget_priority_high, "high");
            priorities.addView(half(normalChoice));
            priorities.addView(half(highChoice));
            showPriority();
        }

        error = new TextView(this);
        error.setTextSize(12);
        error.setTextColor(color(R.color.widget_danger));
        error.setPadding(0, dp(8), 0, 0);
        root.addView(error);

        LinearLayout buttons = new LinearLayout(this);
        buttons.setOrientation(LinearLayout.HORIZONTAL);
        buttons.setGravity(Gravity.END);
        LinearLayout.LayoutParams buttonsParams = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        buttonsParams.setMargins(0, dp(12), 0, 0);
        root.addView(buttons, buttonsParams);

        Button cancel = textButton(R.string.widget_cancel, false);
        cancel.setOnClickListener(v -> finish());
        buttons.addView(cancel);

        saveButton = textButton(R.string.widget_save, true);
        saveButton.setOnClickListener(v -> save());
        buttons.addView(saveButton);
        return root;
    }

    private int titleText() {
        if (itemId == null) {
            return task ? R.string.widget_new_task : R.string.widget_new_note;
        }
        return task ? R.string.widget_edit_task : R.string.widget_edit_note;
    }

    private TextView priorityChoice(int labelRes, String value) {
        TextView view = new TextView(this);
        view.setText(labelRes);
        view.setTextSize(13);
        view.setGravity(Gravity.CENTER);
        view.setMinHeight(dp(40));
        view.setOnClickListener(v -> {
            priority = value;
            showPriority();
        });
        return view;
    }

    private void showPriority() {
        boolean high = "high".equals(priority);
        normalChoice.setTextColor(color(high ? R.color.widget_text_muted : R.color.widget_text));
        normalChoice.setBackgroundResource(high ? R.drawable.widget_field : R.drawable.widget_tab_on);
        highChoice.setTextColor(color(high ? R.color.widget_danger : R.color.widget_text_muted));
        highChoice.setBackgroundResource(high ? R.drawable.widget_tab_on : R.drawable.widget_field);
    }

    private Button textButton(int labelRes, boolean primary) {
        Button button = new Button(this);
        button.setText(labelRes);
        button.setAllCaps(false);
        button.setTextSize(14);
        button.setTextColor(color(primary ? R.color.widget_on_accent : R.color.widget_text));
        button.setBackgroundResource(primary ? R.drawable.widget_accent_button : R.drawable.widget_field);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, dp(40));
        params.setMargins(dp(8), 0, 0, 0);
        button.setLayoutParams(params);
        return button;
    }

    private void save() {
        String text = input.getText().toString().trim();
        if (text.isEmpty()) {
            error.setText(task ? R.string.widget_error_title : R.string.widget_error_body);
            return;
        }
        setBusy(true);
        String chosenPriority = priority;
        new Thread(() -> {
            WidgetStore store = new WidgetStore(this);
            WidgetApi api = new WidgetApi(store.apiBase(), store.token());
            try {
                if (task) {
                    if (itemId == null) {
                        api.createTask(text, chosenPriority, boardId);
                    } else {
                        api.updateTask(itemId, text, chosenPriority);
                    }
                } else {
                    if (itemId == null) {
                        api.createNote(text);
                    } else {
                        api.updateNote(itemId, text);
                    }
                }
                WidgetSync.refreshAllNow(this);
                runOnUiThread(this::finish);
            } catch (IOException e) {
                String message = e.getMessage();
                runOnUiThread(() -> {
                    setBusy(false);
                    error.setText(message);
                });
            }
        }).start();
    }

    private void setBusy(boolean busy) {
        saveButton.setEnabled(!busy);
        saveButton.setAlpha(busy ? 0.5f : 1f);
    }

    // ---- voice ----

    private void toggleListening() {
        if (listening) {
            stopListening();
            return;
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[] {Manifest.permission.RECORD_AUDIO}, REQUEST_MIC);
            return;
        }
        startListening();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQUEST_MIC) return;
        if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            startListening();
        } else {
            micStatus.setText(R.string.widget_voice_blocked);
        }
    }

    private void startListening() {
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(this);
            recognizer.setRecognitionListener(new Listener());
        }
        // Speech is added after whatever was typed, so the user can keep typing around it.
        textBeforeSpeech = input.getText().toString();
        error.setText("");
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag())
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        listening = true;
        micStatus.setText(R.string.widget_voice_listening);
        micButton.setColorFilter(color(R.color.widget_danger));
        recognizer.startListening(intent);
    }

    private void stopListening() {
        if (recognizer != null) recognizer.stopListening();
        listening = false;
        micStatus.setText("");
        micButton.setColorFilter(color(R.color.widget_text_muted));
    }

    private void showTranscript(ArrayList<String> matches) {
        if (matches == null || matches.isEmpty()) return;
        String spoken = matches.get(0).trim();
        String before = textBeforeSpeech.trim();
        String combined = before.isEmpty() ? spoken : before + " " + spoken;
        input.setText(combined);
        input.setSelection(combined.length());
    }

    private final class Listener implements RecognitionListener {
        @Override
        public void onPartialResults(Bundle partialResults) {
            showTranscript(partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION));
        }

        @Override
        public void onResults(Bundle results) {
            showTranscript(results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION));
            stopListening();
        }

        @Override
        public void onError(int errorCode) {
            // "No speech" and "timeout" just mean nothing was said; anything else is worth showing.
            boolean quiet = errorCode == SpeechRecognizer.ERROR_NO_MATCH
                    || errorCode == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
            stopListening();
            if (!quiet) {
                error.setText(R.string.widget_voice_failed);
            }
        }

        @Override public void onReadyForSpeech(Bundle params) {}
        @Override public void onBeginningOfSpeech() {}
        @Override public void onRmsChanged(float rmsdB) {}
        @Override public void onBufferReceived(byte[] buffer) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onEvent(int eventType, Bundle params) {}
    }

    @Override
    protected void onDestroy() {
        if (recognizer != null) {
            recognizer.destroy();
            recognizer = null;
        }
        super.onDestroy();
    }

    // ---- helpers ----

    /** Lets a choice share its row evenly with the others. */
    private TextView half(TextView view) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
        params.setMargins(0, 0, dp(6), 0);
        view.setLayoutParams(params);
        return view;
    }

    private int color(int res) {
        return ContextCompat.getColor(this, res);
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics()));
    }
}
