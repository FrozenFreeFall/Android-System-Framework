package com.example.frameworklab;

import android.app.Service;
import android.content.Intent;
import android.os.Binder;
import android.os.IBinder;
import android.os.Process;
import android.util.Log;

/** 进程 :aidl。接口编译后生成 Stub 和客户端使用的 Proxy。 */
public final class CalculatorService extends Service {
    private final ICalculator.Stub endpoint = new ICalculator.Stub() {
        @Override public int getServerPid() {
            return Process.myPid();
        }

        @Override public long add(int left, int right) {
            Log.i(LabActivity.TAG, "ICalculator.add · 调用方 " + Binder.getCallingPid()
                    + " · 服务 " + Process.myPid() + " · " + Thread.currentThread().getName());
            return (long) left + right;
        }
    };

    @Override public IBinder onBind(Intent intent) {
        return endpoint;
    }
}
