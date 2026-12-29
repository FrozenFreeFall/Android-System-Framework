package com.example.frameworklab;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;

public final class NotificationDemo extends LabActivity {
    private static final int ID = 101;
    private static final String CHANNEL = "backup";
    private static final String OPEN = "com.example.frameworklab.OPEN_BACKUP";
    private NotificationManager manager;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        experiment("06   /   SYSTEMUI", "备份通知",
                "点击发送会发布一条本地实验通知。下拉查看，点击通知返回这里。重复发送会更新同一编号。");
        manager = getSystemService(NotificationManager.class);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "备份实验", NotificationManager.IMPORTANCE_DEFAULT));
        action("发送或更新通知", this::send);
        action("取消通知", () -> {
            manager.cancel(ID);
            record("已调用 cancel(" + ID + ")");
        });
        action("查看渠道设置", () -> startActivity(new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())
                .putExtra(Settings.EXTRA_CHANNEL_ID, CHANNEL)));
        if (state == null && OPEN.equals(getIntent().getAction())) record("从通知进入 · onCreate");
    }

    @Override protected void onResume() {
        super.onResume();
        record("应用通知" + (manager.areNotificationsEnabled() ? "已开启" : "未开启")
                + " · 渠道" + (channelOpen() ? "已开启" : "已关闭"));
    }

    private boolean channelOpen() {
        return manager.getNotificationChannel(CHANNEL).getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private void send() {
        if (Build.VERSION.SDK_INT >= 33 &&
                checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ID);
            return;
        }
        if (!manager.areNotificationsEnabled() || !channelOpen()) {
            record("应用或备份渠道已关闭，请检查设置");
            return;
        }
        Intent open = new Intent(this, NotificationDemo.class)
                .setAction(OPEN)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent click = PendingIntent.getActivity(this, ID, open,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notice = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_notice)
                .setContentTitle("照片已备份 · 实验通知")
                .setContentText("点击返回实验室，查看 PendingIntent 回调")
                .setContentIntent(click).setAutoCancel(true).build();
        manager.notify(ID, notice);
        record("已调用 notify(" + ID + ")，请下拉检查通知栏");
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != ID) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) send();
        else record("未授权，实验未发布通知");
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (OPEN.equals(intent.getAction())) record("收到通知点击 · onNewIntent");
    }
}
