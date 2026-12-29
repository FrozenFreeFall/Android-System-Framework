package com.example.frameworklab;

import android.content.Intent;
import android.os.Bundle;
import android.os.Process;
import java.util.concurrent.atomic.AtomicInteger;

/** A 是入口，B 允许多次入栈。通过实例号而非类名区分页面是否复用。 */
public class ActivityStackDemo extends LabActivity {
    public static final class Detail extends ActivityStackDemo {}
    private static final AtomicInteger NEXT_ID = new AtomicInteger();
    private static final Journal EVENTS = new Journal(46);
    private final int instance = NEXT_ID.incrementAndGet();

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        journal = EVENTS;
        experiment("04   /   ACTIVITY STACK", "页面 " + name(),
                "任务 " + getTaskId() + "   ·   PID " + Process.myPid()
                        + "\n连续打开 B，再对照栈顶复用与清栈返回。记录由同一进程中的 A 和 B 共享。");
        action("新建 B   ·   standard", () -> startActivity(new Intent(this, Detail.class)));
        action("打开 B   ·   SINGLE_TOP", () -> startActivity(new Intent(this, Detail.class)
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)));
        action("返回 A   ·   CLEAR_TOP", () -> startActivity(new Intent(this, ActivityStackDemo.class)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP)));
        action("结束当前实例", this::finish);
        event("onCreate");
    }

    private String name() {
        return (this instanceof Detail ? "B" : "A") + " #" + instance;
    }

    private void event(String method) {
        record(name() + " · " + method);
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        event("onNewIntent");
    }

    @Override protected void onResume() {
        super.onResume();
        event("onResume");
    }

    @Override protected void onPause() {
        event("onPause");
        super.onPause();
    }

    @Override protected void onDestroy() {
        event("onDestroy");
        super.onDestroy();
    }
}
