import {
    _decorator,
    BlockInputEvents,
    Color,
    Component,
    Label,
    Node,
    Sprite,
    tween,
    Tween,
    UITransform,
    Vec3,
    view,
} from 'cc';

const { ccclass } = _decorator;

export type UiToastTone = 'success' | 'info' | 'warning' | 'error';

export interface UiConfirmOptions {
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    showCancel?: boolean;
    showClose?: boolean;
    onConfirm?: () => void;
    onCancel?: () => void;
}

export type UiRewardTone = 'metal' | 'crystal' | 'xp' | 'item';

export interface UiRewardItem {
    name: string;
    amount: string;
    tone?: UiRewardTone;
}

export interface UiRewardOptions {
    title?: string;
    rewards: readonly UiRewardItem[];
    confirmText?: string;
}

const TOAST_COLORS: Record<UiToastTone, Color> = {
    success: new Color(113, 239, 182, 255),
    info: new Color(124, 231, 255, 255),
    warning: new Color(255, 187, 81, 255),
    error: new Color(255, 106, 106, 255),
};

const REWARD_COLORS: Record<UiRewardTone, Color> = {
    metal: new Color(255, 206, 105, 255),
    crystal: new Color(124, 231, 255, 255),
    xp: new Color(128, 235, 172, 255),
    item: new Color(234, 243, 249, 255),
};

@ccclass('UiFeedback')
export class UiFeedback extends Component {
    private initialized = false;
    private modalRoot: Node | null = null;
    private maskNode: Node | null = null;
    private modalDialog: Node | null = null;
    private modalTitle: Label | null = null;
    private modalMessage: Label | null = null;
    private rewardRoot: Node | null = null;
    private readonly rewardRows: Array<{
        node: Node;
        name: Label;
        amount: Label;
    }> = [];
    private confirmButton: Node | null = null;
    private confirmLabel: Label | null = null;
    private cancelButton: Node | null = null;
    private cancelLabel: Label | null = null;
    private closeButton: Node | null = null;
    private toastRoot: Node | null = null;
    private toastPanel: Node | null = null;
    private toastLabel: Label | null = null;
    private toastAccent: Sprite | null = null;
    private toastIcons: Record<UiToastTone, Node | null> = {
        success: null,
        info: null,
        warning: null,
        error: null,
    };
    private modalConfirm: (() => void) | null = null;
    private modalCancel: (() => void) | null = null;
    private toastRemaining = 0;
    private toastHiding = false;
    private toastY = 300;
    private loadingRoot: Node | null = null;
    private loadingMask: Node | null = null;
    private loadingMessage: Label | null = null;
    private loadingMessageText = '';
    private loadingElapsed = 0;
    private viewportWidth = 0;
    private viewportHeight = 0;

    onLoad(): void {
        this.initialize();
    }

    initialize(): void {
        if (this.initialized) {
            return;
        }
        this.initialized = true;
        this.modalRoot = this.node.getChildByName('ModalRoot');
        this.maskNode = this.modalRoot?.getChildByName('Mask') ?? null;
        this.modalDialog = this.modalRoot?.getChildByName('Dialog') ?? null;
        this.modalTitle = this.modalDialog
            ?.getChildByName('TitleLabel')
            ?.getComponent(Label) ?? null;
        this.modalMessage = this.modalDialog
            ?.getChildByName('MessageLabel')
            ?.getComponent(Label) ?? null;
        this.rewardRoot = this.modalDialog
            ?.getChildByName('RewardRoot') ?? null;
        this.rewardRows.length = 0;
        for (let index = 1; index <= 3; index += 1) {
            const row = this.rewardRoot?.getChildByName(`RewardRow${index}`)
                ?? null;
            const name = row?.getChildByName('RewardName')?.getComponent(Label)
                ?? null;
            const amount = row?.getChildByName('RewardAmount')?.getComponent(Label)
                ?? null;
            if (row && name && amount) {
                this.rewardRows.push({ node: row, name, amount });
            }
        }
        this.confirmButton = this.modalDialog
            ?.getChildByName('ConfirmButton') ?? null;
        this.confirmLabel = this.confirmButton
            ?.getChildByName('ConfirmLabel')
            ?.getComponent(Label) ?? null;
        this.cancelButton = this.modalDialog
            ?.getChildByName('CancelButton') ?? null;
        this.cancelLabel = this.cancelButton
            ?.getChildByName('CancelLabel')
            ?.getComponent(Label) ?? null;
        this.closeButton = this.modalDialog
            ?.getChildByName('CloseButton') ?? null;

        this.toastRoot = this.node.getChildByName('ToastRoot');
        this.toastPanel = this.toastRoot?.getChildByName('ToastPanel') ?? null;
        this.toastLabel = this.toastPanel
            ?.getChildByName('ToastLabel')
            ?.getComponent(Label) ?? null;
        this.toastAccent = this.toastPanel
            ?.getChildByName('ToastAccent')
            ?.getComponent(Sprite) ?? null;
        this.toastIcons = {
            success: this.toastPanel?.getChildByName('ToastSuccess') ?? null,
            info: this.toastPanel?.getChildByName('ToastInfo') ?? null,
            warning: this.toastPanel?.getChildByName('ToastWarning') ?? null,
            error: this.toastPanel?.getChildByName('ToastError') ?? null,
        };
        this.loadingRoot = this.node.getChildByName('LoadingRoot');
        this.loadingMask = this.loadingRoot?.getChildByName('LoadingMask') ?? null;
        this.loadingMessage = this.loadingRoot
            ?.getChildByName('LoadingPanel')
            ?.getChildByName('LoadingMessage')
            ?.getComponent(Label) ?? null;

        if (this.modalRoot) {
            const blocker = this.maskNode?.getComponent(BlockInputEvents)
                ?? this.maskNode?.addComponent(BlockInputEvents);
            if (blocker) {
                blocker.enabled = true;
            }
        }
        if (this.loadingMask) {
            const loadingBlocker = this.loadingMask.getComponent(BlockInputEvents)
                ?? this.loadingMask.addComponent(BlockInputEvents);
            if (loadingBlocker) {
                loadingBlocker.enabled = true;
            }
        }
        this.confirmButton?.on(Node.EventType.TOUCH_END, this.handleConfirm, this);
        this.cancelButton?.on(Node.EventType.TOUCH_END, this.handleCancel, this);
        this.closeButton?.on(Node.EventType.TOUCH_END, this.handleCancel, this);
        if (this.modalRoot) {
            this.modalRoot.active = false;
        }
        if (this.toastRoot) {
            this.toastRoot.active = false;
        }
        if (this.loadingRoot) {
            this.loadingRoot.active = false;
        }
        this.syncViewport();
    }

