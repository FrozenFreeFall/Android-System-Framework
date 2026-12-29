package com.example.frameworklab;

import android.os.Bundle;
import android.os.IBinder;
import android.os.Parcel;
import android.os.RemoteException;

public final class BinderDemo extends IpcDemo {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        ipc("01   /   BINDER", "手写跨进程调用",
                "发送带序号的消息，比较服务端与客户端 PID。解除绑定后再试一次。",
                RawBinderService.class);
    }

    @Override String invoke(IBinder target, int request) throws RemoteException {
        return echo(target, "来自相册的消息 #" + request);
    }

    // 客户端的读写顺序与 RawBinderService.onTransact 一一对应。
    static String echo(IBinder target, String message) throws RemoteException {
        Parcel data = Parcel.obtain();
        Parcel reply = Parcel.obtain();
        try {
            data.writeInterfaceToken(RawBinderService.DESCRIPTOR);
            data.writeString(message);
            if (!target.transact(RawBinderService.ECHO, data, reply, 0)) {
                throw new RemoteException("服务未处理该事务");
            }
            reply.readException();
            int server = reply.readInt();
            int caller = reply.readInt();
            return "服务 PID " + server + " · 调用方 PID " + caller + "\n" + reply.readString();
        } finally {
            reply.recycle();
            data.recycle();
        }
    }
}
