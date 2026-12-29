
package com.sprevn.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.Map;
import java.time.Duration;
import java.io.InputStream;

@Service
public class SupabaseStorageService {

    @Value("${supabase.url:}")
    private String supabaseUrl;

    @Value("${supabase.service-role-key:}")
    private String serviceRoleKey;

    @Value("${supabase.storage-bucket:spr_sg}")
    private String bucket;

    private final HttpClient httpClient = HttpClient.newHttpClient();

    public String uploadProjectImage(
            MultipartFile file,
            String slug
    ) throws IOException, InterruptedException {

        if (supabaseUrl == null || supabaseUrl.isBlank()) {
            throw new IllegalStateException("SUPABASE_URL 설정이 없습니다.");
        }

        if (serviceRoleKey == null || serviceRoleKey.isBlank()) {
            throw new IllegalStateException(
                    "SUPABASE_SERVICE_ROLE_KEY 설정이 없습니다."
            );
        }

        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("이미지 파일을 선택해 주세요.");
        }

        if (file.getSize() > 5 * 1024 * 1024) {
            throw new IllegalArgumentException("이미지는 5MB 이하만 업로드할 수 있습니다.");
        }

        String contentType = file.getContentType();

        String extension;

        if ("image/jpeg".equals(contentType)) {
            extension = "jpg";
        } else if ("image/png".equals(contentType)) {
            extension = "png";
        } else if ("image/webp".equals(contentType)) {
            extension = "webp";
        } else {
            throw new IllegalArgumentException(
                    "JPG, PNG, WEBP 이미지만 업로드할 수 있습니다."
            );
        }

        if (slug == null || !slug.matches("[a-z0-9]+(?:-[a-z0-9]+)*")) {
            throw new IllegalArgumentException("올바르지 않은 프로젝트 URL 식별자입니다.");
        }

        String filePath = "projects/" + slug + "/"
                + UUID.randomUUID() + "." + extension;

        return upload(file, filePath, contentType);
    }

    public Map<String, String> uploadHomeMedia(MultipartFile file) throws IOException, InterruptedException {
        MediaFormat format = validateHomeMedia(file);
        String path = "spr_home/banners/" + UUID.randomUUID() + "." + format.extension();
        return Map.of("mediaPath", upload(file, path, format.contentType()), "type", format.type());
    }

    record MediaFormat(String type, String extension, String contentType, int maxMb) {}

    static MediaFormat validateHomeMedia(MultipartFile file) throws IOException {
        if (file == null || file.isEmpty()) throw new IllegalArgumentException("미디어 파일을 선택해 주세요.");
        String mime = file.getContentType();
        MediaFormat format = switch (mime == null ? "" : mime) {
            case "image/jpeg" -> new MediaFormat("IMAGE", "jpg", mime, 5);
            case "image/png" -> new MediaFormat("IMAGE", "png", mime, 5);
            case "image/webp" -> new MediaFormat("IMAGE", "webp", mime, 5);
            case "image/gif" -> new MediaFormat("GIF", "gif", mime, 10);
            case "video/mp4" -> new MediaFormat("VIDEO", "mp4", mime, 25);
            case "video/webm" -> new MediaFormat("VIDEO", "webm", mime, 25);
            default -> throw new IllegalArgumentException("JPG, PNG, WEBP, GIF, MP4, WEBM 파일만 등록할 수 있습니다.");
        };
        if (file.getSize() > format.maxMb() * 1024L * 1024L) {
            throw new IllegalArgumentException("선택한 파일은 " + format.maxMb() + "MB 이하만 업로드할 수 있습니다.");
        }
        byte[] header;
        try (InputStream stream = file.getInputStream()) {
            header = stream.readNBytes(16);
        }
        boolean match = switch (format.extension()) {
            case "jpg" -> starts(header, 0, 0xff, 0xd8, 0xff);
            case "png" -> starts(header, 0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
            case "webp" -> starts(header, 0, 'R', 'I', 'F', 'F') && starts(header, 8, 'W', 'E', 'B', 'P');
            case "gif" -> starts(header, 0, 'G', 'I', 'F', '8', '7', 'a') || starts(header, 0, 'G', 'I', 'F', '8', '9', 'a');
            case "mp4" -> starts(header, 4, 'f', 't', 'y', 'p');
            case "webm" -> starts(header, 0, 0x1a, 0x45, 0xdf, 0xa3);
            default -> false;
        };
        if (!match) throw new IllegalArgumentException("파일의 실제 형식이 확장자 또는 미디어 종류와 일치하지 않습니다.");
        return format;
    }

    private static boolean starts(byte[] bytes, int offset, int... expected) {
        if (bytes.length < offset + expected.length) return false;
        for (int i = 0; i < expected.length; i++) {
            if ((bytes[offset + i] & 0xff) != expected[i]) return false;
        }
        return true;
    }

    private String upload(MultipartFile file, String filePath, String contentType) throws IOException, InterruptedException {
        if (supabaseUrl == null || supabaseUrl.isBlank() || serviceRoleKey == null || serviceRoleKey.isBlank()) {
            throw new IllegalStateException("Supabase Storage 설정이 없습니다.");
        }
        String encodedPath = java.util.Arrays.stream(filePath.split("/"))
                .map(part -> URLEncoder.encode(part, StandardCharsets.UTF_8)
                        .replace("+", "%20"))
                .collect(java.util.stream.Collectors.joining("/"));

        String baseUrl = supabaseUrl.replaceAll("/+$", "");

        URI uploadUri = URI.create(
                baseUrl + "/storage/v1/object/"
                        + bucket + "/" + encodedPath
        );

        HttpRequest request = HttpRequest.newBuilder()
                .uri(uploadUri)
                .timeout(Duration.ofSeconds(100))
                .header("Authorization", "Bearer " + serviceRoleKey)
                .header("apikey", serviceRoleKey)
                .header("Content-Type", contentType)
                .header("x-upsert", "false")
                .POST(HttpRequest.BodyPublishers.ofByteArray(file.getBytes()))
                .build();

        HttpResponse<String> response = httpClient.send(
                request,
                HttpResponse.BodyHandlers.ofString()
        );

        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalStateException(
                    "Supabase 이미지 업로드 실패 (HTTP "
                            + response.statusCode() + "): "
                            + response.body()
            );
        }

        return filePath;
    }
}
