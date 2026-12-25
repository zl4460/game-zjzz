import { MechBlueprintModel } from '../models/BlueprintModel';
import type { GrowthSlot } from '../models/PartGrowthModel';
import {
    BattleSettlementRequest,
    ServerBattleSettlement,
    ServerBattleStart,
    ServerBattleRewardCatalog,
    ServerBlueprint,
    ServerErrorBody,
    ServerLogin,
    ServerPartAction,
    ServerPlayerState,
    ServerSuccess,
} from '../models/ServerModel';
import {
    ArenaBoard,
    ProgressAction,
} from '../models/P1Model';
import type { EquipmentSlot, LoadoutSelection } from '../models/LoadoutModel';
import type { ServerLoadoutState } from '../models/LoadoutServerModel';
import type {
    CampaignBattleSettlementRequest,
    CampaignCatalog,
    CampaignOverview,
    CampaignQuestView,
    CampaignStageMode,
    CampaignStageRating,
    ServerCampaignBattleSettlement,
    ServerCampaignBattleStart,
    ServerCampaignRatingClaim,
} from '../models/CampaignModel';
import { KeyValueStorage } from './BlueprintStore';

const DEFAULT_BASE_URL = 'http://127.0.0.1:8080/api/v1';
const SESSION_KEY = 'zjzz.network.session.v1';
const BASE_URL_KEY = 'zjzz.network.base-url.v1';
const TOKEN_EXPIRY_MARGIN_MS = 30_000;

interface AuthSession {
    accessToken: string;
    expiresAtMs: number;
}

export interface NetworkManagerOptions {
    baseUrl?: string;
    playerKey?: string;
    nickname?: string;
    timeoutMs?: number;
    fetchImpl?: typeof fetch;
}

export interface BattleStartArgs {
    stageId: string;
    blueprintId: number;
    configVersion: string;
    loadoutSignature?: string;
}

export interface CampaignBattleStartArgs {
    stageId: string;
    blueprintId: number;
    configVersion: string;
    campaignVersion: string;
    mode: CampaignStageMode;
}

export interface LoadoutBlueprintSaveArgs {
    name: string;
    configVersion: string;
    selection: LoadoutSelection;
}

export class NetworkRequestError extends Error {
    constructor(
        readonly code: string,
        message: string,
        readonly status = 0,
        readonly requestId = '',
        readonly details: unknown = null,
    ) {
        super(message);
        this.name = 'NetworkRequestError';
    }
}

/**
 * P0 web preview REST client. Authentication and retry behavior stay outside
 * Model and View so the same rules can be tested without Cocos.
 */
export class NetworkManager {
    readonly baseUrl: string;
    readonly playerKey: string;
    readonly nickname: string;
    private readonly timeoutMs: number;
    private readonly fetchImpl: typeof fetch;
    private session: AuthSession | null;

    constructor(
        private readonly storage: KeyValueStorage,
        options: NetworkManagerOptions = {},
    ) {
        this.baseUrl = trimSlash(
            options.baseUrl
            ?? storage.getItem(BASE_URL_KEY)
            ?? DEFAULT_BASE_URL,
        );
        this.playerKey = options.playerKey ?? 'local-1';
        this.nickname = options.nickname ?? '开发机师';
        this.timeoutMs = options.timeoutMs ?? 8_000;
        this.fetchImpl = options.fetchImpl ?? fetch.bind(globalThis);
        this.session = this.readSession();
    }

    get authenticated(): boolean {
        return Boolean(
            this.session
            && this.session.expiresAtMs - TOKEN_EXPIRY_MARGIN_MS > Date.now(),
        );
    }

    async loginDev(): Promise<ServerLogin> {
        const login = await this.requestNoAuth<ServerLogin>(
            '/auth/dev',
            {
                method: 'POST',
                body: {
                    playerKey: this.playerKey,
                    nickname: this.nickname,
                },
            },
        );
        this.session = {
            accessToken: login.accessToken,
            expiresAtMs: Date.now() + login.expiresIn * 1000,
        };
        this.storage.setItem(SESSION_KEY, JSON.stringify(this.session));
        return login;
    }

