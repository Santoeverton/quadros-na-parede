package br.quadros;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Entrega a página ao navegador do próprio Quest, só em http://localhost, que o navegador aceita como endereço seguro
 * para a realidade mista. Nenhum outro aparelho alcança este endereço, e nenhuma foto passa por aqui.
 */
final class Servidor {
    static final int PORTA = 8423;  // nunca mudar: o navegador guarda as fotos e as posições por endereço
    static final String ENDERECO = "http://localhost:" + PORTA + "/";
    interface Arquivos { InputStream abrir(String nome) throws IOException; }

    volatile long ultimo = System.currentTimeMillis();
    private final Arquivos arquivos;
    private final ServerSocket porta;
    private final ExecutorService fila = Executors.newFixedThreadPool(8);

    Servidor(Arquivos arquivos) throws IOException {
        this.arquivos = arquivos;
        porta = new ServerSocket(PORTA, 32, InetAddress.getByName("127.0.0.1"));
        new Thread(this::atender).start();
    }

    void parar() {
        try { porta.close(); } catch (IOException e) { /* já estava fechada */ }
        fila.shutdownNow();
    }

    private void atender() {
        while (!porta.isClosed()) {
            try {
                Socket s = porta.accept();
                fila.execute(() -> { try (Socket x = s) { um(x); } catch (Exception e) { /* o navegador desistiu */ } });
            } catch (Exception e) { /* fechou */ }
        }
    }

    private void um(Socket s) throws IOException {
        s.setSoTimeout(10000);
        InputStream in = s.getInputStream();
        ByteArrayOutputStream cab = new ByteArrayOutputStream();
        for (int c, fim = 0; fim < 4; ) {
            if ((c = in.read()) < 0 || cab.size() > 16384) return;
            cab.write(c);
            fim = c == (fim % 2 == 0 ? '\r' : '\n') ? fim + 1 : c == '\r' ? 1 : 0;
        }
        String[] linhas = cab.toString("UTF-8").split("\r\n"), pedido = linhas[0].split(" ");
        boolean daqui = false;
        for (String l : linhas) if (l.toLowerCase(Locale.ROOT).replace(" ", "").equals("host:localhost:" + PORTA)) daqui = true;
        if (pedido.length < 2 || !daqui) { dar(s, "403 Forbidden", "text/plain", new byte[0]); return; }
        String p = pedido[1].split("\\?")[0], n = p.equals("/") ? "index.html" : p.substring(1);
        if (pedido[0].equals("POST") && n.equals("vivo")) { ultimo = System.currentTimeMillis(); dar(s, "204 No Content", "text/plain", new byte[0]); return; }
        if (!pedido[0].equals("GET") || !n.matches("[a-z.]+\\.(html|js)")) { dar(s, "404 Not Found", "text/plain", new byte[0]); return; }
        ultimo = System.currentTimeMillis();
        byte[] corpo;
        try (InputStream f = arquivos.abrir(n)) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] parte = new byte[16384];
            for (int k; (k = f.read(parte)) > 0; ) b.write(parte, 0, k);
            corpo = b.toByteArray();
        } catch (IOException e) { dar(s, "404 Not Found", "text/plain", new byte[0]); return; }
        dar(s, "200 OK", n.endsWith("html") ? "text/html; charset=utf-8" : "text/javascript; charset=utf-8", corpo);
    }

    private static void dar(Socket s, String status, String tipo, byte[] b) throws IOException {
        OutputStream o = s.getOutputStream();
        o.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + tipo + "\r\nContent-Length: " + b.length + "\r\nCache-Control: no-store\r\nConnection: close\r\n"
                + "X-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; "
                + "style-src 'self' 'unsafe-inline'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        o.write(b);
        o.flush();
    }
}
