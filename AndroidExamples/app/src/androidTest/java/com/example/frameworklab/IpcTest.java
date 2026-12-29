package com.example.frameworklab;

import android.app.Service;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.os.IBinder;
import android.os.Process;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.After;
import org.junit.Test;
import static org.junit.Assert.*;

public class IpcTest {
    private final Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
    private final ArrayBlockingQueue<IBinder> connected = new ArrayBlockingQueue<>(1);
    private boolean bound;
    private final ServiceConnection connection = new ServiceConnection() {
        @Override public void onServiceConnected(ComponentName name, IBinder binder) {
            connected.offer(binder);
        }
        @Override public void onServiceDisconnected(ComponentName name) {}
    };

    private IBinder bind(Class<? extends Service> service) throws InterruptedException {
        bound = context.bindService(new Intent(context, service), connection, Context.BIND_AUTO_CREATE);
        assertTrue(bound);
        IBinder binder = connected.poll(5, TimeUnit.SECONDS);
        assertNotNull(binder);
        return binder;
    }

    @After public void disconnect() {
        if (bound) context.unbindService(connection);
    }

    @Test public void echoCrossesProcessBoundary() throws Exception {
        String echo = BinderDemo.echo(bind(RawBinderService.class), "进程测试");
        assertFalse(echo.startsWith("服务 PID " + Process.myPid() + " "));
        assertTrue(echo.endsWith("调用方 PID " + Process.myPid() + "\n进程测试"));
    }

    @Test public void aidlProxyReturnsLong() throws Exception {
        ICalculator calculator = ICalculator.Stub.asInterface(bind(CalculatorService.class));
        assertNotEquals(Process.myPid(), calculator.getServerPid());
        assertEquals(4294967294L, calculator.add(Integer.MAX_VALUE, Integer.MAX_VALUE));
    }
}
