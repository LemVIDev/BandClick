package com.lemvi.bandclick

import java.io.*
import java.net.*
import java.security.SecureRandom
import java.util.concurrent.*
import kotlin.concurrent.thread

// One private IPv4 interface, no discovery broadcasts or internet relay.
// A peer can only authenticate and ask for clock samples. Only the host sends commands.
internal class LocalSession(
    private val socketFor: (InetAddress) -> Socket,
    private val event: (String) -> Unit
) : Closeable {
    companion object {
        const val PORT = 42816
        private const val LIMIT = 256 * 1024
        fun address(s: String): InetAddress {
            require(s.matches(Regex("""[0-9]{1,3}(\.[0-9]{1,3}){3}""")))
            val a = InetAddress.getByName(s)
            require(a is Inet4Address && a.isSiteLocalAddress && a.hostAddress == s)
            return a
        }
        private fun clock() = System.nanoTime() / 1e6
        private fun DataInputStream.frame(max: Int): String {
            val size = readInt()
            require(size in 1..max)
            return String(ByteArray(size).also { readFully(it) }, Charsets.UTF_8)
        }
    }

    private val sockets = ConcurrentHashMap.newKeySet<Socket>()
    private val members = ConcurrentHashMap.newKeySet<Peer>()
    @Volatile private var stopped = false
    @Volatile private var server: ServerSocket? = null
    @Volatile private var upstream: Peer? = null

    private val ids = java.util.concurrent.atomic.AtomicInteger()
    private inner class Peer(val socket: Socket) {
        val id = ids.incrementAndGet().toString()
        @Volatile var modern = false
        val input = DataInputStream(socket.getInputStream().buffered())
        private val queue = ArrayBlockingQueue<String>(16)
        init {
            socket.tcpNoDelay = true
            thread(isDaemon = true) {
                try {
                    val out = DataOutputStream(socket.getOutputStream().buffered())
                    while (!socket.isClosed) {
                        val bytes = (queue.poll(1, TimeUnit.SECONDS) ?: continue).toByteArray()
                        require(bytes.size <= LIMIT)
                        out.writeInt(bytes.size)
                        out.write(bytes)
                        out.flush()
                    }
                } catch (_: Exception) { socket.close() }
            }
        }
        fun send(data: String) { if (!queue.offer(data)) socket.close() }
    }

    fun host(ip: String) = thread(isDaemon = true) {
        try {
            val bind = address(ip)
            val pin = (100000 + SecureRandom().nextInt(900000)).toString()
            ServerSocket().use { listener ->
                server = listener
                if (stopped) return@thread
                listener.reuseAddress = true
                listener.bind(InetSocketAddress(bind, PORT))
                event("host|$pin")
                while (!stopped) {
                    val socket = listener.accept()
                    if (stopped || !socket.inetAddress.isSiteLocalAddress || sockets.size >= 24) {
                        socket.close()
                        continue
                    }
                    sockets.add(socket)
                    thread(isDaemon = true) { serve(socket, pin) }
                }
            }
        } catch (_: Exception) { if (!stopped) event("error|Could not host. Check the hotspot and address.") }
    }

    private fun serve(socket: Socket, pin: String) {
        var peer: Peer? = null
        try {
            if (stopped) return
            socket.soTimeout = 4000
            val p = Peer(socket)
            if (p.input.frame(32) != "BC2|$pin") return
            socket.soTimeout = 12000
            peer = p
            p.send("ok")
            p.send("cmd|{\"cmd\":\"hello2\"}")
            members.add(p)
            count()
            while (!stopped) {
                val stamp = p.input.frame(4096)
                if (stamp.startsWith("data|")) {
                    p.modern = true
                    event("data|" + p.id + "|" + stamp.substringAfter('|'))
                    continue
                }
                require(stamp.toDouble().isFinite())
                p.send("pong|$stamp|" + clock())
            }
        } catch (_: Exception) {
            // Bad handshake, timeout or member departure affects only this peer.
        } finally {
            socket.close()
            sockets.remove(socket)
            if (peer != null && members.remove(peer)) count()
        }
    }

    @Synchronized private fun count() { event("members|" + (members.size + 1)) }

    fun join(ip: String, pin: String) = thread(isDaemon = true) {
        var connected = false
        var problem = "Check the address and connect to the same hotspot."
        try {
            val addr = address(ip)
            socketFor(addr).use { socket ->
                sockets.add(socket)
                if (stopped) return@thread
                socket.connect(InetSocketAddress(addr, PORT), 4000)
                socket.soTimeout = 4000
                val p = Peer(socket)
                p.send("BC2|$pin")
                problem = "Check your six-digit session code."
                require(p.input.frame(16) == "ok")
                socket.soTimeout = 12000
                upstream = p
                connected = true
                event("joined|$pin")
                while (!stopped) {
                    val frame = p.input.frame(LIMIT)
                    require(frame.startsWith("data|host|") || frame.startsWith("pong|") || frame.startsWith("cmd|"))
                    event(frame)
                }
            }
        } catch (_: Exception) {
            if (!stopped) event(if (connected) "closed" else "error|$problem")
        }
    }

    fun side(value: String) {
        val target = value.substringBefore('|')
        val body = value.substringAfter('|')
        val host = upstream
        if (host != null) host.send("data|" + body)
        else members.filter { it.modern && (target == "*" || target == it.id) }
            .forEach { it.send("data|host|" + body) }
    }
    fun ping(stamp: String) {
        if (server != null) event("pong|$stamp|" + clock()) else upstream?.send(stamp)
    }
    fun broadcast(payload: String) {
        members.forEach { it.send("cmd|$payload") }
    }
    override fun close() {
        stopped = true
        server?.close()
        sockets.forEach { it.close() }
    }
}
