package com.sprevn.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class ProjectAttachmentStorage {
    public static final int MAX_BYTES = 10 * 1024 * 1024;
    private final ObjectMapper json;
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    @Value("${supabase.url:}") private String baseUrl;
    @Value("${supabase.service-role-key:}") private String key;
    @Value("${supabase.attachment-bucket:spr_project_attachments}") private String bucket;

    /** Dedicated private bucket; never change the visibility of an existing bucket. */
    void ensurePrivateBucket() throws IOException, InterruptedException {
        HttpResponse<String> result = bucketInfo();
        if (isMissing(result)) {
            HttpResponse<String> created = client.send(request("/bucket")
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of(
                        "id", bucket, "name", bucket, "public", false, "file_size_limit", MAX_BYTES))))
                    .build(), HttpResponse.BodyHandlers.ofString());
            // Another request may create the same bucket concurrently, so verify its actual state.
            result = bucketInfo();
            if (!successful(created.statusCode()) && !successful(result.statusCode())) {
                throw unavailable("첨부파일용 비공개 저장소를 생성하지 못했습니다.");
            }
        }
        requirePrivate(result);
    }

    private HttpResponse<String> bucketInfo() throws IOException, InterruptedException {
        return client.send(request("/bucket/" + bucket).GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    private boolean isMissing(HttpResponse<String> result) {
        if (result.statusCode() == 404) return true;
        if (result.statusCode() != 400) return false;
        try { return json.readTree(result.body()).path("statusCode").asInt() == 404; }
        catch (IOException e) { return false; }
    }

    private void requirePrivate(HttpResponse<String> result) throws IOException {
        if (!successful(result.statusCode())) throw unavailable("첨부파일 저장소를 확인하지 못했습니다.");
        JsonNode visibility = json.readTree(result.body()).path("public");
        if (!visibility.isBoolean() || visibility.asBoolean()) {
            throw unavailable("첨부파일 저장소는 비공개(Private) 상태여야 합니다.");
        }
    }

    public void upload(String fileId, byte[] bytes) throws IOException, InterruptedException {
        ensurePrivateBucket();
        HttpResponse<String> response = client.send(request("/object/" + bucket + "/" + fileId)
                .header("Content-Type", "application/octet-stream").header("x-upsert", "false")
                .POST(HttpRequest.BodyPublishers.ofByteArray(bytes)).build(), HttpResponse.BodyHandlers.ofString());
        if (!successful(response.statusCode())) throw unavailable("첨부파일 업로드에 실패했습니다. 저장소 설정과 용량을 확인해 주세요.");
    }

    public byte[] download(String fileId, long expectedSize) throws IOException, InterruptedException {
        // A private bucket must remain private. Do not provide a signed or public Storage URL.
        requirePrivate(bucketInfo());
        HttpResponse<InputStream> response = client.send(request("/object/authenticated/" + bucket + "/" + fileId)
                .GET().build(), HttpResponse.BodyHandlers.ofInputStream());
        try (InputStream stream = response.body()) {
            if (!successful(response.statusCode())) throw unavailable("저장소에서 첨부파일을 불러오지 못했습니다.");
            byte[] bytes = stream.readNBytes(MAX_BYTES + 1);
            if (bytes.length != expectedSize || bytes.length > MAX_BYTES) throw unavailable("첨부파일 크기가 일치하지 않습니다.");
            return bytes;
        }
    }

    public void delete(String fileId) throws IOException, InterruptedException {
        deleteAll(List.of(fileId));
    }

    public void deleteAll(List<String> fileIds) throws IOException, InterruptedException {
        if (fileIds.isEmpty()) return;
        HttpResponse<String> response = client.send(request("/object/" + bucket)
                .header("Content-Type", "application/json")
                .method("DELETE", HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of("prefixes", fileIds))))
                .build(), HttpResponse.BodyHandlers.ofString());
        if (!successful(response.statusCode()) && response.statusCode() != 404) throw unavailable("첨부파일 저장소 정리에 실패했습니다.");
    }

    private HttpRequest.Builder request(String path) {
        if (baseUrl == null || baseUrl.isBlank() || key == null || key.isBlank() || bucket == null || !bucket.matches("[a-zA-Z0-9_-]+")) {
            throw unavailable("Supabase 첨부파일 저장소 설정을 확인해 주세요.");
        }
        return HttpRequest.newBuilder(URI.create(baseUrl.replaceAll("/+$", "") + "/storage/v1" + path))
                .timeout(Duration.ofSeconds(90)).header("Authorization", "Bearer " + key).header("apikey", key);
    }

    private static boolean successful(int status) { return status >= 200 && status < 300; }
    private static ResponseStatusException unavailable(String message) { return new ResponseStatusException(HttpStatus.BAD_GATEWAY, message); }
}
