import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = readFileSync(
    new URL('../src/components/controller.component.ts', import.meta.url),
    'utf8',
);
const compiled = ts.transpileModule(source, {
    compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        experimentalDecorators: true,
    },
}).outputText;
const exports = {};

runInNewContext(compiled, {
    exports,
    require: (name) => (name === '@angular/core' ? { Component: () => (target) => target } : {}),
    setTimeout,
    clearTimeout,
});

function setup(initial = 0.5, max = 1) {
    const component = Object.assign(Object.create(exports.ControllerComponent.prototype), {
        scrolling: new Map(),
        softUnitySnap: true,
        last: 0,
    });
    const commands = [];
    component.command = (command) => commands.push(command);
    const fader = { controlId: 'test', displayName: 'Test', max, locked: false };
    const input = {
        value: String(initial),
        disabled: false,
        isConnected: true,
        clientHeight: 300,
        style: { setProperty() {} },
    };

    function scroll(deltaY, options = {}) {
        const event = {
            currentTarget: input,
            deltaY,
            deltaMode: 0,
            ctrlKey: false,
            prevented: false,
            preventDefault() {
                this.prevented = true;
            },
            ...options,
        };
        component.scroll(fader, event);

        return event;
    }

    return { component, commands, fader, input, scroll };
}

test('scrolling changes the fader within its limits and sends the final value', async () => {
    const { component, commands, input, scroll } = setup(0.5, 0.6);
    assert.equal(scroll(-100).prevented, true);
    assert.equal(Number(input.value), 0.52);
    scroll(-1000);
    assert.equal(Number(input.value), 0.6);
    input.value = '0.52';
    await new Promise((resolve) => setTimeout(resolve, 120));
    assert.equal(commands.at(-1).value, 0.6);

    scroll(10000);
    assert.equal(Number(input.value), 0);
    component.ngOnDestroy();
});

test('small scrolls can pass through unity snap, even after pausing', async () => {
    const { component, input, scroll } = setup(0.74);
    scroll(-25);
    assert.equal(Number(input.value), 0.75);
    scroll(-100);
    assert.ok(Number(input.value) > 0.75);
    await new Promise((resolve) => setTimeout(resolve, 120));
    input.value = '0.75';
    scroll(-3);
    assert.ok(Number(input.value) > 0.75);
    component.ngOnDestroy();
});

test('disabled and zoom scrolls are ignored and dragging cancels a pending scroll', async () => {
    const { component, commands, fader, input, scroll } = setup();
    input.disabled = true;
    assert.equal(scroll(-100).prevented, false);
    input.disabled = false;
    assert.equal(scroll(-100, { ctrlKey: true }).prevented, false);
    assert.equal(commands.length, 0);

    scroll(-100);
    input.value = '0.4';
    component.drag(fader, { target: input }, true);
    await new Promise((resolve) => setTimeout(resolve, 120));
    assert.equal(commands.at(-1).value, 0.4);
    assert.equal(commands.length, 2);
    component.ngOnDestroy();
});
