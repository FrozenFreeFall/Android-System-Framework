package com.example.frameworklab;

import android.app.AlertDialog;
import android.os.Bundle;
import android.view.View;
import android.widget.TextView;

public final class WindowDemo extends LabActivity {
    private AlertDialog dialog;
    private TextView child;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        experiment("05   /   WINDOW", "窗口和视图",
                "普通子 View 复用 Activity 窗口。打开 Dialog 后，对照两个 DecorView 的窗口令牌和根对象。");
        action("添加或移除子 View", this::toggleChild);
        action("打开 Dialog 窗口", this::openDialog);
        action("查看窗口尺寸", () -> inspect("Activity", getWindow().getDecorView()));
        content.post(() -> inspect("Activity", getWindow().getDecorView()));
    }

    private void toggleChild() {
        if (child != null) {
            content.removeView(child);
            child = null;
            record("已移除子 View，Activity 窗口仍在");
            return;
        }
        child = new TextView(this);
        child.setText(R.string.child_label);
        child.setTextColor(GREEN);
        child.setTextSize(16);
        child.setPadding(dp(14), dp(14), dp(14), dp(14));
        child.setBackground(shape(0xffd9f6e9, 14));
        content.addView(child, 3);
        compare("子 View", child);
    }

    private void compare(String kind, View other) {
        View decor = getWindow().getDecorView();
        record(kind + " · " + (decor == other.getRootView() ? "同一棵" : "不同的") + "视图树 · "
                + (decor.getWindowToken() == other.getWindowToken() ? "相同" : "不同") + "窗口令牌");
    }

    private void inspect(String kind, View root) {
        if (root.isAttachedToWindow()) {
            record(kind + " · " + root.getWidth() + " × " + root.getHeight()
                    + " px · token #" + Integer.toHexString(System.identityHashCode(root.getWindowToken())));
        }
    }

    private void openDialog() {
        if (dialog != null && dialog.isShowing()) return;
        dialog = new AlertDialog.Builder(this)
                .setTitle("独立的 Dialog 窗口")
                .setMessage("关闭后查看实验记录。这里比较的是 View.getWindowToken() 返回的窗口标识。")
                .setPositiveButton("关闭窗口", null).create();
        dialog.setOnDismissListener(d -> {
            if (!isDestroyed()) record("Dialog 已关闭");
        });
        dialog.show();
        View decor = dialog.getWindow().getDecorView();
        decor.post(() -> {
            if (decor.isAttachedToWindow()) {
                compare("Dialog", decor);
                inspect("Dialog", decor);
            }
        });
    }

    @Override protected void onDestroy() {
        if (dialog != null) dialog.dismiss();
        super.onDestroy();
    }
}
