package com.example.frameworklab;

import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;

public final class HandlerDemo extends LabActivity {
    private final HandlerThread thread = new HandlerThread("AlbumWorker");
    private Handler worker;
    private final Runnable delayed = () -> record("执行延迟任务 · " + Thread.currentThread().getName());

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        thread.start();
        worker = new Handler(thread.getLooper());
        experiment("03   /   HANDLER", "消息队列",
                "先投递延迟任务，再投递即时任务。比较实际执行次序，或在 3 秒内移除延迟任务。");
        action("投递任务组", this::submit);
        action("取消延迟任务", () -> {
            if (!main.hasMessages(DELAYED)) {
                record("队列中没有可取消的延迟任务");
                return;
            }
            main.removeMessages(DELAYED);
            record("已从主线程队列移除延迟消息");
        });
        record("主线程 · " + Thread.currentThread().getName());
    }

    private static final int DELAYED = 1;

    private void submit() {
        main.removeMessages(DELAYED);
        android.os.Message task = android.os.Message.obtain(main, delayed);
        task.what = DELAYED;
        main.sendMessageDelayed(task, 3000);
        record("主线程投递延迟任务，最早 3 秒后执行");
        main.post(() -> record("主线程执行即时任务"));
        long start = SystemClock.uptimeMillis();
        worker.post(() -> {
            String sender = Thread.currentThread().getName();
            main.post(() -> record(sender + " → " + Thread.currentThread().getName()
                    + " · 往返 " + (SystemClock.uptimeMillis() - start) + " ms"));
        });
    }

    @Override protected void onDestroy() {
        thread.quitSafely();
        super.onDestroy();
    }
}
