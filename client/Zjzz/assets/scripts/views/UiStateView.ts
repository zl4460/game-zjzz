import {
    _decorator,
    Component,
    Label,
    Node,
} from 'cc';

const { ccclass } = _decorator;

export type UiStateKind = 'empty' | 'error' | 'offline' | 'loading';

export interface UiStateOptions {
    kind: UiStateKind;
    title?: string;
    description?: string;
    actionText?: string;
    onAction?: () => void;
}

const DEFAULT_COPY: Record<UiStateKind, { title: string; description: string }> = {
    empty: {
        title: '暂无内容',
        description: '这里还没有可显示的数据',
    },
    error: {
        title: '加载失败',
        description: '请稍后重试',
    },
    offline: {
        title: '连接已断开',
        description: '请检查网络后重试',
    },
    loading: {
        title: '加载中',
        description: '正在读取数据',
    },
};

@ccclass('UiStateView')
export class UiStateView extends Component {
    private initialized = false;
    private titleLabel: Label | null = null;
    private descriptionLabel: Label | null = null;
    private actionButton: Node | null = null;
    private actionLabel: Label | null = null;
    private icons: Record<UiStateKind, Node | null> = {
        empty: null,
        error: null,
        offline: null,
        loading: null,
    };
    private currentKind: UiStateKind = 'empty';
    private descriptionBase = '';
    private actionCallback: (() => void) | null = null;
    private loadingElapsed = 0;

    onLoad(): void {
        this.initialize();
    }

    initialize(): void {
        if (this.initialized) {
            return;
        }
        this.initialized = true;
        this.titleLabel = this.node
            .getChildByName('StateTitle')
            ?.getComponent(Label) ?? null;
        this.descriptionLabel = this.node
            .getChildByName('StateDescription')
            ?.getComponent(Label) ?? null;
        this.actionButton = this.node.getChildByName('RetryButton');
        this.actionLabel = this.actionButton
            ?.getChildByName('RetryLabel')
            ?.getComponent(Label) ?? null;
        this.icons = {
            empty: this.node.getChildByName('StateEmpty') ?? null,
            error: this.node.getChildByName('StateError') ?? null,
            offline: this.node.getChildByName('StateOffline') ?? null,
            loading: this.node.getChildByName('StateLoading') ?? null,
        };
        this.actionButton?.on(Node.EventType.TOUCH_END, this.handleAction, this);
        this.show({ kind: 'empty' });
    }

    show(options: UiStateOptions): void {
        this.initialize();
        this.node.active = true;
        this.currentKind = options.kind;
        this.loadingElapsed = 0;
        const fallback = DEFAULT_COPY[options.kind];
        if (this.titleLabel) {
            this.titleLabel.string = options.title ?? fallback.title;
        }
        this.descriptionBase = options.description ?? fallback.description;
        if (this.descriptionLabel) {
            this.descriptionLabel.string = options.kind === 'loading'
                ? `${this.descriptionBase}...`
                : this.descriptionBase;
        }
        for (const key of Object.keys(this.icons) as UiStateKind[]) {
            const icon = this.icons[key];
            if (icon) {
                icon.active = key === options.kind;
            }
        }
        const showAction = options.kind !== 'loading'
            && Boolean(options.onAction);
        this.actionCallback = showAction ? options.onAction ?? null : null;
        if (this.actionButton) {
            this.actionButton.active = showAction;
        }
        if (this.actionLabel) {
            this.actionLabel.string = options.actionText
                ?? (options.kind === 'empty' ? '刷新' : '重试');
        }
    }

    hide(): void {
        this.node.active = false;
    }

    update(deltaSeconds: number): void {
        if (!this.node.active || this.currentKind !== 'loading') {
            return;
        }
        this.loadingElapsed += deltaSeconds;
        const dots = (Math.floor(this.loadingElapsed * 3) % 3) + 1;
        if (this.descriptionLabel) {
            this.descriptionLabel.string = `${this.descriptionBase}${'.'.repeat(dots)}`;
        }
    }

    private handleAction(): void {
        this.actionCallback?.();
    }
}
