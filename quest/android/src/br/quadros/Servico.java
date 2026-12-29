package br.quadros;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import java.io.IOException;
import java.util.concurrent.CountDownLatch;

/** Mantém o Servidor ligado enquanto a página estiver aberta. */
public class Servico extends Service {
    static final long PARADO = 20 * 60000L;  // sem sinal da página por esse tempo: desliga
    static volatile Servidor servidor;
    static volatile CountDownLatch pronto = new CountDownLatch(1);
    private final Handler relogio = new Handler(Looper.getMainLooper());

    @Override
    public void onCreate() {
        super.onCreate();
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("quadros", "Quadros na parede", NotificationManager.IMPORTANCE_LOW));
        startForeground(1, new Notification.Builder(this, "quadros").setContentTitle("Quadros na parede").setContentText("Aberto no navegador.").setSmallIcon(R.drawable.icone).build());
        CountDownLatch p = pronto;
        new Thread(() -> {
            try { servidor = new Servidor(n -> getAssets().open(n)); } catch (IOException e) { stopSelf(); }
            p.countDown();
        }).start();
        relogio.postDelayed(this::conferir, 60000);
    }

    private void conferir() {
        Servidor s = servidor;
        if (s == null || System.currentTimeMillis() - s.ultimo > PARADO) stopSelf(); else relogio.postDelayed(this::conferir, 60000);
    }

    @Override
    public int onStartCommand(Intent i, int f, int id) { return START_NOT_STICKY; }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public void onDestroy() {
        relogio.removeCallbacksAndMessages(null);
        Servidor s = servidor;
        servidor = null;
        pronto = new CountDownLatch(1);
        if (s != null) s.parar();
        super.onDestroy();
    }
}