    async loadPlayerState(): Promise<ServerPlayerState> {
        return this.requestAuthenticated<ServerPlayerState>(
            '/player/state',
            { method: 'GET' },
            true,
        );
    }

    async loadBattleRewardCatalog(): Promise<ServerBattleRewardCatalog> {
        return this.requestNoAuth<ServerBattleRewardCatalog>(
            '/catalog/battle-rewards',
            { method: 'GET' },
        );
    }

    async loadLoadoutState(): Promise<ServerLoadoutState> {
        return this.requestAuthenticated<ServerLoadoutState>(
            '/loadout/state',
            { method: 'GET' },
            true,
        );
    }

    async loadCampaignCatalog(): Promise<CampaignCatalog> {
        return this.requestNoAuth<CampaignCatalog>(
            '/catalog/campaign',
            { method: 'GET' },
        );
    }

    async loadCampaignOverview(): Promise<CampaignOverview> {
        return this.requestAuthenticated<CampaignOverview>(
            '/campaign/overview',
            { method: 'GET' },
            true,
        );
    }

    async startCampaignBattle(
        args: CampaignBattleStartArgs,
    ): Promise<ServerCampaignBattleStart> {
        return this.requestAuthenticated<ServerCampaignBattleStart>(
            `/campaign/stages/${encodeURIComponent(args.stageId)}/battles`,
            {
                method: 'POST',
                body: {
                    blueprintId: args.blueprintId,
                    configVersion: args.configVersion,
                    campaignVersion: args.campaignVersion,
                    mode: args.mode,
                },
            },
            false,
        );
    }

    async settleCampaignBattle(
        battleId: string,
        request: CampaignBattleSettlementRequest,
    ): Promise<ServerCampaignBattleSettlement> {
        return this.requestAuthenticated<ServerCampaignBattleSettlement>(
            `/campaign/battles/${encodeURIComponent(battleId)}/settle`,
            {
                method: 'POST',
                body: request,
            },
            true,
        );
    }

    async claimCampaignRating(
        stageId: string,
        mode: CampaignStageMode,
        rating: CampaignStageRating,
    ): Promise<ServerCampaignRatingClaim> {
        return this.requestAuthenticated<ServerCampaignRatingClaim>(
            `/campaign/stages/${encodeURIComponent(stageId)}`
                + `/modes/${encodeURIComponent(mode)}`
                + `/ratings/${encodeURIComponent(rating)}/claim`,
            { method: 'POST' },
            false,
        );
    }

    async acceptCampaignQuest(questId: string): Promise<CampaignQuestView> {
        return this.requestAuthenticated<CampaignQuestView>(
            `/campaign/quests/${encodeURIComponent(questId)}/accept`,
            { method: 'POST' },
            false,
        );
    }

    async saveLoadoutBlueprint(
        blueprintId: number,
        expectedVersion: number,
        request: LoadoutBlueprintSaveArgs,
    ): Promise<ServerLoadoutState> {
        return this.requestAuthenticated<ServerLoadoutState>(
            `/loadout/blueprints/${blueprintId}`,
            {
                method: 'PUT',
                headers: { 'If-Match': String(expectedVersion) },
                body: request,
            },
            false,
        );
    }

    async upgradeLoadoutSlot(
        slot: EquipmentSlot,
    ): Promise<ServerLoadoutState> {
        return this.requestAuthenticated<ServerLoadoutState>(
            `/loadout/slots/${encodeURIComponent(slot)}/upgrade`,
            { method: 'POST' },
            false,
        );
    }

    async equipLoadoutChip(
        itemId: string,
        socketIndex: number,
        chipId: string,
    ): Promise<ServerLoadoutState> {
        return this.requestAuthenticated<ServerLoadoutState>(
            `/loadout/items/${encodeURIComponent(itemId)}`
                + `/sockets/${socketIndex}`,
            {
                method: 'PUT',
                body: { chipId },
            },
            false,
        );
    }

    async removeLoadoutChip(
        itemId: string,
        socketIndex: number,
    ): Promise<ServerLoadoutState> {
        return this.requestAuthenticated<ServerLoadoutState>(
            `/loadout/items/${encodeURIComponent(itemId)}`
                + `/sockets/${socketIndex}`,
            { method: 'DELETE' },
            false,
        );
    }

