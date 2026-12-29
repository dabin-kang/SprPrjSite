package com.sprevn.dto;

import com.sprevn.entity.Project;
import java.util.List;

/** Project identities: existing static slugs or the decimal ID of a CMS project. */
public record HomeProjects(Boolean automatic, List<String> projectKeys) {
    public static HomeProjects defaults() {
        return new HomeProjects(true, List.of());
    }

    /** Public cards are resolved against current publication state on every read. */
    public record View(List<String> projectKeys, List<Project> projects) {}
}