    showConfirm(options: UiConfirmOptions): Promise<boolean> {
        this.initialize();
        if (!this.modalRoot || !this.modalDialog) {
            return Promise.resolve(false);
        }
        if (this.modalRoot.active) {
            this.finishModal(false);
        }
        if (this.modalTitle) {
            this.modalTitle.string = options.title;
        }
        if (this.modalMessage) {
            this.modalMessage.node.active = true;
            this.modalMessage.string = options.message;
        }
        if (this.rewardRoot) {
            this.rewardRoot.active = false;
        }
        if (this.confirmLabel) {
            this.confirmLabel.string = options.confirmText ?? '确认';
        }
        if (this.cancelLabel) {
            this.cancelLabel.string = options.cancelText ?? '取消';
        }
        const showCancel = options.showCancel !== false;
        if (this.cancelButton) {
            this.cancelButton.active = showCancel;
        }
        if (this.confirmButton) {
            this.confirmButton.setPosition(showCancel ? 102 : 0, -112, 0);
        }
        if (this.closeButton) {
            this.closeButton.active = options.showClose !== false;
        }
        return new Promise<boolean>((resolve) => {
            this.modalConfirm = () => {
                options.onConfirm?.();
                resolve(true);
            };
            this.modalCancel = () => {
                options.onCancel?.();
                resolve(false);
            };
            this.modalRoot!.active = true;
            Tween.stopAllByTarget(this.modalDialog);
            this.modalDialog!.setScale(0.94, 0.94, 1);
            tween(this.modalDialog)
                .to(
                    0.14,
                    { scale: new Vec3(1, 1, 1) },
                    { easing: 'backOut' },
                )
                .start();
        });
    }

    async message(
        title: string,
        message: string,
        confirmText = '知道了',
    ): Promise<void> {
        await this.showConfirm({
            title,
            message,
            confirmText,
            showCancel: false,
        });
    }

    async showDetail(
        title: string,
        message: string,
        confirmText = '关闭',
    ): Promise<void> {
        await this.message(title, message, confirmText);
    }

    showRewards(options: UiRewardOptions): Promise<void> {
        this.initialize();
        if (!this.modalRoot || !this.modalDialog) {
            return Promise.resolve();
        }
        if (this.modalRoot.active) {
            this.finishModal(false);
        }
        if (this.modalTitle) {
            this.modalTitle.string = options.title ?? '获得奖励';
        }
        if (this.modalMessage) {
            this.modalMessage.node.active = false;
        }
        if (this.rewardRoot) {
            this.rewardRoot.active = true;
        }
        if (this.confirmLabel) {
            this.confirmLabel.string = options.confirmText ?? '收下';
        }
        if (this.cancelButton) {
            this.cancelButton.active = false;
        }
        if (this.closeButton) {
            this.closeButton.active = false;
        }
        if (this.confirmButton) {
            this.confirmButton.setPosition(0, -112, 0);
        }
        const visible = options.rewards.slice(0, this.rewardRows.length);
        const startY = (visible.length - 1) * 22;
        this.rewardRows.forEach((row, index) => {
            const item = visible[index];
            row.node.active = Boolean(item);
            if (!item) {
                return;
            }
            row.node.setPosition(0, startY - index * 44, 0);
            row.name.string = item.name;
            row.amount.string = item.amount;
            row.amount.color = REWARD_COLORS[item.tone ?? 'item'];
        });
        return new Promise<void>((resolve) => {
            this.modalConfirm = resolve;
            this.modalCancel = resolve;
            this.modalRoot!.active = true;
            Tween.stopAllByTarget(this.modalDialog);
            this.modalDialog!.setScale(0.94, 0.94, 1);
            tween(this.modalDialog)
                .to(
                    0.14,
                    { scale: new Vec3(1, 1, 1) },
                    { easing: 'backOut' },
                )
                .start();
        });
    }

