// Dify用ナレッジの再生成スクリプト
//   使い方:  node dify_kb/export_kb.js   (プロジェクトのルートで実行)
//   入力  :  demoData.js(要件項目と選択肢) / roleplayData.js(ヒアリング質問例。なくても動作)
//   出力  :  nfr_knowledge_base.md / nfr_items.csv / nfr_items.json  (このスクリプトと同じフォルダ)
// シミュレーターの項目・選択肢を変更したら、再実行してDifyのナレッジを更新してください。
const fs = require('fs');
const path = require('path');

function load(name) {
    const candidates = [path.resolve(__dirname, '..', name), path.resolve(__dirname, name), path.resolve(process.cwd(), name)];
    for (const p of candidates) if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
    return null;
}
const demoSrc = load('demoData.js');
if (!demoSrc) { console.error('demoData.js が見つかりません'); process.exit(1); }
const D = new Function(demoSrc + ';return demoData;')();
let RP = { topics: {}, cards: [] };
const rpSrc = load('roleplayData.js');
if (rpSrc) { const r = new Function(rpSrc + ';return {topics:RP_TOPICS,cards:RP_CARDS};')(); RP = r; }

const SHORT = { availability: '可用性', performance: '性能・拡張性', operation: '運用・保守性', security: 'セキュリティ', migration: '移行性', environment: 'システム環境' };
const F = {}, ORDER = [];
Object.keys(D).forEach(sec => D[sec].fields.forEach(f => { F[f.id] = Object.assign({ section: sec }, f); ORDER.push(f.id); }));

const topicOf = {}, specText = {};
Object.keys(RP.topics).forEach(t => RP.topics[t].fields.forEach(id => { topicOf[id] = t; }));
RP.cards.forEach(c => { if (c.kind === 'spec') specText[c.topic] = c.text; });

const num = v => String(v);
const levelText = f => f.level === 'basic' ? '基本項目(必須)' : '詳細項目(任意・「未検討」可)';
const TYPE = { 'number': '数値', 'select': '単一選択(1つ選ぶ)', 'multi-select': '複数選択(1つ以上選ぶ)' };
function rangeText(f) {
    const mn = f.min !== undefined ? f.min : 0, mx = f.max;
    let t = mx === undefined ? num(mn) + '以上' : num(mn) + '以上' + num(mx) + '以下';
    if (f.step) t += '(刻み ' + num(f.step) + ')';
    return t;
}
function exampleText(f) {
    const e = f.example;
    if (e === undefined || e === null) return null;
    return Array.isArray(e) ? e.join('、') : String(e);
}
function condText(f) {
    const c = f.showIf;
    if (!c) return null;
    const p = F[c.id], pl = '「' + p.label + '」(' + p.id + ')';
    if (c.equals !== undefined) return pl + 'が「' + c.equals + '」のとき';
    if (c.not !== undefined) return pl + 'が「' + c.not + '」以外のとき';
    if (c.in !== undefined) return pl + 'が「' + c.in.join('」または「') + '」のとき';
    return null;
}
const questionHint = id => topicOf[id] ? (specText[topicOf[id]] || null) : null;
const sameTopic = id => !topicOf[id] ? [] : RP.topics[topicOf[id]].fields.filter(x => x !== id).map(x => F[x].label + '(' + x + ')');

