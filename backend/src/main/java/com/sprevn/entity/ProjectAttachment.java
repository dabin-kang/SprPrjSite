package com.sprevn.entity;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class ProjectAttachment {
    private String fileId;
    private Long projectId;
    private String fileName;
    private long sizeBytes;
    private int sortOrder;
}
