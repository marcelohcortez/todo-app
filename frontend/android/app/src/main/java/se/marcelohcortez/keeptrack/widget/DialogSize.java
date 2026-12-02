package se.marcelohcortez.keeptrack.widget;

import android.app.Activity;
import android.util.DisplayMetrics;
import android.view.ViewGroup;

/** Sizes the small dialogs the widgets open: most of the screen width, but never wider than a phone card. */
final class DialogSize {

    private static final int MAX_WIDTH_DP = 380;
    private static final int MARGIN_DP = 16;

    private DialogSize() {}

    static void apply(Activity activity) {
        DisplayMetrics metrics = activity.getResources().getDisplayMetrics();
        int margin = Math.round(MARGIN_DP * metrics.density * 2);
        int maxWidth = Math.round(MAX_WIDTH_DP * metrics.density);
        int width = Math.min(metrics.widthPixels - margin, maxWidth);
        activity.getWindow().setLayout(width, ViewGroup.LayoutParams.WRAP_CONTENT);
    }
}
