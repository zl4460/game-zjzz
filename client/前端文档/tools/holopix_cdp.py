#!/usr/bin/env python3
"""Minimal CDP helper for the user's visible Holopix Chrome session."""

import base64
import json
import sys
import urllib.request
from pathlib import Path

import websocket


def get_holopix_target():
    with urllib.request.urlopen('http://127.0.0.1:9222/json/list', timeout=5) as response:
        targets = json.load(response)
    for target in targets:
        if target.get('type') == 'page' and 'holopix.cn' in target.get('url', ''):
            return target
    raise RuntimeError('Holopix 页面不存在')


def send_command(socket, request_id, method, params):
    socket.send(json.dumps({
        'id': request_id,
        'method': method,
        'params': params,
    }))
    while True:
        message = json.loads(socket.recv())
        if message.get('id') == request_id:
            if 'error' in message:
                raise RuntimeError(message['error'])
            return message.get('result', {})


def main():
    if len(sys.argv) < 3:
        raise SystemExit('usage: holopix_cdp.py <eval|screenshot> <argument>')
    command = sys.argv[1]
    argument = sys.argv[2]
    target = get_holopix_target()
    socket = websocket.create_connection(target['webSocketDebuggerUrl'], timeout=30)
    try:
        if command == 'eval':
            result = send_command(socket, 1, 'Runtime.evaluate', {
                'expression': argument,
                'returnByValue': True,
                'awaitPromise': True,
                'userGesture': True,
            })
            value = result.get('result', {}).get('value')
            print(json.dumps(value if value is not None else result, ensure_ascii=False, indent=2))
        elif command == 'screenshot':
            result = send_command(socket, 1, 'Page.captureScreenshot', {
                'format': 'png',
                'captureBeyondViewport': True,
            })
            Path(argument).write_bytes(base64.b64decode(result['data']))
            print(argument)
        else:
            raise RuntimeError(f'unknown command: {command}')
    finally:
        socket.close()


if __name__ == '__main__':
    main()
