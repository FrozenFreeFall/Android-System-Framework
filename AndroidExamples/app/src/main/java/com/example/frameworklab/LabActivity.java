package com.example.frameworklab;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Gravity;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** 共享页面骨架，只负责绘制、记录和主线程回调。 */
abstract class LabActivity extends Activity {
    static final String TAG = "FrameworkLab";
    static final int INK = 0xff162e32, MUTED = 0xff496361, GREEN = 0xff00765b;
    final Handler main = new Handler(Looper.getMainLooper());
    Journal journal = new Journal(36);
    LinearLayout content;
    private LinearLayout controls;
    private TextView log;

    final int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    final void page(String label, String title, String description) {
        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(20), dp(18), dp(20), dp(32));
        scroll.addView(content);
        if (Build.VERSION.SDK_INT >= 30) {
            scroll.setOnApplyWindowInsetsListener((view, insets) -> {
                var safe = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return insets;
            });
        }
        setContentView(scroll);
        text(content, label, 13, GREEN, true);
        text(content, title, 29, INK, true).setPadding(0, dp(10), 0, dp(8));
        text(content, description, 16, MUTED, false);
    }

    final void experiment(String label, String title, String description) {
        page(label, title, description);
        controls = panel();
        LinearLayout history = panel();
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        history.addView(row);
        TextView heading = text(row, "实验记录", 18, INK, true);
        heading.setLayoutParams(new LinearLayout.LayoutParams(0, -2, 1));
        Button clear = button(row, "清空", false, () -> {
            journal.clear();
            log.setText("");
        });
        clear.setLayoutParams(new LinearLayout.LayoutParams(-2, -2));
        log = text(history, "", 14, MUTED, false);
        log.setTextIsSelectable(true);
        log.setTypeface(Typeface.MONOSPACE);
        log.setPadding(0, dp(10), 0, 0);
        log.setText(journal.render());
    }

    final void record(String message) {
        Log.i(TAG, getClass().getSimpleName() + " · " + message);
        journal.append(message);
        log.setText(journal.render());
    }

    final LinearLayout panel() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setBackground(shape(0xffffffff, 20));
        box.setPadding(dp(16), dp(12), dp(16), dp(16));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(16);
        content.addView(box, params);
        return box;
    }

    final TextView text(LinearLayout parent, String value, int size, int color, boolean bold) {
        TextView text = new TextView(this);
        text.setText(value);
        text.setTextSize(size);
        text.setTextColor(color);
        text.setLineSpacing(0, 1.15f);
        if (bold) text.setTypeface(Typeface.DEFAULT_BOLD);
        parent.addView(text);
        return text;
    }

    final Button action(String title, Runnable run) {
        return button(controls, title, controls.getChildCount() == 0, run);
    }

    private Button button(LinearLayout parent, String title, boolean primary, Runnable run) {
        Button button = new Button(this);
        button.setText(title);
        button.setAllCaps(false);
        button.setTextSize(16);
        button.setTextColor(primary ? 0xffffffff : GREEN);
        button.setMinHeight(dp(48));
        button.setMinimumHeight(dp(48));
        button.setPadding(dp(16), dp(10), dp(16), dp(10));
        button.setStateListAnimator(null);
        button.setBackground(ripple(primary ? GREEN : 0xffe6f6ef, 24));
        button.setOnClickListener(v -> run.run());
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(-1, -2);
        params.topMargin = dp(6);
        parent.addView(button, params);
        return button;
    }

    final GradientDrawable shape(int color, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(radius));
        return shape;
    }

    final RippleDrawable ripple(int color, int radius) {
        int tint = color == GREEN ? 0x33ffffff : 0x2500765b;
        return new RippleDrawable(ColorStateList.valueOf(tint), shape(color, radius), null);
    }

    @Override protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        super.onDestroy();
    }
}
