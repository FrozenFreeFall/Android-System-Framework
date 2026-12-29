package com.example.frameworklab;

import android.os.Bundle;
import android.os.IBinder;
import android.os.RemoteException;

public final class AIDLDemo extends IpcDemo {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        ipc("02   /   AIDL", "调用远端计算器",
                "每次把请求序号与 42 交给远端相加。对照手写 Binder，观察生成的代理类和服务进程。",
                CalculatorService.class);
    }

    @Override String invoke(IBinder target, int request) throws RemoteException {
        ICalculator proxy = ICalculator.Stub.asInterface(target);
        int server = proxy.getServerPid();
        long result = proxy.add(42, request);
        return proxy.getClass().getSimpleName() + " · 服务 PID " + server
                + "\n42 + " + request + " = " + result;
    }
}
