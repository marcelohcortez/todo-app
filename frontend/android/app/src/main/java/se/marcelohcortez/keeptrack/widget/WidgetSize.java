package se.marcelohcortez.keeptrack.widget;

import se.marcelohcortez.keeptrack.R;

/** The three widget sizes. Each has its own receiver, so the home-screen picker lists them separately. */
public enum WidgetSize {
    S4x2(WidgetProvider4x2.class, R.layout.widget_4x2),
    S4x4(WidgetProvider4x4.class, R.layout.widget_4x4),
    S4x6(WidgetProvider4x6.class, R.layout.widget_4x6);

    public final Class<?> provider;
    public final int layout;

    WidgetSize(Class<?> provider, int layout) {
        this.provider = provider;
        this.layout = layout;
    }

    /** The 4×2 widget is glanceable: two rows, no bottom bar. */
    public boolean compact() {
        return this == S4x2;
    }

    /** The 4×6 widget gets an expand button that opens the app. */
    public boolean expandable() {
        return this == S4x6;
    }

    public static WidgetSize forProvider(String className) {
        for (WidgetSize size : values()) {
            if (size.provider.getName().equals(className)) return size;
        }
        return null;
    }
}
