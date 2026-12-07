package com.zjzz.server.model;

public class StageProgressResponse {

    private final int attempts;
    private final int completions;
    private final Long bestDurationMs;
    private final String lastResult;

    public StageProgressResponse(
            int attempts,
            int completions,
            Long bestDurationMs,
            String lastResult
    ) {
        this.attempts = attempts;
        this.completions = completions;
        this.bestDurationMs = bestDurationMs;
        this.lastResult = lastResult;
    }

    public int getAttempts() {
        return attempts;
    }

    public int getCompletions() {
        return completions;
    }

    public Long getBestDurationMs() {
        return bestDurationMs;
    }

    public String getLastResult() {
        return lastResult;
    }
}
