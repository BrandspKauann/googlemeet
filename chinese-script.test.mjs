import test from 'node:test';
import assert from 'node:assert/strict';
import {convert} from './dist/chinese-runtime.js';
test('character conversion handles both directions and preserves Latin text',()=>{
 assert.equal(convert('老师 我们 学习 广东话','traditional'),'老師 我們 學習 廣東話');
 assert.equal(convert('老師 我們 學習 廣東話','simplified'),'老师 我们 学习 广东话');
 assert.equal(convert('Português: 123, English, Français.','traditional'),'Português: 123, English, Français.');
});
test('character conversion preserves Cantonese-specific vocabulary rather than translating Mandarin into it',()=>{
 assert.equal(convert('我哋唔知佢喺邊度。','traditional'),'我哋唔知佢喺邊度。');
 assert.equal(convert('我们不知道他在哪里。','traditional'),'我們不知道他在哪裏。');
});
