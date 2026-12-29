package com.example.frameworklab;

import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;

/** 仅在独立 HandlerThread 上模拟串行消息队列，不阻塞应用主线程。 */
public final class ANRDemo extends LabActivity {
    private final HandlerThread queueThread = new HandlerThread("SimulatedQueue");
    private final HandlerThread workerThread = new HandlerThread("BackgroundWork");
    private Handler queue;
    private Handler worker;
    private boolean running;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        queueThread.start();
        workerThread.start();
        queue = new Handler(queueThread.getLooper());
        worker = new Handler(workerThread.getLooper());
        experiment("07   /   ANR", "排队延迟实验",
                "用独立消息队列代替 UI 线程。先提交 700 ms 的工作，再投递探针。对照把工作移到另一条线程后的等待时间。");
        action("同一队列执行", () -> probe(false));
        action("分流到另一线程", () -> probe(true));
        record("仅模拟排队延迟，主线程始终可操作");
    }

    private void probe(boolean offload) {
        if (running) {
            record("当前实验尚未结束，请稍后再试");
            return;
        }
        running = true;
        Handler destination = offload ? worker : queue;
        record("耗时工作 → " + destination.getLooper().getThread().getName());
        destination.post(() -> {
            SystemClock.sleep(700);
            main.post(() -> {
                if (isDestroyed()) return;
                running = false;
                record("耗时工作完成");
            });
        });
        long posted = SystemClock.uptimeMillis();
        queue.post(() -> {
            long elapsed = SystemClock.uptimeMillis() - posted;
            main.post(() -> {
                if (!isDestroyed()) record("队列探针等待 " + elapsed + " ms");
            });
        });
    }

    @Override protected void onDestroy() {
        queueThread.quit();
        workerThread.quit();
        super.onDestroy();
    }
}
