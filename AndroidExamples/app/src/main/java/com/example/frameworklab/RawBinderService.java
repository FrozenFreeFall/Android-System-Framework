package com.example.frameworklab;

import android.app.Service;
import android.content.Intent;
import android.os.Binder;
import android.os.IBinder;
import android.os.Parcel;
import android.os.Process;
import android.os.RemoteException;
import android.util.Log;

/** 进程 :raw。onTransact 在 Binder 线程池上执行。 */
public final class RawBinderService extends Service {
    static final String DESCRIPTOR = "com.example.frameworklab.IEcho";
    static final int ECHO = IBinder.FIRST_CALL_TRANSACTION;
    private final Binder endpoint = new Binder() {
        @Override protected boolean onTransact(int code, Parcel data, Parcel reply, int flags)
                throws RemoteException {
            if (code != ECHO) return super.onTransact(code, data, reply, flags);
            data.enforceInterface(DESCRIPTOR);
            String message = data.readString();
            int callingPid = Binder.getCallingPid();
            Log.i(LabActivity.TAG, "onTransact · 调用方 " + callingPid + " · 服务 " + Process.myPid()
                    + " · " + Thread.currentThread().getName());
            reply.writeNoException();
            reply.writeInt(Process.myPid());
            reply.writeInt(callingPid);
            reply.writeString(message);
            return true;
        }
    };

    @Override public IBinder onBind(Intent intent) {
        return endpoint;
    }
}
