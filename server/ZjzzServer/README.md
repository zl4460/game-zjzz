# ZjzzServer

P0/P1 服务端 MVP。采用 Spring MVC：

```text
src/main/java/com/zjzz/server/
├── model/       # 实体、请求和响应模型
├── manager/     # 业务管理类
├── controller/  # REST 接口
└── repository/  # MySQL 访问
```

当前已实现部件目录、开发身份、玩家状态、蓝图乐观锁、开战、
幂等战斗结算，以及 P1 补给、维修、指挥升级、关卡进度和异步竞技对手。

## 环境

- JDK 11
- Maven 3.8+
- MySQL 8，或 Docker Desktop

本次验证使用 JDK 11 和 Maven 3.9.16。不要用 JDK 17/21
直接替代，除非同步升级 Spring Boot 3 和 Jakarta 包名。

## 本地数据库

```bash
cp .env.example .env
docker compose up -d
docker compose ps
```

默认数据库为 `zjzz`，连接账号为 `zjzz`。示例密码仅用于本地开发。

如果不用 Docker，可手动创建 MySQL 8 数据库，并设置：

```bash
export DB_URL='jdbc:mysql://127.0.0.1:3306/zjzz?useUnicode=true&characterEncoding=utf8&serverTimezone=UTC&allowPublicKeyRetrieval=true&useSSL=false'
export DB_USERNAME='zjzz'
export DB_PASSWORD='你的本地密码'
```

## 启动

```bash
mvn spring-boot:run
```

健康检查：

```bash
curl http://127.0.0.1:8080/actuator/health
```

Flyway 在启动时自动执行 `src/main/resources/db/migration` 中的迁移。

## 当前接口

```text
POST /api/v1/auth/dev
GET  /api/v1/catalog/parts
POST /api/v1/assembly/validate
GET  /api/v1/player/state
PUT  /api/v1/blueprints/{id}
POST /api/v1/battles
POST /api/v1/battles/{battleId}/settle
POST /api/v1/progress/supply
POST /api/v1/progress/repair
POST /api/v1/progress/upgrade
POST /api/v1/parts/{partId}/upgrade
PUT  /api/v1/parts/{partId}/sockets/{socketIndex}
DELETE /api/v1/parts/{partId}/sockets/{socketIndex}
GET  /api/v1/arena/opponents
```

除登录、目录和拼装校验外，接口需要
`Authorization: Bearer <accessToken>`。

开发身份默认关闭。仅本地开发时启用：

```bash
export DEV_AUTH_ENABLED=true
export DEV_AUTH_SECRET='至少 16 个字符的本地随机密钥'
```

开发登录：

```bash
curl -X POST http://127.0.0.1:8080/api/v1/auth/dev \
  -H 'Content-Type: application/json' \
  -d '{"playerKey":"local-1","nickname":"开发机师"}'
```

保存蓝图必须提交当前 `version`：

```text
If-Match: 0
```

同一战斗重复调用结算接口会返回第一次保存的结果，不会重复增加钱包，
也不会重复写入资源流水。

## 测试

```bash
mvn test
```

集成测试使用 H2 的 MySQL 兼容模式覆盖开发登录、蓝图乐观锁、开战、
重复结算和跨玩家越权。P1 测试覆盖补给冷却、竞技结算、维修和指挥升级；
成长测试覆盖部件强化、芯片槽解锁、芯片类型校验、卸下返还和蓝图属性同步。
正式运行仍使用 MySQL + Flyway。

## 当前边界

- 没有接入真实微信登录；需要 AppID、AppSecret 和服务端网络。
- 客户端已接入开发身份、服务端蓝图、战斗结算和 P1 经济闭环；微信登录仍待接入。
- 异步竞技当前使用防守快照池，完整玩家快照回放和排行尚未实现。
- 没有引入 Redis、消息队列和微服务拆分。
- 不提交 `.env`、生产密码或微信密钥。

## 下一步

1. 补真实玩家防守快照和排行。
2. 生产环境 MySQL/Flyway 迁移验收。
3. 接入微信登录、限频和运营安全策略。
