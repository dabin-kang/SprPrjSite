package com.sprevn.service;

import com.sprevn.entity.Project;
import com.sprevn.entity.ProjectCoverImage;
import com.sprevn.mapper.ProjectCoverImageMapper;
import com.sprevn.mapper.ProjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.*;
import java.sql.SQLException;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class ProjectCoverImageService {
    // Stable slug of the existing monthly-cover project. All other project pages remain unchanged.
    public static final String COVER_SLUG = "ydimage";
    private static final int MAX_PIXELS = 40_000_000;
    private static final int THUMBNAIL_EDGE = 640;
    private final ProjectMapper projects;
    private final ProjectCoverImageMapper mapper;
    private final ProjectAttachmentStorage storage;

    public Project archiveProject() {
        return projects.findBySlug(COVER_SLUG).orElseThrow(ProjectCoverImageService::notFound);
    }

    private void requireProject(Long projectId, boolean admin) {
        Project project = projects.findByProjectId(projectId).orElseThrow(ProjectCoverImageService::notFound);
        if (!COVER_SLUG.equals(project.getSlug()) || (!admin && !Integer.valueOf(1).equals(project.getStatus()))) {
            throw notFound();
        }
    }

    public List<ProjectCoverImage> list(Long projectId, boolean admin) {
        requireProject(projectId, admin);
        try { return mapper.findAll(projectId); }
        catch (DataAccessException e) { if (missingTable(e)) return List.of(); throw e; }
    }

    // No transaction around DDL or remote storage. The unique month index and compare-and-swap
    // update prevent concurrent uploads from silently replacing another administrator's image.
    public ProjectCoverImage save(Long projectId, int year, int month, String previousId, MultipartFile file)
            throws IOException, InterruptedException {
        requireProject(projectId, true);
        if (year < 1900 || year > 2100 || month < 1 || month > 12)
            throw new IllegalArgumentException("1900~2100년의 올바른 월을 선택해 주세요.");
        if (file == null || file.isEmpty() || file.getSize() > ProjectAttachmentStorage.MAX_BYTES)
            throw new IllegalArgumentException("이미지는 10MB 이하로 등록해 주세요.");
        String name = ProjectAttachmentService.validateFileName(file.getOriginalFilename());
        byte[] bytes = file.getBytes();
        Thumbnail preview = thumbnail(name, bytes);
        ProjectCoverImage old;
        try { old = mapper.findMonth(projectId, year, month); }
        catch (DataAccessException e) {
            if (!missingTable(e)) throw e;
            try { mapper.createTableIfMissing(); }
            catch (DataAccessException failure) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "대문이미지 테이블을 만들지 못했습니다. Railway에서 마이그레이션을 실행해 주세요.", failure);
            }
            old = mapper.findMonth(projectId, year, month);
        }
        if (old == null ? previousId != null : !old.getCoverId().equals(previousId))
            throw conflict();
        String id = UUID.randomUUID().toString();
        ProjectCoverImage image = new ProjectCoverImage(id, projectId, year, month, name, bytes.length,
            preview.bytes().length, preview.width(), preview.height());
        try {
            storage.upload(original(id), bytes);
            storage.upload(thumb(id), preview.bytes());
            int changed = old == null ? mapper.insert(image) : mapper.replace(image, old.getCoverId());
            if (changed != 1) throw conflict();
        } catch (DuplicateKeyException e) {
            cleanup(id);
            throw conflict();
        } catch (IOException | InterruptedException | RuntimeException e) {
            cleanup(id);
            throw e;
        }
        if (old != null) cleanup(old.getCoverId());
        return image;
    }

    public void delete(Long projectId, String id) {
        requireProject(projectId, true);
        ProjectCoverImage image = find(projectId, id);
        if (mapper.delete(projectId, image.getCoverId()) != 1) throw conflict();
        cleanup(id);
    }

    public Download download(Long projectId, String id, boolean admin, boolean thumbnail)
            throws IOException, InterruptedException {
        requireProject(projectId, admin);
        ProjectCoverImage image = find(projectId, id);
        return thumbnail
            ? new Download("thumbnail.jpg", storage.download(thumb(id), image.getThumbnailBytes()))
            : new Download(image.getFileName(), storage.download(original(id), image.getSizeBytes()));
    }

    private ProjectCoverImage find(Long projectId, String id) {
        if (id == null || !id.matches("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")) throw notFound();
        ProjectCoverImage image;
        try { image = mapper.find(projectId, id); }
        catch (DataAccessException e) { if (missingTable(e)) throw notFound(); throw e; }
        if (image == null) throw notFound();
        return image;
    }

    private static String original(String id) { return "cover/" + id + "/original"; }
    private static String thumb(String id) { return "cover/" + id + "/thumbnail"; }
    private void cleanup(String id) {
        try { storage.deleteAll(List.of(original(id), thumb(id))); }
        catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            log.warn("대문이미지 저장소 정리 필요: {}", id);
        }
    }

    static Thumbnail thumbnail(String name, byte[] bytes) throws IOException {
        String extension = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        if (name.lastIndexOf('.') < 1 || !List.of("jpg", "jpeg", "png").contains(extension))
            throw new IllegalArgumentException("JPG 또는 PNG 이미지만 등록할 수 있습니다.");
        ProjectAttachmentService.validateFormat(name, bytes);
        try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
            if (input == null) throw new IllegalArgumentException("이미지를 읽을 수 없습니다.");
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new IllegalArgumentException("이미지를 읽을 수 없습니다.");
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                int width = reader.getWidth(0), height = reader.getHeight(0);
                if (width < 1 || height < 1 || (long) width * height > MAX_PIXELS)
                    throw new IllegalArgumentException("이미지는 최대 4,000만 화소까지 등록할 수 있습니다.");
                // Decode a subsampled image rather than allocating the full-resolution original.
                var param = reader.getDefaultReadParam();
                int sample = Math.max(1, Math.max(width, height) / THUMBNAIL_EDGE);
                param.setSourceSubsampling(sample, sample, 0, 0);
                BufferedImage decoded = reader.read(0, param);
                double scale = Math.min(1.0, (double) THUMBNAIL_EDGE / Math.max(width, height));
                int w = Math.max(1, (int) Math.round(width * scale)), h = Math.max(1, (int) Math.round(height * scale));
                BufferedImage result = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
                Graphics2D graphics = result.createGraphics();
                try {
                    graphics.setColor(Color.WHITE);
                    graphics.fillRect(0, 0, w, h);
                    graphics.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
                    graphics.drawImage(decoded, 0, 0, w, h, null);
                } finally { graphics.dispose(); }
                ByteArrayOutputStream output = new ByteArrayOutputStream();
                if (!ImageIO.write(result, "jpeg", output)) throw new IOException("썸네일을 만들지 못했습니다.");
                return new Thumbnail(output.toByteArray(), width, height);
            } finally { reader.dispose(); }
        } catch (IOException e) {
            throw new IllegalArgumentException("손상되었거나 읽을 수 없는 이미지입니다.", e);
        }
    }

    record Thumbnail(byte[] bytes, int width, int height) {}
    public record Download(String fileName, byte[] bytes) {}

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "대문이미지 또는 전용 프로젝트를 찾을 수 없습니다.");
    }
    private static ResponseStatusException conflict() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "해당 월 이미지가 이미 등록되었거나 변경되었습니다. 목록을 새로고침한 뒤 교체해 주세요.");
    }
    private static boolean missingTable(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof SQLException sql && (sql.getErrorCode() == 1146 || "42S02".equals(sql.getSQLState()))) return true;
            if (cause.getCause() == cause) break;
        }
        return false;
    }
}
