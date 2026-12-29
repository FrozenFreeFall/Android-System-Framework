package com.example.frameworklab;

import android.app.Service;
import android.content.ComponentName;
import android.content.Intent;
import android.content.ServiceConnection;
import android.os.IBinder;
import android.os.Process;
import android.os.RemoteException;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** 两种 IPC 共用连接和线程管理。绑定关系存在时，远端进程也可能尚未就绪。 */
abstract class IpcDemo extends LabActivity {
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private boolean bound;
    private IBinder remote;
    private Class<? extends Service> serviceClass;
    private int number;
    private final ServiceConnection connection = new ServiceConnection() {
        @Override public void onServiceConnected(ComponentName name, IBinder binder) {
            remote = binder;
            record("onServiceConnected · " + name.getShortClassName());
        }

        @Override public void onServiceDisconnected(ComponentName name) {
            remote = null;
            record("服务连接中断，等待系统重连");
        }

        @Override public void onBindingDied(ComponentName name) {
            disconnect();
            record("绑定失效，请重新绑定");
        }

        @Override public void onNullBinding(ComponentName name) {
            disconnect();
            record("服务没有返回 Binder");
        }
    };

    final void ipc(String label, String title, String description, Class<? extends Service> target) {
        serviceClass = target;
        experiment(label, title, description);
        action("发起一次调用", this::call);
        action("解除绑定", this::disconnect);
        action("重新绑定", this::connect);
        record("客户端 PID " + Process.myPid());
    }

    private void connect() {
        if (bound) {
            record("已有绑定，请等待连接或直接调用");
            return;
        }
        bound = bindService(new Intent(this, serviceClass), connection, BIND_AUTO_CREATE);
        record(bound ? "bindService 已提交" : "服务不可用");
    }

    private void disconnect() {
        if (bound) unbindService(connection);
        bound = false;
        remote = null;
        record("已解除绑定");
    }

    private void call() {
        IBinder target = remote;
        if (target == null) {
            record(bound ? "尚未连接，请稍后再试" : "请先重新绑定");
            return;
        }
        int request = ++number;
        record("提交请求 #" + request + " 到工作线程");
        io.execute(() -> {
            try {
                String result = invoke(target, request);
                main.post(() -> {
                    if (remote == target) record(result);
                });
            } catch (RemoteException | RuntimeException ex) {
                main.post(() -> {
                    if (!isDestroyed()) record("远端调用失败 · " + ex.getClass().getSimpleName());
                });
            }
        });
    }

    abstract String invoke(IBinder target, int request) throws RemoteException;

    @Override protected void onStart() {
        super.onStart();
        connect();
    }

    @Override protected void onStop() {
        if (bound) disconnect();
        super.onStop();
    }

    @Override protected void onDestroy() {
        io.shutdownNow();
        super.onDestroy();
    }
}
