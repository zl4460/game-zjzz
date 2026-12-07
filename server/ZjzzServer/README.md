# ZjzzServer

P0 服务端骨架。采用 Spring MVC：

```text
src/main/java/com/zjzz/server/
├── model/       # 实体、请求和响应模型
├── manager/     # 业务管理类
├── controller/  # REST 接口
└── repository/  # MySQL 访问
```

当前已实现部件目录、开发身份、玩家状态、蓝图乐观锁、开战和
幂等战斗结算的 P0 MVC 链路。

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
重复结算和跨玩家越权。正式运行仍使用 MySQL + Flyway。

## 当前边界

- 没有接入真实微信登录；需要 AppID、AppSecret 和服务端网络。
- 正式客户端仍以本地蓝图和本地战斗结果为主，尚未接入微信登录和服务端同步。
- 没有引入 Redis、消息队列和微服务拆分。
- 不提交 `.env`、生产密码或微信密钥。

## 下一步

1. 安装 Maven 并验证启动。
2. 把客户端 `AssemblyManager` 与服务端规则做同一批测试向量。
3. 接入客户端服务端蓝图同步与战斗结算重试。
