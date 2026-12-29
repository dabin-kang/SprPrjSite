package com.sprevn.config;

import com.sprevn.mapper.ProjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Component;

/** Renames the existing archive in place; no schema or storage changes are required. */
@Component
@RequiredArgsConstructor
@Slf4j
public class MonthlyImageNameMigration implements ApplicationRunner {
    private final ProjectMapper projects;

    @Override
    public void run(ApplicationArguments args) {
        try {
            int changed = projects.renameMonthlyImageProject();
            if (changed > 0) log.info("월간이미지 프로젝트 명칭 변경 완료");
        } catch (DataAccessException e) {
            // Optional content migration must not prevent the rest of the site starting.
            log.warn("월간이미지 프로젝트 명칭 변경 실패: 다음 시작 시 재시도하거나 데이터 마이그레이션 SQL을 적용해 주세요.", e);
        }
    }
}
