package com.sprevn.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sprevn.dto.HomeProjects;
import com.sprevn.entity.Project;
import com.sprevn.mapper.HomeProjectsMapper;
import com.sprevn.mapper.ProjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.sql.SQLException;
import java.util.*;

@Service
@RequiredArgsConstructor
public class HomeProjectsService {
    static final int MAX_PROJECTS = 3;
    private static final List<String> DEFAULT_STATIC = List.of("changwon-biennale", "bulmosan-goods");
    private static final Set<String> STATIC_KEYS = Set.of("changwon-biennale", "bulmosan-goods", "lantern-project");
    private final HomeProjectsMapper settingsMapper;
    private final ProjectMapper projects;
    private final ObjectMapper json;

    public HomeProjects get() {
        try {
            String stored = settingsMapper.find();
            return stored == null ? HomeProjects.defaults() : normalize(json.readValue(stored, HomeProjects.class));
        } catch (DataAccessException e) {
            if (!missingTable(e)) throw e;
            return HomeProjects.defaults();
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("메인 프로젝트 설정을 읽지 못했습니다.", e);
        }
    }

    public HomeProjects.View publicView() {
        HomeProjects settings = get();
        if (Boolean.TRUE.equals(settings.automatic())) {
            // Preserve the existing homepage: its two static cards followed by the first
            // public CMS cards, excluding equivalent static cards when present in the rows.
            List<Project> rows = projects.findActive(0, MAX_PROJECTS);
            List<String> keys = new ArrayList<>();
            for (String key : DEFAULT_STATIC) {
                if (rows.stream().noneMatch(row -> key.equals(row.getSlug()))) keys.add(key);
            }
            for (Project row : rows) keys.add(String.valueOf(row.getProjectId()));
            List<String> visible = keys.stream().limit(MAX_PROJECTS).toList();
            return new HomeProjects.View(visible,
                rows.stream().filter(row -> visible.contains(String.valueOf(row.getProjectId()))).toList());
        }
        List<String> keys = new ArrayList<>();
        List<Project> visible = new ArrayList<>();
        for (String key : settings.projectKeys()) {
            if (STATIC_KEYS.contains(key)) {
                keys.add(key);
            } else {
                // Never leak a deleted, draft or private project through a previously saved selection.
                projects.findByProjectId(Long.valueOf(key)).filter(HomeProjectsService::published)
                    .ifPresent(row -> { keys.add(key); visible.add(row); });
            }
        }
        return new HomeProjects.View(List.copyOf(keys), List.copyOf(visible));
    }

    public HomeProjects save(HomeProjects request) {
        HomeProjects settings = normalize(request);
        Set<String> identities = new HashSet<>();
        for (String key : settings.projectKeys()) {
            String identity = key;
            if (!STATIC_KEYS.contains(key)) {
                Project row = projects.findByProjectId(Long.valueOf(key)).filter(HomeProjectsService::published)
                    .orElseThrow(() -> new IllegalArgumentException("공개된 프로젝트만 선택할 수 있습니다. 목록을 새로고침해 주세요."));
                if (row.getSlug() != null && STATIC_KEYS.contains(row.getSlug())) identity = row.getSlug();
            }
            if (!identities.add(identity)) throw new IllegalArgumentException("같은 프로젝트를 중복 선택할 수 없습니다.");
        }
        final String serialized;
        try { serialized = json.writeValueAsString(settings); }
        catch (JsonProcessingException e) { throw new IllegalStateException("메인 프로젝트 설정을 저장하지 못했습니다.", e); }
        try { settingsMapper.save(serialized); }
        catch (DataAccessException e) {
            if (!missingTable(e)) throw e;
            try { settingsMapper.createTableIfMissing(); }
            catch (DataAccessException failure) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "메인 프로젝트 테이블을 만들지 못했습니다. Railway에서 마이그레이션을 실행해 주세요.", failure);
            }
            settingsMapper.save(serialized);
        }
        return settings;
    }

    static HomeProjects normalize(HomeProjects settings) {
        if (settings == null || settings.automatic() == null || settings.projectKeys() == null || settings.projectKeys().size() > MAX_PROJECTS)
            throw new IllegalArgumentException("메인 프로젝트는 최대 3개까지 선택할 수 있습니다.");
        if (settings.automatic()) return HomeProjects.defaults();
        Set<String> used = new HashSet<>();
        for (String key : settings.projectKeys()) {
            if (key == null || (!STATIC_KEYS.contains(key) && !validId(key)) || !used.add(key))
                throw new IllegalArgumentException("올바른 프로젝트를 중복 없이 선택해 주세요.");
        }
        return new HomeProjects(false, List.copyOf(settings.projectKeys()));
    }

    private static boolean validId(String value) {
        try { return value.matches("[1-9][0-9]{0,18}") && Long.parseLong(value) > 0; }
        catch (NumberFormatException e) { return false; }
    }

    private static boolean published(Project row) { return Integer.valueOf(1).equals(row.getStatus()); }
    private static boolean missingTable(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof SQLException sql && (sql.getErrorCode() == 1146 || "42S02".equals(sql.getSQLState()))) return true;
            if (cause.getCause() == cause) break;
        }
        return false;
    }
}
