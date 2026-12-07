package com.zjzz.server.model;

public class ProgressActionResponse {

    private final WalletResponse wallet;
    private final ProgressResponse progress;
    private final String message;

    public ProgressActionResponse(
            WalletResponse wallet,
            ProgressResponse progress,
            String message
    ) {
        this.wallet = wallet;
        this.progress = progress;
        this.message = message;
    }

    public WalletResponse getWallet() {
        return wallet;
    }

    public ProgressResponse getProgress() {
        return progress;
    }

    public String getMessage() {
        return message;
    }
}
