package com.example.frameworklab;

import android.content.Intent;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.TextView;

/** 七个示例共用一个入口。每个实验都可以用系统返回手势退出。 */
public final class MainActivity extends LabActivity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        page("ANDROID  /  FRAMEWORK", "原生实验室", "选择实验，在手机上观察进程、线程、窗口和通知。");
        entry("01", "Binder 跨进程调用", "手写 Parcel 与 transact", BinderDemo.class);
        entry("02", "AIDL 接口", "对照生成的 Proxy 与 Stub", AIDLDemo.class);
        entry("03", "Handler 消息队列", "按时投递与取消任务", HandlerDemo.class);
        entry("04", "Activity 返回栈", "区分新建、复用与出栈", ActivityStackDemo.class);
        entry("05", "Window 窗口", "对照 View 与 Dialog", WindowDemo.class);
        entry("06", "SystemUI 通知", "从通知渠道到点击回调", NotificationDemo.class);
        entry("07", "ANR 排队模拟", "比较阻塞与任务分流", ANRDemo.class);
    }

    private void entry(String number, String title, String hint, Class<?> screen) {
        LinearLayout row = panel();
        row.setBackground(ripple(0xffffffff, 20));
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setGravity(Gravity.CENTER_VERTICAL);
        TextView badge = text(row, number, 15, GREEN, true);
        badge.setGravity(Gravity.CENTER);
        badge.setLayoutParams(new LinearLayout.LayoutParams(dp(42), dp(42)));
        badge.setBackground(shape(0xffd9f6e9, 15));
        LinearLayout labels = new LinearLayout(this);
        labels.setOrientation(LinearLayout.VERTICAL);
        labels.setPadding(dp(14), 0, dp(8), 0);
        row.addView(labels, new LinearLayout.LayoutParams(0, -2, 1));
        text(labels, title, 17, INK, true);
        text(labels, hint, 14, MUTED, false);
        text(row, "›", 25, GREEN, false);
        row.setFocusable(true);
        row.setContentDescription(title + "，" + hint);
        row.setOnClickListener(view -> startActivity(new Intent(this, screen)));
    }
}