const chunks = [];
const nb = ORDER.filter(i => F[i].level === 'basic').length, nd = ORDER.length - nb;
chunks.push([
    '## このナレッジについて(非機能要件の項目・選択肢一覧)',
    '出典: 非機能要件シミュレーターの要件項目と選択肢(全' + ORDER.length + '項目: 基本項目' + nb + '・詳細項目' + nd + '、' + Object.keys(D).length + 'カテゴリ)。',
    '回答のルール:',
    '- 基本項目は必須、詳細項目は任意。詳細項目は「未検討」(値なし)にできる。',
    '- 単一選択は選択肢から1つ、複数選択は1つ以上、数値は回答の範囲内で答える。',
    '- 選択肢の文言は、要件定義書やシミュレーターでもそのままの文字列を使う(表記ゆれ不可)。',
    '- 「表示条件」がある項目は、条件を満たす場合だけ回答対象になる(例: 移行がない場合、切り替え方式は聞かない)。',
    '- 項目IDは英小文字とアンダースコアの識別子で、各項目の「項目ID」に記載している。',
    'カテゴリ: ' + Object.keys(D).map(s => D[s].title + '(' + s + ')').join('、')
].join('\n'));
Object.keys(D).forEach(sec => {
    const s = D[sec], b = s.fields.filter(x => x.level === 'basic'), d = s.fields.filter(x => x.level !== 'basic');
    const lines = ['## カテゴリ概要: ' + s.title + '(' + sec + ')', '項目数: ' + s.fields.length + '(基本 ' + b.length + ' / 詳細 ' + d.length + ')',
        '基本項目(必須): ' + b.map(x => x.label + '(' + x.id + ')').join('、')];
    if (d.length) lines.push('詳細項目(任意): ' + d.map(x => x.label + '(' + x.id + ')').join('、'));
    chunks.push(lines.join('\n'));
});
Object.keys(D).forEach(sec => {
    const dep = D[sec].fields.filter(x => x.showIf);
    if (!dep.length) return;
    chunks.push(['## 表示条件(項目の依存関係): ' + D[sec].title + '(条件を満たすときだけ回答対象)'].concat(dep.map(x => '- ' + x.label + '(' + x.id + ') ← ' + condText(x))).join('\n'));
});
Object.keys(D).forEach(sec => D[sec].fields.forEach(f => {
    const L = ['## ' + f.label + ' [' + f.id + ']', 'カテゴリ: ' + D[sec].title, '項目ID: ' + f.id, '区分: ' + levelText(f), '入力形式: ' + TYPE[f.type]];
    if (f.type === 'number') L.push('回答の範囲: ' + rangeText(f) + '(単位は項目名の括弧内)');
    else { L.push('選択肢(' + f.options.length + '件):'); f.options.forEach((o, i) => L.push((i + 1) + '. ' + o)); }
    const ex = exampleText(f);
    if (ex !== null) L.push('目安・例: ' + ex);
    L.push('表示条件: ' + (condText(f) || 'なし(常に回答対象)'));
    const qh = questionHint(f.id);
    if (qh) L.push('ヒアリング質問例: ' + qh);
    const st = sameTopic(f.id);
    if (st.length) L.push('同時に確認する項目: ' + st.join('、'));
    chunks.push(L.join('\n'));
}));
fs.writeFileSync(path.join(__dirname, 'nfr_knowledge_base.md'), chunks.join('\n\n') + '\n', 'utf8');

// CSV(Excelで開けるようBOM付き)
const csvCell = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
const rows = [['カテゴリ', '項目ID', '項目名', '区分', '入力形式', '選択肢', '最小', '最大', '刻み', '目安・例', '表示条件', 'ヒアリング質問例']];
Object.keys(D).forEach(sec => D[sec].fields.forEach(f => rows.push([
    D[sec].title, f.id, f.label, f.level === 'basic' ? '基本' : '詳細', { 'number': '数値', 'select': '単一選択', 'multi-select': '複数選択' }[f.type],
    (f.options || []).join(' | '), f.type === 'number' ? num(f.min !== undefined ? f.min : 0) : '', f.max !== undefined ? num(f.max) : '', f.step ? num(f.step) : '',
    exampleText(f) || '', condText(f) || '', questionHint(f.id) || ''])));
fs.writeFileSync(path.join(__dirname, 'nfr_items.csv'), '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n', 'utf8');

// JSON(コードノード・構造化出力のスキーマ作成用)
const out = { description: '非機能要件シミュレーターの要件項目と選択肢', generated: new Date().toISOString().slice(0, 10), counts: { fields: ORDER.length, basic: nb, detail: nd }, sections: [] };
Object.keys(D).forEach(sec => {
    const sj = { id: sec, title: D[sec].title, short_name: SHORT[sec] || D[sec].title, fields: [] };
    D[sec].fields.forEach(f => {
        const o = { id: f.id, label: f.label, level: f.level, required: f.level === 'basic', type: f.type };
        if (f.type === 'number') { o.min = f.min !== undefined ? f.min : 0; if (f.max !== undefined) o.max = f.max; if (f.step) o.step = f.step; }
        else o.options = f.options;
        if (f.example !== undefined && f.example !== null) o.example = f.example;
        if (f.showIf) o.show_if = f.showIf;
        const qh = questionHint(f.id);
        if (qh) o.interview_question = qh;
        sj.fields.push(o);
    });
    out.sections.push(sj);
});
fs.writeFileSync(path.join(__dirname, 'nfr_items.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('生成しました: 項目 ' + ORDER.length + '件(基本 ' + nb + ' / 詳細 ' + nd + ')、チャンク ' + chunks.length + '個、最長 ' + Math.max.apply(null, chunks.map(c => c.length)) + '文字');
