import {
    _decorator,
    Component,
} from 'cc';
import { RuntimeMapElement } from '../../models/StageModel';

const { ccclass, property } = _decorator;

/**
 * Runtime identity for a config-instantiated map element node.
 */
@ccclass('MapElementPrefab')
export class MapElementPrefab extends Component {
    @property
    elementId = '';

    @property
    elementType = '';

    @property
    elementLayer = '';

    @property
    renderMode = '';

    @property
    depth = 0;

    @property
    collision = false;

    @property
    elementWidth = 0;

    @property
    elementHeight = 0;

    bind(element: RuntimeMapElement): void {
        this.elementId = element.id;
        this.elementType = element.type;
        this.elementLayer = element.layer;
        this.renderMode = element.renderMode;
        this.depth = element.depth;
        this.collision = element.collision;
        this.elementWidth = element.width;
        this.elementHeight = element.height;
        this.node.setRotationFromEuler(0, 0, -element.rotation);
    }
}

