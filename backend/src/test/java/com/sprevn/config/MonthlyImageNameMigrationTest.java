package com.sprevn.config;

import com.sprevn.mapper.ProjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.dao.DataAccessResourceFailureException;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.Mockito.*;

class MonthlyImageNameMigrationTest {
    @Test
    void runsGuardedDataRenameOnStartup() {
        ProjectMapper projects = mock(ProjectMapper.class);
        when(projects.renameMonthlyImageProject()).thenReturn(1, 0);
        MonthlyImageNameMigration migration = new MonthlyImageNameMigration(projects);
        var args = new DefaultApplicationArguments(new String[0]);
        assertDoesNotThrow(() -> migration.run(args));
        assertDoesNotThrow(() -> migration.run(args));
        verify(projects, times(2)).renameMonthlyImageProject();
        verifyNoMoreInteractions(projects);
    }

    @Test
    void doesNotPreventStartupIfDatabaseIsNotReady() {
        ProjectMapper projects = mock(ProjectMapper.class);
        when(projects.renameMonthlyImageProject()).thenThrow(new DataAccessResourceFailureException("unavailable"));
        assertDoesNotThrow(() -> new MonthlyImageNameMigration(projects).run(new DefaultApplicationArguments(new String[0])));
        verify(projects).renameMonthlyImageProject();
    }
}
