import { writeFile } from 'node:fs/promises';

const command = process.argv[2];
const argument = process.argv[3] ?? '';

const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = targets.find(
    (target) => target.type === 'page' && target.url.includes('holopix.cn'),
);
if (!page) {
    throw new Error('未找到 Holopix 页面');
}

const socket = new WebSocket(page.webSocketDebuggerUrl);
let requestId = 0;
const pending = new Map();

socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data));
    if (!message.id) {
        return;
    }
    const entry = pending.get(message.id);
    if (!entry) {
        return;
    }
    pending.delete(message.id);
    if (message.error) {
        entry.reject(new Error(message.error.message));
    } else {
        entry.resolve(message.result);
    }
});

const send = (method, params = {}) => new Promise((resolve, reject) => {
    requestId += 1;
    pending.set(requestId, { resolve, reject });
    socket.send(JSON.stringify({ id: requestId, method, params }));
});

await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
});

if (command === 'eval') {
    const result = await send('Runtime.evaluate', {
        expression: argument,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true,
    });
    console.log(JSON.stringify(result.result?.value ?? result, null, 2));
} else if (command === 'screenshot') {
    const result = await send('Page.captureScreenshot', {
        format: 'png',
        captureBeyondViewport: true,
    });
    await writeFile(argument, Buffer.from(result.data, 'base64'));
    console.log(argument);
} else {
    throw new Error(`未知命令：${command}`);
}

socket.close();