    showLoading(title = '处理中', message = '正在处理，请稍候'): void {
        this.initialize();
        if (!this.loadingRoot) {
            return;
        }
        const titleLabel = this.loadingRoot
            .getChildByName('LoadingPanel')
            ?.getChildByName('LoadingTitle')
            ?.getComponent(Label) ?? null;
        if (titleLabel) {
            titleLabel.string = title;
        }
        this.loadingMessageText = message;
        if (this.loadingMessage) {
            this.loadingMessage.string = `${message}...`;
        }
        this.loadingElapsed = 0;
        this.loadingRoot.active = true;
    }

    hideLoading(): void {
        if (this.loadingRoot) {
            this.loadingRoot.active = false;
        }
    }

    toast(
        message: string,
        tone: UiToastTone = 'info',
        duration = 2.4,
    ): void {
        this.initialize();
        if (!this.toastRoot || !this.toastPanel) {
            return;
        }
        if (this.toastLabel) {
            this.toastLabel.string = message;
        }
        if (this.toastAccent) {
            this.toastAccent.color = TOAST_COLORS[tone];
        }
        for (const key of Object.keys(this.toastIcons) as UiToastTone[]) {
            const icon = this.toastIcons[key];
            if (icon) {
                icon.active = key === tone;
            }
        }
        this.toastRoot.active = true;
        this.toastRemaining = duration;
        this.toastHiding = false;
        Tween.stopAllByTarget(this.toastPanel);
        this.toastPanel.setPosition(0, this.toastY + 18, 0);
        tween(this.toastPanel)
            .to(
                0.16,
                { position: new Vec3(0, this.toastY, 0) },
                { easing: 'quadOut' },
            )
            .start();
    }

    update(deltaSeconds: number): void {
        if (this.loadingRoot?.active) {
            this.loadingElapsed += deltaSeconds;
            const dots = (Math.floor(this.loadingElapsed * 3) % 3) + 1;
            if (this.loadingMessage) {
                this.loadingMessage.string = `${this.loadingMessageText}${'.'.repeat(dots)}`;
            }
        }
        if (!this.toastRoot?.active || this.toastHiding) {
            return;
        }
        this.toastRemaining -= deltaSeconds;
        if (this.toastRemaining > 0 || !this.toastPanel) {
            return;
        }
        this.toastHiding = true;
        Tween.stopAllByTarget(this.toastPanel);
        tween(this.toastPanel)
            .to(
                0.18,
                { position: new Vec3(0, this.toastY + 18, 0) },
                { easing: 'quadIn' },
            )
            .call(() => {
                if (this.toastRoot) {
                    this.toastRoot.active = false;
                }
            })
            .start();
    }

    lateUpdate(): void {
        this.syncViewport();
    }

    private handleConfirm(): void {
        this.finishModal(true);
    }

    private handleCancel(): void {
        this.finishModal(false);
    }

    private finishModal(confirmed: boolean): void {
        if (!this.modalRoot) {
            return;
        }
        this.modalRoot.active = false;
        const callback = confirmed ? this.modalConfirm : this.modalCancel;
        this.modalConfirm = null;
        this.modalCancel = null;
        callback?.();
    }

    private syncViewport(): void {
        const visible = view.getVisibleSize();
        const width = Math.max(1334, visible.width);
        const height = Math.max(750, visible.height);
        if (
            Math.abs(width - this.viewportWidth) < 0.5
            && Math.abs(height - this.viewportHeight) < 0.5
        ) {
            return;
        }
        this.viewportWidth = width;
        this.viewportHeight = height;
        this.node.getComponent(UITransform)?.setContentSize(width, height);
        this.modalRoot?.getComponent(UITransform)?.setContentSize(width, height);
        this.maskNode?.getComponent(UITransform)?.setContentSize(width, height);
        this.toastRoot?.getComponent(UITransform)?.setContentSize(width, height);
        this.loadingRoot?.getComponent(UITransform)?.setContentSize(width, height);
        this.loadingMask?.getComponent(UITransform)?.setContentSize(width, height);
        this.toastY = height / 2 - 74;
        if (this.toastPanel && !this.toastRoot?.active) {
            this.toastPanel.setPosition(0, this.toastY, 0);
        }
    }
}
