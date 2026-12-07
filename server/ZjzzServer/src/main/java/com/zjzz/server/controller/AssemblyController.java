package com.zjzz.server.controller;

import com.zjzz.server.manager.AssemblyManager;
import com.zjzz.server.model.AssemblyValidationResult;
import com.zjzz.server.model.BlueprintSelection;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/assembly")
public class AssemblyController {

    private final AssemblyManager assemblyManager;

    public AssemblyController(AssemblyManager assemblyManager) {
        this.assemblyManager = assemblyManager;
    }

    @PostMapping("/validate")
    public AssemblyValidationResult validate(@RequestBody BlueprintSelection selection) {
        return assemblyManager.validate(selection);
    }
}
