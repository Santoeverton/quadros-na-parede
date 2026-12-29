package br.quadros;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.concurrent.TimeUnit;

/** Liga o servidor e abre a página no navegador do Quest, que é quem sabe fazer a realidade mista. */
public class Principal extends Activity {
    private TextView aviso;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        aviso = new TextView(this);
        aviso.setTextSize(20);
        aviso.setGravity(Gravity.CENTER);
        aviso.setPadding(40, 40, 40, 40);
        Button abrir = new Button(this);
        abrir.setText("Abrir os quadros");
        abrir.setOnClickListener(v -> abrir());
        l.addView(aviso);
        l.addView(abrir, new LinearLayout.LayoutParams(-2, -2));
        setContentView(l);
        abrir();
    }

    private void abrir() {
        aviso.setText("Abrindo no navegador...");
        startForegroundService(new Intent(this, Servico.class));
        new Thread(() -> {
            try { Servico.pronto.await(6, TimeUnit.SECONDS); } catch (InterruptedException e) { return; }
            boolean ligado = Servico.servidor != null;
            runOnUiThread(() -> {
                if (isDestroyed()) return;
                if (!ligado) { aviso.setText("Não consegui abrir. Feche o aplicativo e abra de novo."); return; }
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(Servidor.ENDERECO)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { startActivity(new Intent(i).setPackage("com.oculus.browser")); }
                catch (ActivityNotFoundException e) { aviso.setText("Não encontrei o navegador do Quest."); return; }
                aviso.setText("Os quadros estão abertos no navegador.");
            });
        }).start();
    }
}
