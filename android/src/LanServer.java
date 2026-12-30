package games.duoverse.arena;

import fi.iki.elonen.NanoWSD;
import java.net.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.*;

final class LanServer extends NanoWSD {
    interface Assets { InputStream open(String name) throws IOException; }
    private final Assets assets;
    private final ConcurrentMap<Integer, WebSocket> clients = new ConcurrentHashMap<>();
    private final BlockingQueue<String> events = new ArrayBlockingQueue<>(512);
    private final AtomicInteger next = new AtomicInteger();
    private final ExecutorService outgoing = Executors.newSingleThreadExecutor();
    private final Semaphore pending = new Semaphore(64);
    private DatagramSocket udp;

    LanServer(Assets assets) { super(8790); this.assets = assets; }

    void discover() throws IOException {
        udp = new DatagramSocket(8790);
        new Thread(() -> {
            while (!udp.isClosed()) {
                try {
                    DatagramPacket packet = new DatagramPacket(new byte[80], 80);
                    udp.receive(packet);
                    String msg = new String(packet.getData(), 0, packet.getLength(), StandardCharsets.US_ASCII);
                    if (packet.getAddress().isSiteLocalAddress() && msg.matches("DuoVerse/1 find [a-f0-9-]{36}")) {
                        byte[] body = msg.replace(" find ", " here ").getBytes(StandardCharsets.US_ASCII);
                        udp.send(new DatagramPacket(body, body.length, packet.getSocketAddress()));
                    }
                } catch (IOException ignored) { return; }
            }
        }, "DuoVerse discovery").start();
    }

    @Override public void stop() {
        if (udp != null) udp.close();
        super.stop();
        outgoing.shutdownNow();
    }

    String poll() {
        List<String> batch = new ArrayList<>();
        events.drainTo(batch, 128);
        return "[" + String.join(",", batch) + "]";
    }

    private boolean enqueue(int id, String type, Object payload) {
        return events.offer(new JSONArray(Arrays.asList(id, type, payload)).toString());
    }

    void send(int id, String message) {
        if (!pending.tryAcquire()) return;
        try {
            outgoing.execute(() -> {
                try {
                    WebSocket socket = clients.get(id);
                    if (socket != null) socket.send(message);
                } catch (IOException ignored) {
                } finally { pending.release(); }
            });
        } catch (RejectedExecutionException ignored) { pending.release(); }
    }

    void closeClient(int id) {
        WebSocket socket = clients.remove(id);
        if (socket != null) {
            try { socket.close(WebSocketFrame.CloseCode.NormalClosure, "", false); }
            catch (IOException ignored) {}
        }
    }

    @Override protected Response serveHttp(IHTTPSession session) {
        String file = session.getUri().substring(1);
        if (file.isEmpty()) file = "index.html";
        if (file.equals("engine.html") || file.equals("engine.js") || !file.matches("[a-z]+[.](js|css|png|ttf|html|txt)"))
            return newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, "");
        String type = file.endsWith(".js") ? "text/javascript" :
            file.endsWith(".css") ? "text/css" : file.endsWith(".png") ? "image/png" :
            file.endsWith(".ttf") ? "font/ttf" : file.endsWith(".txt") ? "text/plain" : "text/html";
        try { return newChunkedResponse(Response.Status.OK, type, assets.open(file)); }
        catch (IOException error) { return newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, ""); }
    }

    @Override protected WebSocket openWebSocket(IHTTPSession request) {
        return new WebSocket(request) {
            final int id = next.incrementAndGet();
            @Override protected void onOpen() {
                String host = request.getHeaders().get("host");
                if (!("http://" + host).equals(request.getHeaders().get("origin")) || clients.size() >= 8) {
                    closeClientDirect();
                    return;
                }
                clients.put(id, this);
                if (!enqueue(id, "open", "")) closeClientDirect();
            }
            private void closeClientDirect() {
                try { close(WebSocketFrame.CloseCode.PolicyViolation, "Invalid connection", false); }
                catch (IOException ignored) {}
            }
            @Override protected void onClose(WebSocketFrame.CloseCode code, String reason, boolean remote) {
                if (clients.remove(id) != null) enqueue(id, "close", "");
            }
            @Override protected void onMessage(WebSocketFrame frame) {
                byte[] payload = frame.getBinaryPayload();
                boolean binary = frame.getOpCode() == WebSocketFrame.OpCode.Binary;
                if (payload.length > (binary ? 48 : 1024)) { closeClientDirect(); return; }
                Object data = null;
                if (binary) {
                    JSONArray bytes = new JSONArray();
                    for (byte value : payload) bytes.put(value & 255);
                    data = bytes;
                }
                if (!binary) data = frame.getTextPayload();
                if (!enqueue(id, binary ? "binary" : "message", data)) closeClientDirect();
            }
            @Override protected void onPong(WebSocketFrame frame) {}
            @Override protected void onException(IOException error) {}
        };
    }
}