    async repairCommander(): Promise<ProgressAction> {
        return this.requestAuthenticated<ProgressAction>(
            '/progress/repair',
            { method: 'POST' },
            false,
        );
    }

    async upgradeCommander(): Promise<ProgressAction> {
        return this.requestAuthenticated<ProgressAction>(
            '/progress/upgrade',
            { method: 'POST' },
            false,
        );
    }

    async claimSupply(): Promise<ProgressAction> {
        return this.requestAuthenticated<ProgressAction>(
            '/progress/supply',
            { method: 'POST' },
            false,
        );
    }

    async upgradeSlot(slotKey: GrowthSlot): Promise<ServerPartAction> {
        return this.requestAuthenticated<ServerPartAction>(
            `/hangar/slots/${encodeURIComponent(slotKey)}/upgrade`,
            { method: 'POST' },
            false,
        );
    }

    async equipChip(
        partId: string,
        socketIndex: number,
        chipId: string,
    ): Promise<ServerPartAction> {
        return this.requestAuthenticated<ServerPartAction>(
            `/parts/${encodeURIComponent(partId)}/sockets/${socketIndex}`,
            {
                method: 'PUT',
                body: { chipId },
            },
            false,
        );
    }

    async removeChip(
        partId: string,
        socketIndex: number,
    ): Promise<ServerPartAction> {
        return this.requestAuthenticated<ServerPartAction>(
            `/parts/${encodeURIComponent(partId)}/sockets/${socketIndex}`,
            { method: 'DELETE' },
            false,
        );
    }

    async loadArenaOpponents(): Promise<ArenaBoard> {
        return this.requestAuthenticated<ArenaBoard>(
            '/arena/opponents',
            { method: 'GET' },
            true,
        );
    }

    async saveBlueprint(
        blueprint: MechBlueprintModel,
        configVersion: string,
    ): Promise<ServerBlueprint> {
        if (blueprint.id === null) {
            throw new NetworkRequestError(
                'BLUEPRINT_ID_REQUIRED',
                '保存到服务端前必须先获得蓝图 ID',
            );
        }
        return this.requestAuthenticated<ServerBlueprint>(
            `/blueprints/${blueprint.id}`,
            {
                method: 'PUT',
                headers: { 'If-Match': String(blueprint.version) },
                body: {
                    name: blueprint.name,
                    configVersion,
                    selection: blueprint.selection,
                },
            },
            false,
        );
    }

    async startBattle(args: BattleStartArgs): Promise<ServerBattleStart> {
        return this.requestAuthenticated<ServerBattleStart>(
            '/battles',
            {
                method: 'POST',
                body: {
                    stageId: args.stageId,
                    blueprintId: args.blueprintId,
                    configVersion: args.configVersion,
                },
            },
            false,
        );
    }

    async startLoadoutBattle(
        args: BattleStartArgs,
    ): Promise<ServerBattleStart> {
        return this.requestAuthenticated<ServerBattleStart>(
            '/loadout/battles',
            {
                method: 'POST',
                body: {
                    stageId: args.stageId,
                    blueprintId: args.blueprintId,
                    configVersion: args.configVersion,
                },
            },
            false,
        );
    }

    async settleBattle(
        battleId: string,
        request: BattleSettlementRequest,
    ): Promise<ServerBattleSettlement> {
        return this.requestAuthenticated<ServerBattleSettlement>(
            `/battles/${encodeURIComponent(battleId)}/settle`,
            {
                method: 'POST',
                body: request,
            },
            true,
        );
    }

    clearSession(): void {
        this.session = null;
        this.storage.setItem(SESSION_KEY, '');
    }

