import { writeFile } from 'node:fs/promises';

const [port, targetText, command, argument = ''] = process.argv.slice(2);
if (!port || !targetText || !command) {
    throw new Error(
        '用法：node cdp_target.mjs <port> <target-url-fragment> '
        + '<eval|open|screenshot|reload-logs|viewport|click-point> [argument]',
    );
}

const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const page = targetText.startsWith('id:')
    ? targets.find(
        (target) => target.type === 'page' && target.id === targetText.slice(3),
    )
    : targets.filter(
        (target) => target.type === 'page' && target.url.includes(targetText),
    ).at(-1);
if (!page) {
    throw new Error(`未找到包含 ${targetText} 的页面`);
}

const socket = new WebSocket(page.webSocketDebuggerUrl);
let requestId = 0;
const pending = new Map();
const pageEvents = [];

socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data));
    const entry = pending.get(message.id);
    if (!entry) {
        if (message.method === 'Runtime.consoleAPICalled') {
            pageEvents.push({
                type: message.params.type,
                text: message.params.args
                    .map((value) => value.value ?? value.description ?? '')
                    .join(' '),
            });
        } else if (message.method === 'Runtime.exceptionThrown') {
            const details = message.params.exceptionDetails;
            pageEvents.push({
                type: 'exception',
                text: details.exception?.description ?? details.text,
            });
        } else if (message.method === 'Log.entryAdded') {
            pageEvents.push({
                type: message.params.entry.level,
                text: message.params.entry.text,
            });
        } else if (message.method === 'Network.loadingFailed') {
            pageEvents.push({
                type: 'network-failed',
                text: `${message.params.errorText} ${message.params.blockedReason ?? ''}`,
            });
        } else if (
            message.method === 'Network.responseReceived'
            && message.params.response.status >= 400
        ) {
            pageEvents.push({
                type: 'http',
                text: `${message.params.response.status} ${message.params.response.url}`,
            });
        }
        return;
    }
    pending.delete(message.id);
    if (message.error) {
        entry.reject(new Error(message.error.message));
    } else {
        entry.resolve(message.result);
    }
});

await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
});

const send = (method, params = {}) => new Promise((resolve, reject) => {
    requestId += 1;
    pending.set(requestId, { resolve, reject });
    socket.send(JSON.stringify({ id: requestId, method, params }));
});

if (command === 'eval') {
    const result = await send('Runtime.evaluate', {
        expression: argument,
        returnByValue: true,
        awaitPromise: true,
        userGesture: true,
    });
    console.log(JSON.stringify(result.result?.value ?? result, null, 2));
} else if (command === 'open') {
    await send('Page.navigate', { url: argument });
} else if (command === 'screenshot') {
    const result = await send('Page.captureScreenshot', {
        format: 'jpeg',
        quality: 70,
        captureBeyondViewport: false,
    });
    await writeFile(argument, Buffer.from(result.data, 'base64'));
    console.log(argument);
} else if (command === 'reload-logs') {
    await send('Runtime.enable');
    await send('Log.enable');
    await send('Network.enable');
    await send('Page.enable');
    await send('Page.reload', { ignoreCache: true });
    await new Promise((resolve) => setTimeout(
        resolve,
        Math.max(1000, Number(argument) || 6000),
    ));
    console.log(JSON.stringify(pageEvents, null, 2));
} else if (command === 'viewport') {
    const [width, height] = argument.split('x').map(Number);
    await send('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: false,
    });
    await send('Page.reload', { ignoreCache: false });
} else if (command === 'click-point') {
    const [x, y] = argument.split(',').map(Number);
    await send('Input.dispatchMouseEvent', {
        type: 'mousePressed',
        x,
        y,
        button: 'left',
        clickCount: 1,
    });
    await send('Input.dispatchMouseEvent', {
        type: 'mouseReleased',
        x,
        y,
        button: 'left',
        clickCount: 1,
    });
} else {
    throw new Error(`未知命令：${command}`);
}

socket.close();
