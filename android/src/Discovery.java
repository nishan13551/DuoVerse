package games.duoverse.arena;

import java.net.*;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;

final class Discovery {
    static String find() {
        Set<String> hosts = new LinkedHashSet<>();
        String token = UUID.randomUUID().toString();
        byte[] query = ("DuoVerse/1 find " + token).getBytes(StandardCharsets.US_ASCII);
        try (DatagramSocket socket = new DatagramSocket()) {
            socket.setBroadcast(true);
            InetAddress broadcast = InetAddress.getByName("255.255.255.255");
            for (int attempt = 0; attempt < 3 && hosts.isEmpty(); attempt++) {
                socket.send(new DatagramPacket(query, query.length, broadcast, 8790));
                long deadline = System.nanoTime() + 600000000L;
                while (System.nanoTime() < deadline) {
                    socket.setSoTimeout((int)Math.max(1, (deadline - System.nanoTime()) / 1000000));
                    DatagramPacket packet = new DatagramPacket(new byte[80], 80);
                    try { socket.receive(packet); }
                    catch (SocketTimeoutException timeout) { break; }
                    String reply = new String(packet.getData(), 0, packet.getLength(), StandardCharsets.US_ASCII);
                    if (packet.getPort() == 8790 && packet.getAddress().isSiteLocalAddress()
                            && reply.equals("DuoVerse/1 here " + token))
                        hosts.add(packet.getAddress().getHostAddress());
                }
            }
        } catch (IOException | SecurityException ignored) { /* Manual IP remains available. */ }
        return String.join(",", hosts);
    }
}
