import {
    Color,
    Graphics,
    instantiate,
    Node,
    Prefab,
    resources,
    Sprite,
    SpriteFrame,
    UITransform,
} from 'cc';
import { loadPrefab } from '../core/PrefabLoader';
import {
    RuntimeMapElement,
    StageDefinition,
} from '../models/StageModel';
import { MapElementPrefab } from './prefabs/MapElementPrefab';

/**
 * Instantiates every map element from runtime config.
 * Collision-only elements remain hidden but still exist as inspectable nodes.
 */
export class MapElementView {
    private readonly elementsById = new Map<string, Node>();
    private readonly elements = new Map<string, RuntimeMapElement>();
    private readonly hiddenElements = new Set<RuntimeMapElement>();
    private readonly root: Node;
    private debugVisible = false;

    constructor(parent: Node) {
        this.root = new Node('MapElementInstances');
        this.root.layer = parent.layer;
        this.root.parent = parent;
        this.root.addComponent(UITransform);
    }

    get count(): number {
        return this.elementsById.size;
    }

    async initialize(stage: StageDefinition): Promise<void> {
        const ordered = [...stage.map.elements].sort(
            (left, right) => right.depth - left.depth,
        );
        await Promise.all(ordered.map(
            (element) => this.createElement(element),
        ));
        ordered.forEach((element, index) => {
            this.elementsById.get(element.id)?.setSiblingIndex(index);
        });
    }

    setDebugVisible(visible: boolean): void {
        this.debugVisible = visible;
        for (const element of this.elements.values()) {
            this.redrawPlaceholder(
                this.elementsById.get(element.id) ?? null,
                element,
            );
        }
    }

    elementNode(id: string): Node | null {
        return this.elementsById.get(id) ?? null;
    }

    private async createElement(element: RuntimeMapElement): Promise<void> {
        const node = new Node(`MapElement:${element.id}`);
        node.layer = this.root.layer;
        node.parent = this.root;
        node.setPosition(element.x, element.y, 0);
        const transform = node.addComponent(UITransform);
        transform.setContentSize(element.width, element.height);
        const identity = node.addComponent(MapElementPrefab);
        identity.bind(element);
        this.elementsById.set(element.id, node);
        this.elements.set(element.id, element);

        if (element.renderMode === 'baked') {
            this.hiddenElements.add(element);
            node.active = false;
            return;
        }
        if (element.renderMode === 'prefab' && element.prefab) {
            try {
                const prefab = await loadPrefab(element.prefab);
                this.attachPrefab(node, prefab, element);
            } catch (error: unknown) {
                console.warn(`[MapElement] Prefab 加载失败：${element.prefab}`, error);
                this.hiddenElements.add(element);
            }
        } else if (element.renderMode === 'sprite' && element.sprite) {
            try {
                const frame = await this.loadSpriteFrame(element.sprite);
                this.attachSprite(node, frame);
            } catch (error: unknown) {
                console.warn(`[MapElement] Sprite 加载失败：${element.sprite}`, error);
                this.hiddenElements.add(element);
            }
        } else {
            this.hiddenElements.add(element);
        }
        if (element.visible || this.debugVisible) {
            this.redrawPlaceholder(node, element);
        } else {
            node.active = false;
        }
    }

    private attachPrefab(
        node: Node,
        prefab: Prefab,
        element: RuntimeMapElement,
    ): void {
        const child = instantiate(prefab);
        child.parent = node;
        const transform = child.getComponent(UITransform);
        if (transform && transform.width > 0 && transform.height > 0) {
            child.setScale(
                element.width / transform.width,
                element.height / transform.height,
                1,
            );
        }
        node.active = element.visible;
    }

    private attachSprite(node: Node, frame: SpriteFrame): void {
        const sprite = node.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        sprite.spriteFrame = frame;
    }

    private loadSpriteFrame(path: string): Promise<SpriteFrame> {
        return new Promise<SpriteFrame>((resolve, reject) => {
            resources.load(path, SpriteFrame, (error, frame) => {
                if (error || !frame) {
                    reject(error ?? new Error(`图片加载失败：${path}`));
                    return;
                }
                resolve(frame);
            });
        });
    }

    private redrawPlaceholder(
        node: Node | null,
        element: RuntimeMapElement,
    ): void {
        if (!node) {
            return;
        }
        const sprite = node.getComponent(Sprite);
        if (sprite && !this.debugVisible) {
            return;
        }
        const debugNode = sprite ? this.ensureDebugNode(node) : node;
        debugNode.active = this.debugVisible;
        const graphics = debugNode.getComponent(Graphics)
            ?? debugNode.addComponent(Graphics);
        graphics.clear();
        if (!this.debugVisible && !this.hiddenElements.has(element)) {
            return;
        }
        node.active = element.visible || this.debugVisible;
        if (!node.active) {
            return;
        }
        graphics.fillColor = element.collision
            ? new Color(221, 92, 81, 38)
            : new Color(73, 158, 190, 38);
        graphics.strokeColor = element.collision
            ? new Color(255, 126, 112, 150)
            : new Color(108, 205, 234, 150);
        graphics.lineWidth = 1;
        graphics.rect(
            -element.width / 2,
            -element.height / 2,
            element.width,
            element.height,
        );
        graphics.fill();
        graphics.stroke();
    }

    private ensureDebugNode(parent: Node): Node {
        const existing = parent.getChildByName('DebugPlaceholder');
        if (existing) {
            return existing;
        }
        const child = new Node('DebugPlaceholder');
        child.layer = parent.layer;
        child.parent = parent;
        child.addComponent(UITransform);
        return child;
    }
}