    private async requestAuthenticated<T>(
        path: string,
        options: RequestOptions,
        retryTransient: boolean,
    ): Promise<T> {
        let reauthenticated = false;
        let attempt = 0;
        while (true) {
            const session = await this.ensureSession();
            try {
                return (await this.request<T>(
                    path,
                    options,
                    session.accessToken,
                )).data;
            } catch (error: unknown) {
                if (
                    !reauthenticated
                    && error instanceof NetworkRequestError
                    && error.status === 401
                    && (
                        error.code === 'AUTH_TOKEN_EXPIRED'
                        || error.code === 'AUTH_TOKEN_INVALID'
                        || error.code === 'AUTH_REQUIRED'
                    )
                ) {
                    this.clearSession();
                    reauthenticated = true;
                    continue;
                }
                if (retryTransient && attempt < 2 && isTransient(error)) {
                    attempt += 1;
                    await delay(120 * attempt);
                    continue;
                }
                throw error;
            }
        }
    }

    private async ensureSession(): Promise<AuthSession> {
        if (
            this.session
            && this.session.expiresAtMs - TOKEN_EXPIRY_MARGIN_MS > Date.now()
        ) {
            return this.session;
        }
        await this.loginDev();
        if (!this.session) {
            throw new NetworkRequestError(
                'AUTH_REQUIRED',
                '开发登录未返回访问令牌',
            );
        }
        return this.session;
    }

    private async requestNoAuth<T>(
        path: string,
        options: RequestOptions,
    ): Promise<T> {
        return (await this.request<T>(path, options, null)).data;
    }

    private async request<T>(
        path: string,
        options: RequestOptions,
        accessToken: string | null,
    ): Promise<ServerSuccess<T>> {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
        const headers: Record<string, string> = {
            Accept: 'application/json',
            'X-Request-Id': requestId(),
            ...(options.headers ?? {}),
        };
        const body = options.body === undefined
            ? undefined
            : JSON.stringify(options.body);
        if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
        }
        if (accessToken) {
            headers.Authorization = `Bearer ${accessToken}`;
        }

        let response: Response;
        try {
            response = await this.fetchImpl(`${this.baseUrl}${path}`, {
                method: options.method,
                headers,
                body,
                signal: controller.signal,
            });
        } catch (error: unknown) {
            if (controller.signal.aborted) {
                throw new NetworkRequestError(
                    'NETWORK_TIMEOUT',
                    '服务端请求超时',
                );
            }
            throw new NetworkRequestError(
                'NETWORK_ERROR',
                error instanceof Error ? error.message : '网络请求失败',
            );
        } finally {
            clearTimeout(timeout);
        }

        const payload = await readJson(response);
        if (!response.ok) {
            const bodyError = payload as ServerErrorBody | null;
            throw new NetworkRequestError(
                bodyError?.code ?? `HTTP_${response.status}`,
                bodyError?.message ?? `服务端请求失败：${response.status}`,
                response.status,
                bodyError?.requestId ?? '',
                bodyError?.details ?? null,
            );
        }
        if (!payload || typeof payload !== 'object') {
            throw new NetworkRequestError(
                'RESPONSE_INVALID',
                '服务端响应不是有效 JSON',
                response.status,
            );
        }
        return payload as ServerSuccess<T>;
    }

    private readSession(): AuthSession | null {
        const raw = this.storage.getItem(SESSION_KEY);
        if (!raw) {
            return null;
        }
        try {
            const value = JSON.parse(raw) as Partial<AuthSession>;
            if (
                typeof value.accessToken !== 'string'
                || typeof value.expiresAtMs !== 'number'
            ) {
                return null;
            }
            return value as AuthSession;
        } catch {
            return null;
        }
    }
}

interface RequestOptions {
    method: 'DELETE' | 'GET' | 'POST' | 'PUT';
    body?: unknown;
    headers?: Record<string, string>;
}

async function readJson(response: Response): Promise<unknown> {
    const text = await response.text();
    if (!text) {
        return null;
    }
    try {
        return JSON.parse(text) as unknown;
    } catch {
        return null;
    }
}

function isTransient(error: unknown): boolean {
    if (!(error instanceof NetworkRequestError)) {
        return false;
    }
    return (
        error.code === 'NETWORK_ERROR'
        || error.code === 'NETWORK_TIMEOUT'
        || error.status >= 500
    );
}

function trimSlash(value: string): string {
    return value.replace(/\/+$/, '');
}

function requestId(): string {
    return `zjzz-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function delay(milliseconds: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
