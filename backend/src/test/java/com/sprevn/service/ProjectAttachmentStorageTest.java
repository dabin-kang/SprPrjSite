package com.sprevn.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.*;

class ProjectAttachmentStorageTest {
    private final ObjectMapper json = new ObjectMapper();
    private final ProjectAttachmentStorage storage = new ProjectAttachmentStorage(json);
    private final AtomicBoolean exists = new AtomicBoolean(false);
    private final AtomicBoolean publicBucket = new AtomicBoolean(false);
    private final List<String> requests = java.util.Collections.synchronizedList(new ArrayList<>());
    private byte[] saved = new byte[0];
    private HttpServer server;

    @BeforeEach void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/storage/v1", this::handle);
        server.start();
        ReflectionTestUtils.setField(storage, "baseUrl", "http://127.0.0.1:" + server.getAddress().getPort());
        ReflectionTestUtils.setField(storage, "key", "test-only-key");
        ReflectionTestUtils.setField(storage, "bucket", "private-test");
    }

    @AfterEach void stop() { if (server != null) server.stop(0); }

    private void handle(HttpExchange exchange) throws java.io.IOException {
        String path = exchange.getRequestURI().getPath().substring("/storage/v1".length());
        String method = exchange.getRequestMethod();
        requests.add(method + " " + path);
        try {
            if (!"Bearer test-only-key".equals(exchange.getRequestHeaders().getFirst("Authorization"))
                || !"test-only-key".equals(exchange.getRequestHeaders().getFirst("apikey"))) {
                reply(exchange, 403, "denied"); return;
            }
            byte[] input = exchange.getRequestBody().readAllBytes();
            if (method.equals("GET") && path.equals("/bucket/private-test")) {
                reply(exchange, exists.get() ? 200 : 404, exists.get() ? "{\"public\":" + publicBucket.get() + "}" : "{\"statusCode\":\"404\"}");
            } else if (method.equals("POST") && path.equals("/bucket")) {
                var body = json.readTree(input);
                if (body.path("public").asBoolean(true) || !body.path("name").asText().equals("private-test")) {
                    reply(exchange, 400, "wrong bucket config"); return;
                }
                exists.set(true);
                reply(exchange, 200, "{}");
            } else if (method.equals("POST") && path.equals("/object/private-test/id")) {
                if (!"application/octet-stream".equals(exchange.getRequestHeaders().getFirst("Content-Type"))) { reply(exchange,400,"bad content type"); return; }
                saved = input;
                reply(exchange, 200, "{}");
            } else if (method.equals("GET") && path.equals("/object/authenticated/private-test/id")) {
                exchange.sendResponseHeaders(200, saved.length);
                exchange.getResponseBody().write(saved);
            } else if (method.equals("DELETE") && path.equals("/object/private-test")) {
                if (!json.readTree(input).path("prefixes").get(0).asText().equals("id")) { reply(exchange,400,"bad deletion"); return; }
                saved = new byte[0];
                reply(exchange, 200, "[]");
            } else reply(exchange, 404, "missing");
        } finally { exchange.close(); }
    }
    private void reply(HttpExchange exchange, int status, String body) throws java.io.IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.sendResponseHeaders(status, bytes.length);
        exchange.getResponseBody().write(bytes);
    }

    @Test void createsPrivateBucketUploadsDownloadsAndDeletesViaServerOnly() throws Exception {
        byte[] content = "%PDF-test".getBytes(StandardCharsets.UTF_8);
        storage.upload("id", content);
        assertTrue(exists.get());
        assertArrayEquals(content, storage.download("id", content.length));
        assertThrows(ResponseStatusException.class, () -> storage.download("id", 1));
        storage.delete("id");
        assertEquals(0, saved.length);
        assertTrue(requests.contains("POST /bucket"));
        assertTrue(requests.contains("GET /object/authenticated/private-test/id"));
        assertFalse(requests.stream().anyMatch(r -> r.contains("/object/public/")));
    }

    @Test void refusesExistingPublicBucketWithoutChangingVisibility() {
        exists.set(true); publicBucket.set(true);
        assertThrows(ResponseStatusException.class, () -> storage.upload("id", new byte[]{1}));
        assertEquals(List.of("GET /bucket/private-test"), requests);
    }
}
