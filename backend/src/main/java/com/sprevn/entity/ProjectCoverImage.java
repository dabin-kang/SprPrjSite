package com.sprevn.entity;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProjectCoverImage {
    private String coverId;
    private Long projectId;
    private int coverYear;
    private int coverMonth;
    private String fileName;
    private long sizeBytes;
    private long thumbnailBytes;
    private int width;
    private int height;
}
